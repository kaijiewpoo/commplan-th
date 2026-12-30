import { useMemo } from 'react';
import { EARTH_RADIUS_KM, haversineDistanceKm, calculateBearing } from '../utils/geo';
import { buildMilSymbolInnerSvg, getDefaultSymbolType } from '../utils/milSymbols';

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
 * Compute Web Mercator viewport & OSM/Topo tiles for ANY number of stations in stations[]
 */
export function computePrintMapLayout({
  stations = [],
  mode = 'FM',
  activeAmResult = null,
  tileStyle = 'osm',
}) {
  const pts =
    stations.length > 0
      ? stations.map((s) => ({ lat: s.lat, lon: s.lon }))
      : [
          { lat: 6.0, lon: 97.5 },
          { lat: 20.0, lon: 105.5 },
        ];

  let minLat = Math.min(...pts.map((p) => p.lat));
  let maxLat = Math.max(...pts.map((p) => p.lat));
  let minLon = Math.min(...pts.map((p) => p.lon));
  let maxLon = Math.max(...pts.map((p) => p.lon));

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

  if (mode === 'AM' && activeAmResult?.hasSkipZone && zoom > 7) {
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
        tileStyle === 'satellite'
          ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`
          : tileStyle === 'topo'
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
      tileStyle === 'satellite'
        ? 'Tiles © Esri World Imagery'
        : tileStyle === 'topo'
          ? '© OpenStreetMap, SRTM | OpenTopoMap'
          : '© OpenStreetMap contributors',
  };
}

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
  stations,
  txStation,
  relayStation,
  netLinks,
  activeLink,
  mode,
  coverageData = null,
  tileStyle = 'osm',
  symbolTheme = 'nato',
}) {
  const layout = useMemo(
    () =>
      computePrintMapLayout({
        stations,
        mode,
        activeAmResult: activeLink?.amResult,
        tileStyle,
      }),
    [stations, mode, activeLink, tileStyle]
  );

  // Build RF segments for all links in the net (deduplicate shared Relay Leg 1!)
  const segments = [];
  let relayLeg1Added = false;
  for (const lnk of netLinks) {
    const isActive = activeLink && lnk.rx.id === activeLink.rx.id;
    const txPt = layout.project(lnk.tx.lat, lnk.tx.lon);
    const rxPt = layout.project(lnk.rx.lat, lnk.rx.lon);

    if (mode === 'FM' && relayStation && lnk.relaySummary) {
      const rlyPt = layout.project(relayStation.lat, relayStation.lon);
      if (!relayLeg1Added) {
        relayLeg1Added = true;
        const d1 = haversineDistanceKm(lnk.tx.lat, lnk.tx.lon, relayStation.lat, relayStation.lon);
        const b1 = calculateBearing(lnk.tx.lat, lnk.tx.lon, relayStation.lat, relayStation.lon);
        segments.push({
          key: 'shared_relay_l1',
          a: txPt,
          b: rlyPt,
          color: statusStroke(lnk.relaySummary.leg1?.statusCode),
          label: `L1: ${d1.toFixed(1)} กม. • ${b1.azimuth.toFixed(1)}°`,
          isActive: true,
          worst:
            lnk.relaySummary.leg1?.worstPoint && lnk.relaySummary.leg1.hasSignificantObstruction
              ? layout.project(lnk.relaySummary.leg1.worstPoint.lat, lnk.relaySummary.leg1.worstPoint.lon)
              : null,
        });
      }

      const d2 = haversineDistanceKm(relayStation.lat, relayStation.lon, lnk.rx.lat, lnk.rx.lon);
      const b2 = calculateBearing(relayStation.lat, relayStation.lon, lnk.rx.lat, lnk.rx.lon);
      segments.push({
        key: `${lnk.rx.id}_l2`,
        a: rlyPt,
        b: rxPt,
        color: statusStroke(lnk.relaySummary.leg2?.statusCode),
        label: `L2: ${d2.toFixed(1)} กม. • ${b2.azimuth.toFixed(1)}°`,
        isActive,
        worst:
          isActive && lnk.relaySummary.leg2?.worstPoint && lnk.relaySummary.leg2.hasSignificantObstruction
            ? layout.project(lnk.relaySummary.leg2.worstPoint.lat, lnk.relaySummary.leg2.worstPoint.lon)
            : null,
      });
    } else {
      const res = mode === 'FM' ? lnk.fmResult : lnk.amResult;
      segments.push({
        key: `${lnk.rx.id}_direct`,
        a: txPt,
        b: rxPt,
        color: statusStroke(res?.statusCode),
        label: `${lnk.distanceKm.toFixed(1)} กม. • ${lnk.bearing.azimuth.toFixed(0)}°`,
        dashed: mode === 'AM' || res?.statusCode === 'blocked',
        isActive,
        worst:
          mode === 'FM' && lnk.fmResult?.worstPoint && lnk.fmResult.hasSignificantObstruction
            ? layout.project(lnk.fmResult.worstPoint.lat, lnk.fmResult.worstPoint.lon)
            : null,
      });
    }
  }

  // FM RF Coverage projected polygons
  const covWeakPts = useMemo(() => {
    if (mode !== 'FM' || !coverageData?.weakPolygon?.length) return '';
    return coverageData.weakPolygon
      .map(([lat, lon]) => {
        const pr = layout.project(lat, lon);
        return `${pr.x.toFixed(1)},${pr.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, coverageData, layout]);

  const covClearPts = useMemo(() => {
    if (mode !== 'FM' || !coverageData?.clearPolygon?.length) return '';
    return coverageData.clearPolygon
      .map(([lat, lon]) => {
        const pr = layout.project(lat, lon);
        return `${pr.x.toFixed(1)},${pr.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, coverageData, layout]);

  // AM Ground Wave & Skip Zone rings
  const amGwPoints = useMemo(() => {
    if (mode !== 'AM' || !txStation || !activeLink?.amResult) return '';
    return geodesicCircleLatLon(txStation.lat, txStation.lon, activeLink.amResult.groundWaveKm, 60)
      .map((p) => {
        const pr = layout.project(p.lat, p.lon);
        return `${pr.x.toFixed(1)},${pr.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, txStation, activeLink, layout]);

  const amSkipPoints = useMemo(() => {
    if (mode !== 'AM' || !txStation || !activeLink?.amResult?.hasSkipZone) return '';
    const rKm = activeLink.amResult.isPenetratingAll
      ? 650
      : Math.min(2500, activeLink.amResult.skipDistanceKm || 0);
    if (rKm <= 0) return '';
    return geodesicCircleLatLon(txStation.lat, txStation.lon, rKm, 72)
      .map((p) => {
        const pr = layout.project(p.lat, p.lon);
        return `${pr.x.toFixed(1)},${pr.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, txStation, activeLink, layout]);

  let rxIdx = 0;

  return (
    <div className="print-break-avoid mb-3 overflow-hidden rounded-lg border border-slate-400 bg-slate-100">
      <div
        className="relative mx-auto overflow-hidden bg-slate-200"
        style={{ width: '100%', aspectRatio: `${PRINT_MAP_W} / ${PRINT_MAP_H}` }}
      >
        {/* Subtle grid fallback when offline */}
        <svg viewBox={`0 0 ${PRINT_MAP_W} ${PRINT_MAP_H}`} className="absolute inset-0 h-full w-full">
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

        {/* OSM / OpenTopoMap Tiles */}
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

        {/* Crisp Vector Overlay */}
        <svg viewBox={`0 0 ${PRINT_MAP_W} ${PRINT_MAP_H}`} className="absolute inset-0 h-full w-full">
          {/* FM RF Coverage Viewshed Polygons */}
          {covWeakPts && (
            <polygon
              points={covWeakPts}
              fill="rgba(245, 158, 11, 0.16)"
              stroke="#d97706"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
          )}
          {covClearPts && (
            <polygon
              points={covClearPts}
              fill="rgba(16, 185, 129, 0.22)"
              stroke="#059669"
              strokeWidth="1.5"
            />
          )}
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

          {/* RF Links */}
          {segments.map((seg) => {
            const midX = (seg.a.x + seg.b.x) / 2;
            const midY = (seg.a.y + seg.b.y) / 2;
            const pillW = seg.label ? Math.max(92, seg.label.length * 5.4) : 0;
            return (
              <g key={seg.key}>
                <line
                  x1={seg.a.x}
                  y1={seg.a.y}
                  x2={seg.b.x}
                  y2={seg.b.y}
                  stroke="#ffffff"
                  strokeWidth={seg.isActive ? '4.8' : '3.5'}
                  strokeOpacity="0.82"
                />
                <line
                  x1={seg.a.x}
                  y1={seg.a.y}
                  x2={seg.b.x}
                  y2={seg.b.y}
                  stroke={seg.color}
                  strokeWidth={seg.isActive ? '2.8' : '2'}
                  strokeDasharray={seg.dashed ? '6 4' : undefined}
                />
                {seg.worst && (
                  <g transform={`translate(${seg.worst.x}, ${seg.worst.y})`}>
                    <rect
                      x="-8"
                      y="-8"
                      width="16"
                      height="16"
                      rx="3"
                      fill="#dc2626"
                      stroke="#ffffff"
                      strokeWidth="1.3"
                    />
                    <text x="0" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
                      ▲
                    </text>
                  </g>
                )}
                {seg.label && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-pillW / 2}
                      y="-9"
                      width={pillW}
                      height="17"
                      rx="4"
                      fill="rgba(15, 23, 42, 0.88)"
                      stroke="#ffffff"
                      strokeWidth="0.9"
                    />
                    <text
                      x="0"
                      y="2.5"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="8.8"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {seg.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* All Station MIL-STD-2525D Military Radio Symbols */}
          {stations.map((st) => {
            const pt = layout.project(st.lat, st.lon);
            if (st.role === 'rx') rxIdx += 1;
            const code =
              st.role === 'tx'
                ? 'TX'
                : st.role === 'relay'
                  ? 'RLY'
                  : stations.filter((x) => x.role === 'rx').length === 1
                    ? 'RX'
                    : `R${rxIdx}`;

            const symType = st.symbolType || getDefaultSymbolType(st.role);
            const innerSvg = buildMilSymbolInnerSvg({
              symbolType: symType,
              echelon: st.echelon || 'none',
              role: st.role,
              theme: symbolTheme,
              badgeText: code,
              forPrint: true,
            });
            const labelBorder =
              symbolTheme === 'nato'
                ? '#0369a1'
                : st.role === 'tx'
                  ? '#059669'
                  : st.role === 'relay'
                    ? '#0891b2'
                    : '#d97706';

            const boxW = Math.min(145, Math.max(48, st.name.length * 6 + 12));
            const flipLeft = pt.x > PRINT_MAP_W - boxW - 36;
            const rectX = flipLeft ? -22 - boxW : 22;
            const textX = rectX + 5;

            return (
              <g key={st.id} transform={`translate(${pt.x}, ${pt.y})`}>
                {/* Embedded 44x38 military symbol centered at exact lat/lon */}
                <g
                  transform="translate(-22, -19) scale(0.68)"
                  dangerouslySetInnerHTML={{ __html: innerSvg }}
                />
                <rect
                  x={rectX}
                  y="-9"
                  width={boxW}
                  height="17"
                  rx="3"
                  fill="rgba(255,255,255,0.93)"
                  stroke={labelBorder}
                  strokeWidth="0.9"
                />
                <text x={textX} y="2.5" fill="#0f172a" fontSize="9" fontWeight="700">
                  {st.name.slice(0, 20)}
                </text>
              </g>
            );
          })}

          {/* North Arrow */}
          <g transform={`translate(${PRINT_MAP_W - 24}, 22)`}>
            <circle r="14" fill="rgba(255,255,255,0.92)" stroke="#334155" strokeWidth="1.1" />
            <polygon points="0,-9 3.5,2 0,-1 -3.5,2" fill="#0f172a" />
            <text x="0" y="10" textAnchor="middle" fill="#0f172a" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              N
            </text>
          </g>

          {/* Scale Bar */}
          <g transform={`translate(12, ${PRINT_MAP_H - 22})`}>
            <rect
              x="-4"
              y="-6"
              width={Math.max(68, layout.scalePx + 14)}
              height="20"
              rx="3"
              fill="rgba(255,255,255,0.9)"
              stroke="#64748b"
              strokeWidth="0.8"
            />
            <line x1="2" y1="7" x2={2 + layout.scalePx} y2="7" stroke="#0f172a" strokeWidth="2.2" />
            <line x1="2" y1="3" x2="2" y2="9" stroke="#0f172a" strokeWidth="1.6" />
            <line x1={2 + layout.scalePx} y1="3" x2={2 + layout.scalePx} y2="9" stroke="#0f172a" strokeWidth="1.6" />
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

          {/* Attribution */}
          <text
            x={PRINT_MAP_W - 8}
            y={PRINT_MAP_H - 8}
            textAnchor="end"
            fill="#1e293b"
            fontSize="8"
            fontWeight="600"
            style={{ paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: '2.5px' }}
          >
            {layout.tileAttribution} (Z{layout.zoom})
          </text>
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-slate-50 px-2.5 py-1 text-[10px] text-slate-700">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-700" />
            Tx แม่ข่าย
          </span>
          {mode === 'FM' && relayStation && (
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
              จุดอุปสรรคภูเขา
            </span>
          )}
          {mode === 'AM' && activeLink?.amResult?.hasSkipZone && (
            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-red-600 bg-red-200" />
              วงสีแดง = Skip Zone
            </span>
          )}
        </div>
        <span className="font-mono text-[9.5px] text-slate-500">
          รวม {stations.length} สถานี • WGS84 Web Mercator
        </span>
      </div>
    </div>
  );
}
