import { useMemo } from 'react';
import { EARTH_RADIUS_KM, haversineDistanceKm, calculateBearing } from '../utils/geo';

const TILE_SIZE = 256;
export const PRINT_MAP_W = 680;
export const PRINT_MAP_H = 270;

function lonToWorldX(lon, zoom) {
  return ((lon + 180) / 360) * TILE_SIZE * Math.pow(2, zoom);
}

function latToWorldY(lat, zoom) {
  const clamped = Math.max(-85, Math.min(85, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    TILE_SIZE *
    Math.pow(2, zoom)
  );
}

function geodesicCircleLatLon(latDeg, lonDeg, radiusKm, steps = 64) {
  const lat1 = (latDeg * Math.PI) / 180;
  const lon1 = (lonDeg * Math.PI) / 180;
  const angDist = radiusKm / EARTH_RADIUS_KM;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const brg = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angDist) +
        Math.cos(lat1) * Math.sin(angDist) * Math.cos(brg)
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(brg) * Math.sin(angDist) * Math.cos(lat1),
        Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
      );
    pts.push({ lat: (lat2 * 180) / Math.PI, lon: (lon2 * 180) / Math.PI });
  }
  return pts;
}

/**
 * Compute Web Mercator viewport, tile list, and projection helpers for printing.
 * Exported so App.jsx can preload all tile URLs right before window.print().
 */
