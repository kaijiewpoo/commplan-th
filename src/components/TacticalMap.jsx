import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Maximize2, Plus, Minus, Crosshair, AlertTriangle } from 'lucide-react';
import { EARTH_RADIUS_KM, latLonToMgrs } from '../utils/geo';

const TILE_LAYERS = {
  osm_tactical: {
    label: 'OSM ยุทธวิธี',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    toneClass: 'tactical-map-tone',
  },
  topo_tactical: {
    label: 'Topo ภูมิประเทศ',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap, SRTM | OpenTopoMap',
    toneClass: 'tactical-map-tone',
  },
  night_ops: {
    label: 'Night Ops',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    toneClass: 'tactical-night-ops',
  },
};

function createTacticalMarkerIcon(role) {
  const isTx = role === 'tx';

  if (isTx) {
    // Tx beacon with dual animated radar pulse rings
    return L.divIcon({
      className: 'custom-tactical-marker-tx',
      iconSize: [56, 56],
      iconAnchor: [28, 28],
      html: `
        <div style="position:relative;width:56px;height:56px;display:flex;align-items:center;justify-content:center;">
          <span class="tx-pulse-ring-1" style="
            position:absolute;width:32px;height:32px;border-radius:9999px;
            border:2px solid #34d399;background:rgba(16,185,129,0.22);
          "></span>
          <span class="tx-pulse-ring-2" style="
            position:absolute;width:32px;height:32px;border-radius:9999px;
            border:1.5px solid #6ee7b7;background:rgba(52,211,153,0.12);
          "></span>
          <div style="
            position:relative;width:32px;height:32px;border-radius:9999px;
            background:rgba(10,18,13,0.92);border:2.5px solid #34d399;
            display:flex;align-items:center;justify-content:center;
            color:#34d399;font-family:'JetBrains Mono',monospace;
            font-size:11px;font-weight:700;letter-spacing:0.06em;
            box-shadow:0 0 18px rgba(52,211,153,0.75);
          ">Tx</div>
        </div>
      `,
    });
  }

  // Rx tactical diamond/circle target marker
  return L.divIcon({
    className: 'custom-tactical-marker-rx',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    html: `
      <div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
        <div style="
          position:relative;width:30px;height:30px;border-radius:9999px;
          background:rgba(10,18,13,0.92);border:2.5px solid #fbbf24;
          display:flex;align-items:center;justify-content:center;
          color:#fbbf24;font-family:'JetBrains Mono',monospace;
          font-size:11px;font-weight:700;letter-spacing:0.06em;
          box-shadow:0 0 14px rgba(251,191,36,0.55);
        ">Rx</div>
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
        width:24px;height:24px;border-radius:4px;
        background:rgba(153, 27, 27, 0.94);border:1.5px solid #f87171;
        display:flex;align-items:center;justify-content:center;
        color:#fee2e2;font-size:12px;font-weight:700;
        box-shadow:0 0 12px rgba(239,68,68,0.75);
      ">▲</div>
    `,
  });
}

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
  pickMode,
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

  const [baseLayerKey, setBaseLayerKey] = useState('osm_tactical');

  pickModeRef.current = pickMode;
  callbacksRef.current = { onMoveStation, onMoveStationEnd, onClearPickMode };

  // Initialize Full-Screen Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [13.7563, 100.5018],
      zoom: 6,
      zoomControl: false, // Custom tactical zoom buttons on right HUD
      preferCanvas: false,
    });

    const layerConf = TILE_LAYERS.osm_tactical;
    const tile = L.tileLayer(layerConf.url, {
      attribution: layerConf.attribution,
      maxZoom: 18,
    }).addTo(map);

    map.getPane('tilePane')?.classList.add(layerConf.toneClass);

    tileLayerRef.current = tile;
    overlaysRef.current = L.layerGroup().addTo(map);

    const txMarker = L.marker([tx.lat, tx.lon], {
      draggable: true,
      icon: createTacticalMarkerIcon('tx'),
      zIndexOffset: 600,
    }).addTo(map);

    const rxMarker = L.marker([rx.lat, rx.lon], {
      draggable: true,
      icon: createTacticalMarkerIcon('rx'),
      zIndexOffset: 550,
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

    const bounds = L.latLngBounds([
      [tx.lat, tx.lon],
      [rx.lat, rx.lon],
    ]);
    map.fitBounds(bounds, { paddingTopLeft: [360, 120], paddingBottomRight: [80, 260], maxZoom: 11 });

    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer and tone filter
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const conf = TILE_LAYERS[baseLayerKey] || TILE_LAYERS.osm_tactical;
    const newTile = L.tileLayer(conf.url, {
      attribution: conf.attribution,
      maxZoom: 18,
    }).addTo(map);
    tileLayerRef.current = newTile;

    const pane = map.getPane('tilePane');
    if (pane) {
      pane.classList.remove('tactical-map-tone', 'tactical-night-ops');
      pane.classList.add(conf.toneClass);
    }
  }, [baseLayerKey]);

  // Cursor when pick mode active
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    container.style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode]);

  // Sync markers, RF beam path, obstruction markers, and AM Skip Zone donut
  useEffect(() => {
    const map = mapRef.current;
    const overlays = overlaysRef.current;
    if (!map || !overlays) return;

    txMarkerRef.current?.setLatLng([tx.lat, tx.lon]);
    rxMarkerRef.current?.setLatLng([rx.lat, rx.lon]);

    txMarkerRef.current?.bindPopup(`
      <div style="min-width:200px;font-size:12px;">
        <div style="font-weight:700;color:#34d399;margin-bottom:4px;letter-spacing:0.04em;">[TX] แม่ข่าย: ${tx.name}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#e2e8f0;letter-spacing:0.04em;">
          LAT/LON: ${tx.lat.toFixed(5)}, ${tx.lon.toFixed(5)}<br/>
          MGRS: <span style="color:#6ee7b7;">${latLonToMgrs(tx.lat, tx.lon)}</span>
        </div>
        <div style="margin-top:5px;color:#94a3b8;font-size:10.5px;">ลากหมุดเพื่อย้ายตำแหน่งแบบ Real-time</div>
      </div>
    `);

    rxMarkerRef.current?.bindPopup(`
      <div style="min-width:200px;font-size:12px;">
        <div style="font-weight:700;color:#fbbf24;margin-bottom:4px;letter-spacing:0.04em;">[RX] ลูกข่าย: ${rx.name}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#e2e8f0;letter-spacing:0.04em;">
          LAT/LON: ${rx.lat.toFixed(5)}, ${rx.lon.toFixed(5)}<br/>
          MGRS: <span style="color:#fcd34d;">${latLonToMgrs(rx.lat, rx.lon)}</span>
        </div>
        <div style="margin-top:5px;color:#94a3b8;font-size:10.5px;">ลากหมุดเพื่อย้ายตำแหน่งแบบ Real-time</div>
      </div>
    `);

    overlays.clearLayers();

    const activeStatus = mode === 'FM' ? fmResult?.statusCode : amResult?.statusCode;
    const lineColor =
      activeStatus === 'blocked'
        ? '#ef4444'
        : activeStatus === 'weak'
          ? '#fbbf24'
          : '#34d399';

    // Subtle outer glow path
    L.polyline(
      [
        [tx.lat, tx.lon],
        [rx.lat, rx.lon],
      ],
      {
        color: lineColor,
        weight: 8,
        opacity: 0.18,
        interactive: false,
      }
    ).addTo(overlays);

    // Primary tactical RF path polyline
    const pathLine = L.polyline(
      [
        [tx.lat, tx.lon],
        [rx.lat, rx.lon],
      ],
      {
        color: lineColor,
        weight: 2.8,
        opacity: 0.95,
        dashArray: mode === 'AM' ? '8, 6' : activeStatus === 'blocked' ? '6, 5' : null,
      }
    ).addTo(overlays);

    pathLine.bindTooltip(
      `${distanceKm.toFixed(1)} KM • AZ ${bearing.azimuth.toFixed(1)}° (${bearing.cardinalEn})`,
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
          ? `▲ จุดติดภูเขา (${wp.elevationM} ม.) ที่ ${wp.distanceKm} กม.`
          : `▲ รุกล้ำ Fresnel 60% (${wp.fresnelPct}%) ที่ ${wp.distanceKm} กม.`,
        {
          direction: 'top',
          className: 'skipzone-tooltip',
        }
      );
    }

    // AM Mode: Ground Wave circle + Skip Zone warning ring around Tx
    if (mode === 'AM' && amResult) {
      L.circle([tx.lat, tx.lon], {
        radius: amResult.groundWaveKm * 1000,
        color: '#34d399',
        weight: 1.6,
        dashArray: '4, 4',
        fillColor: '#10b981',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(overlays);

      if (amResult.hasSkipZone) {
        const outerRadiusKm = amResult.isPenetratingAll
          ? Math.max(distanceKm * 1.15, 650)
          : Math.min(2500, amResult.skipDistanceKm);
        const innerRadiusKm = Math.min(outerRadiusKm - 5, amResult.groundWaveKm);

        if (outerRadiusKm > innerRadiusKm && innerRadiusKm > 0) {
          const outerRing = generateGeodesicRing(tx.lat, tx.lon, outerRadiusKm, 80);
          const innerRing = generateGeodesicRing(tx.lat, tx.lon, innerRadiusKm, 64).reverse();

          const skipDonut = L.polygon([outerRing, innerRing], {
            color: '#ef4444',
            weight: 2,
            dashArray: '8, 6',
            fillColor: '#ef4444',
            fillOpacity: amResult.isRxInSkipZone ? 0.24 : 0.14,
          }).addTo(overlays);

          const skipLabel = amResult.isPenetratingAll
            ? `⚠ เขต Skip Zone (ความถี่ทะลุชั้น F2 — ลดลงที่ ${amResult.fotMHz.toFixed(1)} MHz)`
            : `⚠ Skip Zone (${Math.round(innerRadiusKm)}–${Math.round(outerRadiusKm)} กม.) — แนะนำ ≤ ${amResult.foF2.toFixed(1)} MHz`;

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
    const isDesktop = window.innerWidth >= 1024;
    map.fitBounds(bounds, {
      paddingTopLeft: isDesktop ? [380, 130] : [40, 120],
      paddingBottomRight: isDesktop ? [80, 250] : [40, 180],
      maxZoom: 12,
    });
  };

  return (
    <div className="absolute inset-0 z-0 h-full w-full">
      {/* 100% Full-Screen Leaflet Canvas */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Pick-Mode Crosshair Banner (Floating Top Center) */}
      {pickMode && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-[1200] -translate-x-1/2">
          <div className="flex items-center gap-3 rounded-lg border border-emerald-400/70 bg-[#0a120d]/90 px-4 py-2 text-xs text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.4)] backdrop-blur-md">
            <Crosshair className="h-4 w-4 animate-pulse text-emerald-400" />
            <span className="font-semibold">
              คลิกบนแผนที่เพื่อปักหมุดสถานี{' '}
              {pickMode === 'tx' ? 'Tx (แม่ข่าย)' : 'Rx (ลูกข่าย)'}
            </span>
            <button
              type="button"
              onClick={onClearPickMode}
              className="rounded border border-emerald-500/40 bg-emerald-950/70 px-2 py-0.5 text-[11px] text-emerald-200 hover:bg-emerald-500/25"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* Floating Right Map Controls (Layer Switcher + Zoom + Fit Bounds) */}
      <div className="pointer-events-auto fixed top-[220px] right-3 z-[1050] flex flex-col items-end gap-2 lg:top-[152px]">
        {/* Map Layer Switcher */}
        <div className="flex flex-col gap-1 rounded-lg border border-emerald-500/25 bg-[#0a120d]/75 p-1 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md">
          <div className="flex items-center gap-1 px-1.5 pt-0.5 text-[10px] font-semibold tracking-wider text-emerald-400/80 uppercase">
            <Layers className="h-3 w-3" />
            แผนที่
          </div>
          {Object.entries(TILE_LAYERS).map(([key, conf]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBaseLayerKey(key)}
              className={`rounded px-2 py-1 text-right text-[11px] font-medium transition ${
                baseLayerKey === key
                  ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                  : 'border border-transparent text-slate-300 hover:bg-emerald-950/50 hover:text-emerald-200'
              }`}
            >
              {conf.label}
            </button>
          ))}
        </div>

        {/* Zoom & Fit Controls */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-emerald-500/25 bg-[#0a120d]/75 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            className="flex h-8 w-8 items-center justify-center border-b border-emerald-500/20 text-slate-200 transition hover:bg-emerald-500/20 hover:text-emerald-300"
            title="ซูมเข้า"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            className="flex h-8 w-8 items-center justify-center border-b border-emerald-500/20 text-slate-200 transition hover:bg-emerald-500/20 hover:text-emerald-300"
            title="ซูมออก"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleFitBounds}
            className="flex h-8 w-8 items-center justify-center text-emerald-400 transition hover:bg-emerald-500/20 hover:text-emerald-200"
            title="จัดกึ่งกลางเส้นทาง Tx ↔ Rx"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* AM Skip Zone / FM Obstruction quick badge */}
        {mode === 'AM' && amResult?.hasSkipZone && (
          <div className="max-w-[205px] rounded-lg border border-red-500/50 bg-[#1a0a0a]/85 px-2.5 py-1.5 text-[10.5px] text-red-200 shadow-[0_0_16px_rgba(239,68,68,0.35)] backdrop-blur-md">
            <div className="flex items-center gap-1 font-bold text-red-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              SKIP ZONE ALERT
            </div>
            <div className="font-mono mt-0.5 tracking-wider text-red-200/90">
              {amResult.isPenetratingAll
                ? 'ทะลุชั้น F2 ทั้งหมด'
                : `${Math.round(amResult.groundWaveKm)}–${Math.round(amResult.skipDistanceKm)} กม.`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
