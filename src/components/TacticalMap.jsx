import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Maximize2, Crosshair, AlertTriangle } from 'lucide-react';
import { EARTH_RADIUS_KM, latLonToMgrs } from '../utils/geo';

const TILE_LAYERS = {
  dark_osm: {
    label: 'Dark Tactical',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    darkFilter: true,
  },
  osm: {
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    darkFilter: false,
  },
  topo: {
    label: 'Topo ภูมิประเทศ',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap, SRTM | OpenTopoMap',
    darkFilter: false,
  },
};

function createTacticalMarkerIcon(role) {
  const isTx = role === 'tx';
  const color = isTx ? '#10b981' : '#f59e0b';
  const ringBg = isTx ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)';
  const label = isTx ? 'Tx' : 'Rx';

  return L.divIcon({
    className: 'custom-tactical-marker',
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    html: `
      <div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
        <span class="marker-pulse-ring" style="position:absolute;inset:2px;border-radius:9999px;background:${ringBg};"></span>
        <div style="
          position:relative;
          width:30px;height:30px;border-radius:9999px;
          background:#090d16;border:2.5px solid ${color};
          display:flex;align-items:center;justify-content:center;
          color:${color};font-family:'JetBrains Mono',monospace;
          font-size:11px;font-weight:700;
          box-shadow:0 0 14px ${ringBg};
        ">${label}</div>
      </div>
    `,
  });
}

function createObstructionIcon() {
  return L.divIcon({
    className: 'custom-obstruction-marker',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `
      <div style="
        width:24px;height:24px;border-radius:6px;
        background:rgba(159, 18, 57, 0.92);border:1.5px solid #fda4af;
        display:flex;align-items:center;justify-content:center;
        color:#ffe4e6;font-size:12px;font-weight:700;
        box-shadow:0 2px 10px rgba(244,63,94,0.6);
      ">▲</div>
    `,
  });
}

/**
 * Generate geodesic circle coordinates around (lat, lon) at radiusKm for drawing donut polygon (Skip Zone)
 */
function generateGeodesicRing(latDeg, lonDeg, radiusKm, steps = 72) {
  const lat1 = (latDeg * Math.PI) / 180;
  const lon1 = (lonDeg * Math.PI) / 180;
  const angDist = radiusKm / EARTH_RADIUS_KM;
  const coords = [];

  for (let i = 0; i <= steps; i++) {
    const bearing = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angDist) +
        Math.cos(lat1) * Math.sin(angDist) * Math.cos(bearing)
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angDist) * Math.cos(lat1),
        Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
      );
    coords.push([(lat2 * 180) / Math.PI, (lon2 * 180) / Math.PI]);
  }
  return coords;
}