export function computePrintMapLayout({
  tx,
  rx,
  relay,
  relayEnabled,
  mode,
  amResult,
  tileStyle = 'osm',
}) {
  const points = [
    { lat: tx.lat, lon: tx.lon },
    { lat: rx.lat, lon: rx.lon },
  ];
  if (mode === 'FM' && relayEnabled && relay) {
    points.push({ lat: relay.lat, lon: relay.lon });
  }

  let minLat = Math.min(...points.map((p) => p.lat));
  let maxLat = Math.max(...points.map((p) => p.lat));
  let minLon = Math.min(...points.map((p) => p.lon));
  let maxLon = Math.max(...points.map((p) => p.lon));

  // If stations are very close, ensure minimum geographic span (~2.5 km)
  if (maxLat - minLat < 0.025) {
    const mid = (minLat + maxLat) / 2;
    minLat = mid - 0.015;
    maxLat = mid + 0.015;
  }
  if (maxLon - minLon < 0.025) {
    const mid = (minLon + maxLon) / 2;
    minLon = mid - 0.02;
    maxLon = mid + 0.02;
  }

  // Pick highest zoom (5..15) where all points fit with generous padding
  const padX = 85;
  const padY = 58;
  const availW = PRINT_MAP_W - padX * 2;
  const availH = PRINT_MAP_H - padY * 2;

  let zoom = 6;
  for (let z = 15; z >= 5; z--) {
    const spanX = Math.abs(lonToWorldX(maxLon, z) - lonToWorldX(minLon, z));
    const spanY = Math.abs(latToWorldY(minLat, z) - latToWorldY(maxLat, z));
    if (spanX <= availW && spanY <= availH) {
      zoom = z;
      break;
    }
  }

  // In AM mode with Skip Zone, zoom out slightly if needed to show part of skip ring nicely
  if (mode === 'AM' && amResult?.hasSkipZone && zoom > 7) {
    zoom = Math.max(5, zoom - 1);
  }

  const centerWorldX = (lonToWorldX(minLon, zoom) + lonToWorldX(maxLon, zoom)) / 2;
  const centerWorldY = (latToWorldY(minLat, zoom) + latToWorldY(maxLat, zoom)) / 2;

  const originX = centerWorldX - PRINT_MAP_W / 2;
  const originY = centerWorldY - PRINT_MAP_H / 2;

  const maxTileIdx = Math.pow(2, zoom) - 1;
  const txMin = Math.max(0, Math.floor(originX / TILE_SIZE));
  const txMax = Math.min(maxTileIdx, Math.floor((originX + PRINT_MAP_W) / TILE_SIZE));
  const tyMin = Math.max(0, Math.floor(originY / TILE_SIZE));
  const tyMax = Math.min(maxTileIdx, Math.floor((originY + PRINT_MAP_H) / TILE_SIZE));

  const tiles = [];
  for (let x = txMin; x <= txMax; x++) {
    for (let y = tyMin; y <= tyMax; y++) {
      const sub = ['a', 'b', 'c'][(x + y) % 3];
      const url =
        tileStyle === 'topo'
          ? `https://${sub}.tile.opentopomap.org/${zoom}/${x}/${y}.png`
          : `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
      tiles.push({
        key: `${zoom}_${x}_${y}`,
        url,
        left: x * TILE_SIZE - originX,
        top: y * TILE_SIZE - originY,
      });
    }
  }

  const project = (lat, lon) => ({
    x: lonToWorldX(lon, zoom) - originX,
    y: latToWorldY(lat, zoom) - originY,
  });

  // Compute clean scale bar (meters per pixel at center latitude)
  const midLat = (minLat + maxLat) / 2;
  const metersPerPx =
    (156543.03392 * Math.cos((midLat * Math.PI) / 180)) / Math.pow(2, zoom);
  const targetMeters = metersPerPx * 115;
  const niceSteps = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000];
  let scaleMeters = niceSteps[0];
  for (const s of niceSteps) {
    if (s <= targetMeters) scaleMeters = s;
  }
  const scalePx = scaleMeters / metersPerPx;
  const scaleLabel = scaleMeters >= 1000 ? `${scaleMeters / 1000} กม.` : `${scaleMeters} ม.`;

  return {
    zoom,
    tiles,
    project,
    scalePx,
    scaleLabel,
    tileAttribution:
      tileStyle === 'topo'
        ? '© OpenStreetMap, SRTM | OpenTopoMap'
        : '© OpenStreetMap contributors',
  };
}

/**
 * Preload tile images into browser cache before triggering window.print()
 * Resolves within timeoutMs even if offline so printing never stalls.
 */
export function preloadPrintMapTiles(layout, timeoutMs = 2600) {
  if (!layout?.tiles?.length) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    const timer = setTimeout(done, timeoutMs);
    let remaining = layout.tiles.length;

    const onOneDone = () => {
      remaining -= 1;
      if (remaining <= 0) {
        clearTimeout(timer);
        done();
      }
    };

    for (const tile of layout.tiles) {
      const img = new Image();
      img.onload = onOneDone;
      img.onerror = onOneDone;
      img.src = tile.url;
    }
  });
}

function statusStroke(code) {
  if (code === 'blocked') return '#dc2626';
  if (code === 'weak') return '#d97706';
  return '#059669';
}

export default function PrintMapView({
  tx,
  rx,
  relay,
  relayEnabled,
  mode,
  fmResult,
  relaySummary,
  amResult,
  tileStyle = 'osm',
}) {
  const layout = useMemo(
    () =>
      computePrintMapLayout({
        tx,
        rx,
        relay,
        relayEnabled,
        mode,
        amResult,
        tileStyle,
      }),
    [tx, rx, relay, relayEnabled, mode, amResult, tileStyle]
  );

  const isRelayMode = mode === 'FM' && relayEnabled && relay && relaySummary;
  const txPt = layout.project(tx.lat, tx.lon);
  const rxPt = layout.project(rx.lat, rx.lon);
  const rlyPt = isRelayMode ? layout.project(relay.lat, relay.lon) : null;

  // Build RF link leg definitions
  const legs = [];
  if (isRelayMode) {
    const d1 = haversineDistanceKm(tx.lat, tx.lon, relay.lat, relay.lon);
    const b1 = calculateBearing(tx.lat, tx.lon, relay.lat, relay.lon);
    const d2 = haversineDistanceKm(relay.lat, relay.lon, rx.lat, rx.lon);
    const b2 = calculateBearing(relay.lat, relay.lon, rx.lat, rx.lon);
    legs.push({
      id: 'leg1',
      a: txPt,
      b: rlyPt,
      color: statusStroke(relaySummary.leg1?.statusCode),
      label: `L1: ${d1.toFixed(1)} กม. • ${b1.azimuth.toFixed(1)}°`,
      worst:
        relaySummary.leg1?.worstPoint &&
        (relaySummary.leg1.isLosBlocked || !relaySummary.leg1.isFresnel60Clear)
          ? layout.project(relaySummary.leg1.worstPoint.lat, relaySummary.leg1.worstPoint.lon)
          : null,
    });
    legs.push({
      id: 'leg2',
      a: rlyPt,
      b: rxPt,
      color: statusStroke(relaySummary.leg2?.statusCode),
      label: `L2: ${d2.toFixed(1)} กม. • ${b2.azimuth.toFixed(1)}°`,
      worst:
        relaySummary.leg2?.worstPoint &&
        (relaySummary.leg2.isLosBlocked || !relaySummary.leg2.isFresnel60Clear)
          ? layout.project(relaySummary.leg2.worstPoint.lat, relaySummary.leg2.worstPoint.lon)
          : null,
    });
  } else {
    const d = haversineDistanceKm(tx.lat, tx.lon, rx.lat, rx.lon);
    const b = calculateBearing(tx.lat, tx.lon, rx.lat, rx.lon);
    const activeCode = mode === 'FM' ? fmResult?.statusCode : amResult?.statusCode;
    legs.push({
      id: 'direct',
      a: txPt,
      b: rxPt,
      color: statusStroke(activeCode),
      label: `${d.toFixed(1)} กม. • Az ${b.azimuth.toFixed(1)}° (${b.cardinalEn})`,
      dashed: mode === 'AM' || activeCode === 'blocked',
      worst:
        mode === 'FM' &&
        fmResult?.worstPoint &&
        (fmResult.isLosBlocked || !fmResult.isFresnel60Clear)
          ? layout.project(fmResult.worstPoint.lat, fmResult.worstPoint.lon)
          : null,
    });
  }

  // AM Ground Wave & Skip Zone projected polygons
  const amGwPoints = useMemo(() => {
    if (mode !== 'AM' || !amResult) return '';
    return geodesicCircleLatLon(tx.lat, tx.lon, amResult.groundWaveKm, 60)
      .map((p) => {
        const pr = layout.project(p.lat, p.lon);
        return `${pr.x.toFixed(1)},${pr.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, amResult, tx.lat, tx.lon, layout]);

  const amSkipPoints = useMemo(() => {
    if (mode !== 'AM' || !amResult?.hasSkipZone) return '';
    const rKm = amResult.isPenetratingAll ? 650 : Math.min(2500, amResult.skipDistanceKm || 0);
    if (rKm <= 0) return '';
    return geodesicCircleLatLon(tx.lat, tx.lon, rKm, 72)
      .map((p) => {
        const pr = layout.project(p.lat, p.lon);
        return `${pr.x.toFixed(1)},${pr.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, amResult, tx.lat, tx.lon, layout]);

  return (
    <div className="print-break-avoid mb-3 overflow-hidden rounded-lg border border-slate-400 bg-slate-100">
      {/* Map Frame */}
      <div
        className="relative mx-auto overflow-hidden bg-slate-200"
        style={{
          width: '100%',
          aspectRatio: `${PRINT_MAP_W} / ${PRINT_MAP_H}`,
        }}
      >
        {/* Offline fallback subtle coordinate grid behind tiles */}
        <svg
          viewBox={`0 0 ${PRINT_MAP_W} ${PRINT_MAP_H}`}
          className="absolute inset-0 h-full w-full"
        >
          <rect width={PRINT_MAP_W} height={PRINT_MAP_H} fill="#e8eef1" />
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <line
              key={`vx_${i}`}
              x1={(PRINT_MAP_W / 7) * i}
              y1={0}
              x2={(PRINT_MAP_W / 7) * i}
              y2={PRINT_MAP_H}
              stroke="#cbd5e1"
              strokeWidth="0.7"
              strokeDasharray="3 3"
            />
          ))}
          {[1, 2, 3].map((i) => (
            <line
              key={`hy_${i}`}
              x1={0}
              y1={(PRINT_MAP_H / 4) * i}
              x2={PRINT_MAP_W}
              y2={(PRINT_MAP_H / 4) * i}
              stroke="#cbd5e1"
              strokeWidth="0.7"
              strokeDasharray="3 3"
            />
          ))}
        </svg>

        {/* Real OpenStreetMap / OpenTopoMap Tiles (exact % aligned to 680x270 viewBox) */}
        <div className="absolute inset-0 overflow-hidden">
          {layout.tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              style={{
                position: 'absolute',
                left: `${(tile.left / PRINT_MAP_W) * 100}%`,
                top: `${(tile.top / PRINT_MAP_H) * 100}%`,
                width: `${(TILE_SIZE / PRINT_MAP_W) * 100}%`,
                height: `${(TILE_SIZE / PRINT_MAP_H) * 100}%`,
                maxWidth: 'none',
                display: 'block',
              }}
            />
          ))}
        </div>

        {/* Crisp Vector Tactical Overlay */}
        <svg
          viewBox={`0 0 ${PRINT_MAP_W} ${PRINT_MAP_H}`}
          className="absolute inset-0 h-full w-full"
        >
          {/* AM Ground Wave & Skip Zone Rings */}
          {amSkipPoints && (
            <polygon
              points={amSkipPoints}
              fill="rgba(220, 38, 38, 0.14)"
              stroke="#dc2626"
              strokeWidth="1.8"
              strokeDasharray="6 4"
            />
          )}
          {amGwPoints && (
            <polygon
              points={amGwPoints}
              fill="rgba(5, 150, 105, 0.12)"
              stroke="#059669"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />
          )}

          {/* Faint Direct Line when Relay Active */}
          {isRelayMode && (
            <line
              x1={txPt.x}
              y1={txPt.y}
              x2={rxPt.x}
              y2={rxPt.y}
              stroke="#475569"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              strokeOpacity="0.65"
            />
          )}

          {/* RF Path Legs & Midpoint Labels */}
          {legs.map((leg) => {
            const midX = (leg.a.x + leg.b.x) / 2;
            const midY = (leg.a.y + leg.b.y) / 2;
            const pillW = Math.max(106, leg.label.length * 5.6);
            return (
              <g key={leg.id}>
                {/* White halo for contrast over map roads */}
                <line
                  x1={leg.a.x}
                  y1={leg.a.y}
                  x2={leg.b.x}
                  y2={leg.b.y}
                  stroke="#ffffff"
                  strokeWidth="5"
                  strokeOpacity="0.85"
                />
                <line
                  x1={leg.a.x}
                  y1={leg.a.y}
                  x2={leg.b.x}
                  y2={leg.b.y}
                  stroke={leg.color}
                  strokeWidth="2.8"
                  strokeDasharray={leg.dashed ? '6 4' : undefined}
                />

                {/* Obstruction Marker ▲ */}
                {leg.worst && (
                  <g transform={`translate(${leg.worst.x}, ${leg.worst.y})`}>
                    <rect
                      x="-9"
                      y="-9"
                      width="18"
                      height="18"
                      rx="3"
                      fill="#dc2626"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="700"
                    >
                      ▲
                    </text>
                  </g>
                )}

                {/* Midpoint Distance/Azimuth Pill */}
                <g transform={`translate(${midX}, ${midY})`}>
                  <rect
                    x={-pillW / 2}
                    y="-10"
                    width={pillW}
                    height="19"
                    rx="4"
                    fill="rgba(15, 23, 42, 0.9)"
                    stroke="#ffffff"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {leg.label}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Tx Marker */}
          <g transform={`translate(${txPt.x}, ${txPt.y})`}>
            <circle r="16" fill="rgba(5, 150, 105, 0.22)" stroke="#059669" strokeWidth="1" />
            <circle r="11" fill="#064e3b" stroke="#ffffff" strokeWidth="2.2" />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="#ecfdf5"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              Tx
            </text>
            <rect
              x="14"
              y="-10"
              width={Math.min(150, Math.max(54, tx.name.length * 6.2 + 12))}
              height="18"
              rx="3"
              fill="rgba(255,255,255,0.92)"
              stroke="#059669"
              strokeWidth="1"
            />
            <text
              x="19"
              y="2.5"
              fill="#064e3b"
              fontSize="9.5"
              fontWeight="700"
            >
              {tx.name.slice(0, 22)}
            </text>
          </g>

          {/* Relay Marker */}
          {isRelayMode && rlyPt && (
            <g transform={`translate(${rlyPt.x}, ${rlyPt.y})`}>
              <rect
                x="-10"
                y="-10"
                width="20"
                height="20"
                rx="3"
                transform="rotate(45)"
                fill="#0e7490"
                stroke="#ffffff"
                strokeWidth="2.2"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fill="#ecfeff"
                fontSize="8"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                RLY
              </text>
              <rect
                x="16"
                y="-9"
                width={Math.min(155, Math.max(54, relay.name.length * 6.2 + 12))}
                height="18"
                rx="3"
                fill="rgba(255,255,255,0.92)"
                stroke="#0891b2"
                strokeWidth="1"
              />
              <text x="21" y="3" fill="#155e75" fontSize="9.5" fontWeight="700">
                {relay.name.slice(0, 22)}
              </text>
            </g>
          )}

          {/* Rx Marker */}
          <g transform={`translate(${rxPt.x}, ${rxPt.y})`}>
            <circle r="11" fill="#b45309" stroke="#ffffff" strokeWidth="2.2" />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="#fffbeb"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              Rx
            </text>
            <rect
              x="14"
              y="-10"
              width={Math.min(150, Math.max(54, rx.name.length * 6.2 + 12))}
              height="18"
              rx="3"
              fill="rgba(255,255,255,0.92)"
              stroke="#d97706"
              strokeWidth="1"
            />
            <text x="19" y="2.5" fill="#78350f" fontSize="9.5" fontWeight="700">
              {rx.name.slice(0, 22)}
            </text>
          </g>

          {/* North Arrow Badge (Top Right) */}
          <g transform={`translate(${PRINT_MAP_W - 26}, 24)`}>
            <circle r="15" fill="rgba(255,255,255,0.92)" stroke="#334155" strokeWidth="1.2" />
            <polygon points="0,-10 4,2 0,-1 -4,2" fill="#0f172a" />
            <text
              x="0"
              y="11"
              textAnchor="middle"
              fill="#0f172a"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              N
            </text>
          </g>

          {/* Scale Bar (Bottom Left) */}
          <g transform={`translate(12, ${PRINT_MAP_H - 22})`}>
            <rect
              x="-4"
              y="-6"
              width={Math.max(70, layout.scalePx + 14)}
              height="20"
              rx="3"
              fill="rgba(255,255,255,0.9)"
              stroke="#64748b"
              strokeWidth="0.8"
            />
            <line x1="2" y1="7" x2={2 + layout.scalePx} y2="7" stroke="#0f172a" strokeWidth="2.2" />
            <line x1="2" y1="3" x2="2" y2="9" stroke="#0f172a" strokeWidth="1.6" />
            <line
              x1={2 + layout.scalePx}
              y1="3"
              x2={2 + layout.scalePx}
              y2="9"
              stroke="#0f172a"
              strokeWidth="1.6"
            />
            <text
              x={2 + layout.scalePx / 2}
              y="3"
              textAnchor="middle"
              fill="#0f172a"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {layout.scaleLabel}
            </text>
          </g>

          {/* Attribution Pill (Bottom Right) */}
          <g transform={`translate(${PRINT_MAP_W - 8}, ${PRINT_MAP_H - 8})`}>
            <text
              x="0"
              y="0"
              textAnchor="end"
              fill="#1e293b"
              fontSize="8"
              fontWeight="600"
              style={{ paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: '2.5px' }}
            >
              {layout.tileAttribution} (Z{layout.zoom})
            </text>
          </g>
        </svg>
      </div>

      {/* Compact Map Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-slate-50 px-2.5 py-1 text-[10px] text-slate-700">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-700" />
            Tx แม่ข่าย
          </span>
          {isRelayMode && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rotate-45 bg-cyan-700" />
              RLY ทวนสัญญาณ
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-600" />
            Rx ลูกข่าย
          </span>
          {mode === 'FM' && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block rounded bg-red-600 px-1 text-[8px] font-bold text-white">▲</span>
              จุดอุปสรรคภูมิประเทศ
            </span>
          )}
          {mode === 'AM' && amResult?.hasSkipZone && (
            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-red-600 bg-red-200" />
              วงสีแดง = Skip Zone
            </span>
          )}
        </div>
        <span className="font-mono text-[9.5px] text-slate-500">WGS84 Web Mercator</span>
      </div>
    </div>
  );
}