export default function TacticalMap({
  tx,
  rx,
  mode,
  distanceKm,
  bearing,
  fmResult,
  amResult,
  pickMode, // null | 'tx' | 'rx'
  onMoveStation,
  onMoveStationEnd,
  onClearPickMode,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const txMarkerRef = useRef(null);
  const rxMarkerRef = useRef(null);
  const overlaysRef = useRef(null);
  const pickModeRef = useRef(pickMode);
  const callbacksRef = useRef({ onMoveStation, onMoveStationEnd, onClearPickMode });

  const [baseLayerKey, setBaseLayerKey] = useState('dark_osm');

  pickModeRef.current = pickMode;
  callbacksRef.current = { onMoveStation, onMoveStationEnd, onClearPickMode };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [13.7563, 100.5018],
      zoom: 6,
      zoomControl: true,
      preferCanvas: false,
    });

    const layerConf = TILE_LAYERS.dark_osm;
    const tile = L.tileLayer(layerConf.url, {
      attribution: layerConf.attribution,
      maxZoom: 18,
    }).addTo(map);

    if (layerConf.darkFilter) {
      map.getPane('tilePane')?.classList.add('tactical-dark-tiles');
    }

    tileLayerRef.current = tile;
    overlaysRef.current = L.layerGroup().addTo(map);

    // Create draggable Tx & Rx markers
    const txMarker = L.marker([tx.lat, tx.lon], {
      draggable: true,
      icon: createTacticalMarkerIcon('tx'),
      zIndexOffset: 500,
    }).addTo(map);

    const rxMarker = L.marker([rx.lat, rx.lon], {
      draggable: true,
      icon: createTacticalMarkerIcon('rx'),
      zIndexOffset: 500,
    }).addTo(map);

    txMarker.on('drag', (e) => {
      const { lat, lng } = e.target.getLatLng();
      callbacksRef.current.onMoveStation('tx', Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });
    txMarker.on('dragend', (e) => {
      const { lat, lng } = e.target.getLatLng();
      callbacksRef.current.onMoveStationEnd('tx', Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });

    rxMarker.on('drag', (e) => {
      const { lat, lng } = e.target.getLatLng();
      callbacksRef.current.onMoveStation('rx', Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });
    rxMarker.on('dragend', (e) => {
      const { lat, lng } = e.target.getLatLng();
      callbacksRef.current.onMoveStationEnd('rx', Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });

    map.on('click', (e) => {
      const activePick = pickModeRef.current;
      if (!activePick) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      callbacksRef.current.onMoveStationEnd(activePick, lat, lon);
      callbacksRef.current.onClearPickMode();
    });

    txMarkerRef.current = txMarker;
    rxMarkerRef.current = rxMarker;
    mapRef.current = map;

    // Fit initial markers smoothly
    const bounds = L.latLngBounds([
      [tx.lat, tx.lon],
      [rx.lat, rx.lon],
    ]);
    map.fitBounds(bounds, { padding: [55, 55], maxZoom: 11 });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const conf = TILE_LAYERS[baseLayerKey] || TILE_LAYERS.dark_osm;
    const newTile = L.tileLayer(conf.url, {
      attribution: conf.attribution,
      maxZoom: 18,
    }).addTo(map);
    tileLayerRef.current = newTile;

    const pane = map.getPane('tilePane');
    if (pane) {
      if (conf.darkFilter) pane.classList.add('tactical-dark-tiles');
      else pane.classList.remove('tactical-dark-tiles');
    }
  }, [baseLayerKey]);

  // Update cursor when pickMode active
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    container.style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode]);

  // Sync markers, path line, obstruction marker, and AM Skip Zone circles
  useEffect(() => {
    const map = mapRef.current;
    const overlays = overlaysRef.current;
    if (!map || !overlays) return;

    txMarkerRef.current?.setLatLng([tx.lat, tx.lon]);
    rxMarkerRef.current?.setLatLng([rx.lat, rx.lon]);

    txMarkerRef.current?.bindPopup(`
      <div style="min-width:190px;font-size:12px;">
        <div style="font-weight:700;color:#34d399;margin-bottom:3px;">Tx แม่ข่าย: ${tx.name}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#cbd5e1;">
          Lat/Lon: ${tx.lat.toFixed(5)}, ${tx.lon.toFixed(5)}<br/>
          MGRS: ${latLonToMgrs(tx.lat, tx.lon)}
        </div>
        <div style="margin-top:4px;color:#94a3b8;font-size:11px;">ลากหมุดเพื่อย้ายตำแหน่งได้ทันที</div>
      </div>
    `);

    rxMarkerRef.current?.bindPopup(`
      <div style="min-width:190px;font-size:12px;">
        <div style="font-weight:700;color:#fbbf24;margin-bottom:3px;">Rx ลูกข่าย: ${rx.name}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#cbd5e1;">
          Lat/Lon: ${rx.lat.toFixed(5)}, ${rx.lon.toFixed(5)}<br/>
          MGRS: ${latLonToMgrs(rx.lat, rx.lon)}
        </div>
        <div style="margin-top:4px;color:#94a3b8;font-size:11px;">ลากหมุดเพื่อย้ายตำแหน่งได้ทันที</div>
      </div>
    `);

    overlays.clearLayers();

    const activeStatus = mode === 'FM' ? fmResult?.statusCode : amResult?.statusCode;
    const lineColor =
      activeStatus === 'blocked'
        ? '#f43f5e'
        : activeStatus === 'weak'
          ? '#f59e0b'
          : '#10b981';

    // Radio path polyline
    const pathLine = L.polyline(
      [
        [tx.lat, tx.lon],
        [rx.lat, rx.lon],
      ],
      {
        color: lineColor,
        weight: 3,
        opacity: 0.9,
        dashArray: mode === 'AM' ? '8, 6' : activeStatus === 'blocked' ? '6, 6' : null,
      }
    ).addTo(overlays);

    // Midpoint tactical label
    pathLine.bindTooltip(
      `${distanceKm.toFixed(1)} กม. • Az ${bearing.azimuth.toFixed(1)}° (${bearing.cardinalEn})`,
      {
        permanent: true,
        direction: 'center',
        className: 'tactical-tooltip',
      }
    );

    // FM Mode: mark worst terrain obstruction point on the map
    if (
      mode === 'FM' &&
      fmResult?.worstPoint &&
      (fmResult.isLosBlocked || !fmResult.isFresnel60Clear)
    ) {
      const wp = fmResult.worstPoint;
      const obsMarker = L.marker([wp.lat, wp.lon], {
        icon: createObstructionIcon(),
        interactive: true,
      }).addTo(overlays);

      obsMarker.bindTooltip(
        fmResult.isLosBlocked
          ? `จุดติดภูเขา (${wp.elevationM} ม.) ระยะ ${wp.distanceKm} กม.`
          : `จุดรุกล้ำ Fresnel 60% (${wp.fresnelPct}%) ที่ ${wp.distanceKm} กม.`,
        {
          direction: 'top',
          className: 'skipzone-tooltip',
        }
      );
    }

    // AM Mode: Ground Wave circle + Skip Zone warning ring around Tx
    if (mode === 'AM' && amResult) {
      // Ground Wave coverage circle
      L.circle([tx.lat, tx.lon], {
        radius: amResult.groundWaveKm * 1000,
        color: '#34d399',
        weight: 1.5,
        dashArray: '4, 4',
        fillColor: '#10b981',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(overlays);

      // Skip Zone warning ring if frequency > foF2
      if (amResult.hasSkipZone) {
        const outerRadiusKm = amResult.isPenetratingAll
          ? Math.max(distanceKm * 1.15, 650)
          : Math.min(2500, amResult.skipDistanceKm);
        const innerRadiusKm = Math.min(outerRadiusKm - 5, amResult.groundWaveKm);

        if (outerRadiusKm > innerRadiusKm && innerRadiusKm > 0) {
          const outerRing = generateGeodesicRing(tx.lat, tx.lon, outerRadiusKm, 80);
          const innerRing = generateGeodesicRing(tx.lat, tx.lon, innerRadiusKm, 64).reverse();

          const skipDonut = L.polygon([outerRing, innerRing], {
            color: '#f43f5e',
            weight: 2,
            dashArray: '8, 6',
            fillColor: '#ef4444',
            fillOpacity: amResult.isRxInSkipZone ? 0.2 : 0.12,
          }).addTo(overlays);

          const skipLabel = amResult.isPenetratingAll
            ? `⚠ เขตอับสัญญาณ Skip Zone (ความถี่ทะลุชั้น F2 — แนะนำลดความถี่ลงที่ ${amResult.fotMHz.toFixed(1)} MHz)`
            : `⚠ Skip Zone (${Math.round(innerRadiusKm)}–${Math.round(outerRadiusKm)} กม.) — แนะนำลดความถี่ ≤ ${amResult.foF2.toFixed(1)} MHz`;

          skipDonut.bindTooltip(skipLabel, {
            sticky: true,
            className: 'skipzone-tooltip',
          });
        }
      }
    }
  }, [tx, rx, mode, distanceKm, bearing, fmResult, amResult]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds([
      [tx.lat, tx.lon],
      [rx.lat, rx.lon],
    ]);
    map.fitBounds(bounds, { padding: [60, 60], maxZoom: 12 });
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/80 shadow-lg">
      {/* Top Overlay Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-950/75 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            แผนที่ยุทธวิธีประเทศไทย (Interactive Map)
          </h2>
          <span className="hidden text-xs text-slate-400 sm:inline">
            • ลากหมุด Tx / Rx เพื่อปรับตำแหน่งแบบ Real-time
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Layer selector */}
          <div className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-900 p-0.5 text-[11px]">
            <Layers className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
            {Object.entries(TILE_LAYERS).map(([key, conf]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBaseLayerKey(key)}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  baseLayerKey === key
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {conf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleFitBounds}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="ปรับมุมมองให้เห็นทั้งสถานี Tx และ Rx"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            พอดีเส้นทาง
          </button>
        </div>
      </div>

      {/* Pick-mode banner */}
      {pickMode && (
        <div className="flex items-center justify-between border-b border-sky-500/40 bg-sky-950/60 px-3.5 py-1.5 text-xs text-sky-200">
          <span className="flex items-center gap-1.5 font-medium">
            <Crosshair className="h-3.5 w-3.5 animate-pulse" />
            คลิกตำแหน่งใดก็ได้บนแผนที่เพื่อวางหมุดสถานี{' '}
            {pickMode === 'tx' ? 'Tx (แม่ข่าย)' : 'Rx (ลูกข่าย)'}
          </span>
          <button
            type="button"
            onClick={onClearPickMode}
            className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
          >
            ยกเลิก
          </button>
        </div>
      )}

      {/* Map Viewport */}
      <div ref={containerRef} className="h-[420px] w-full sm:h-[460px] lg:h-[500px]" />

      {/* Bottom Map Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 bg-slate-950/85 px-3.5 py-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-emerald-400 bg-emerald-500/30" />
            Tx แม่ข่าย
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-amber-400 bg-amber-500/30" />
            Rx ลูกข่าย
          </span>
          {mode === 'AM' && amResult && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-dashed border-emerald-400 bg-emerald-500/15" />
                Ground Wave (~{amResult.groundWaveKm} กม.)
              </span>
              {amResult.hasSkipZone && (
                <span className="inline-flex items-center gap-1.5 font-medium text-rose-300">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                  วงกลมสีแดง = Skip Zone (
                  {amResult.isPenetratingAll
                    ? 'ทะลุชั้นบรรยากาศ'
                    : `${Math.round(amResult.groundWaveKm)}–${Math.round(amResult.skipDistanceKm)} กม.`}
                  )
                </span>
              )}
            </>
          )}
          {mode === 'FM' && fmResult?.worstPoint && (fmResult.isLosBlocked || !fmResult.isFresnel60Clear) && (
            <span className="inline-flex items-center gap-1 font-medium text-rose-300">
              <span className="rounded bg-rose-900/90 px-1 text-[10px] text-rose-200">▲</span>
              จุดอุปสรรคภูมิประเทศ ({fmResult.worstPoint.elevationM} ม. ที่ {fmResult.worstPoint.distanceKm} กม.)
            </span>
          )}
        </div>
        <span className="font-mono-tech text-[10px] text-slate-500">WGS84 / MGRS</span>
      </div>
    </div>
  );
}
