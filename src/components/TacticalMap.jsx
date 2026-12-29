import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Maximize2, Plus, Minus, Crosshair, AlertTriangle } from 'lucide-react';
import { EARTH_RADIUS_KM, latLonToMgrs, haversineDistanceKm, calculateBearing } from '../utils/geo';
import PlaceSearchBox from './PlaceSearchBox';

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

function createStationMarkerIcon(role, labelText, isSelected) {
  if (role === 'tx') {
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
            font-size:11px;font-weight:700;letter-spacing:0.05em;
            box-shadow:0 0 18px rgba(52,211,153,0.75);
          ">${labelText}</div>
        </div>
      `,
    });
  }

  if (role === 'relay') {
    return L.divIcon({
      className: 'custom-tactical-marker-relay',
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `
        <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
          <div style="
            width:30px;height:30px;border-radius:6px;transform:rotate(45deg);
            background:rgba(8,24,32,0.94);border:2.5px solid #22d3ee;
            display:flex;align-items:center;justify-content:center;
            box-shadow:0 0 16px rgba(34,211,238,0.7);
          ">
            <span style="transform:rotate(-45deg);color:#67e8f9;font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:700;">${labelText}</span>
          </div>
        </div>
      `,
    });
  }

  return L.divIcon({
    className: 'custom-tactical-marker-rx',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        ${
          isSelected
            ? `<span style="position:absolute;width:38px;height:38px;border-radius:9999px;border:2px dashed #fde68a;background:rgba(251,191,36,0.18);"></span>`
            : ''
        }
        <div style="
          position:relative;width:30px;height:30px;border-radius:9999px;
          background:rgba(10,18,13,0.92);border:2.5px solid ${isSelected ? '#fde047' : '#fbbf24'};
          display:flex;align-items:center;justify-content:center;
          color:${isSelected ? '#fef08a' : '#fbbf24'};font-family:'JetBrains Mono',monospace;
          font-size:10px;font-weight:700;letter-spacing:0.03em;
          box-shadow:0 0 ${isSelected ? '18px rgba(253,224,71,0.8)' : '12px rgba(251,191,36,0.5)'};
        ">${labelText}</div>
      </div>
    `,
  });
}

function createObstructionIcon() {
  return L.divIcon({
    className: 'custom-obstruction-marker',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `
      <div style="
        width:22px;height:22px;border-radius:4px;
        background:rgba(153, 27, 27, 0.94);border:1.5px solid #f87171;
        display:flex;align-items:center;justify-content:center;
        color:#fee2e2;font-size:11px;font-weight:700;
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

function statusToColor(statusCode) {
  if (statusCode === 'blocked') return '#ef4444';
  if (statusCode === 'weak') return '#fbbf24';
  return '#34d399';
}

export default function TacticalMap({
  stations,
  txStation,
  relayStation,
  netLinks,
  activeRxId,
  activeLink,
  mode,
  landmarks,
  mapAction, // null | { type: 'add', role: 'tx'|'rx'|'relay' } | { type: 'move', stationId: string }
  baseLayerKey,
  onChangeBaseLayer,
  onMapPlaceAction,
  onCancelMapAction,
  onDragStation,
  onDragStationEnd,
  onSelectStation,
  onAddStationFromSearch,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersMapRef = useRef(new Map());
  const overlaysRef = useRef(null);

  const mapActionRef = useRef(mapAction);
  const callbacksRef = useRef({
    onMapPlaceAction,
    onDragStation,
    onDragStationEnd,
    onSelectStation,
  });

  const [cursorCoords, setCursorCoords] = useState(null);

  mapActionRef.current = mapAction;
  callbacksRef.current = {
    onMapPlaceAction,
    onDragStation,
    onDragStationEnd,
    onSelectStation,
  };

  // Initialize Full-Screen Thailand Map cleanly (empty slate!)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [13.75, 100.85],
      zoom: 6,
      zoomControl: false,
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

    map.on('click', (e) => {
      const action = mapActionRef.current;
      if (!action) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      callbacksRef.current.onMapPlaceAction(action, lat, lon);
    });

    map.on('mousemove', (e) => {
      const lat = e.latlng.lat;
      const lon = e.latlng.lng;
      setCursorCoords({
        lat,
        lon,
        mgrs: latLonToMgrs(lat, lon),
      });
    });

    map.on('mouseout', () => {
      setCursorCoords(null);
    });

    mapRef.current = map;

    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      map.remove();
      mapRef.current = null;
      markersMapRef.current.clear();
    };
  }, []);

  // Switch tile layer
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

  // Crosshair cursor when placing/moving station
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    container.style.cursor = mapAction ? 'crosshair' : '';
  }, [mapAction]);

  // Sync dynamic markers for all stations in stations[]
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markers = markersMapRef.current;
    const currentIds = new Set(stations.map((s) => s.id));

    // Remove deleted station markers
    for (const [id, marker] of markers.entries()) {
      if (!currentIds.has(id)) {
        map.removeLayer(marker);
        markers.delete(id);
      }
    }

    // Count Rx index labels (Rx1, Rx2, ...)
    let rxCount = 0;
    const rxLabels = new Map();
    for (const st of stations) {
      if (st.role === 'rx') {
        rxCount += 1;
        rxLabels.set(st.id, rxCount === 1 && stations.filter((x) => x.role === 'rx').length === 1 ? 'Rx' : `R${rxCount}`);
      }
    }

    // Create or update markers
    for (const st of stations) {
      const labelText =
        st.role === 'tx' ? 'Tx' : st.role === 'relay' ? 'RLY' : rxLabels.get(st.id) || 'Rx';
      const isSelected = st.id === activeRxId;
      const icon = createStationMarkerIcon(st.role, labelText, isSelected);

      let marker = markers.get(st.id);
      if (!marker) {
        marker = L.marker([st.lat, st.lon], {
          draggable: true,
          icon,
          zIndexOffset: st.role === 'tx' ? 620 : st.role === 'relay' ? 590 : 550,
        }).addTo(map);

        const stationId = st.id;
        marker.on('drag', (e) => {
          const { lat, lng } = e.target.getLatLng();
          callbacksRef.current.onDragStation(stationId, Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        });
        marker.on('dragend', (e) => {
          const { lat, lng } = e.target.getLatLng();
          callbacksRef.current.onDragStationEnd(stationId, Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        });
        marker.on('click', () => {
          callbacksRef.current.onSelectStation(stationId);
        });

        markers.set(st.id, marker);
      } else {
        marker.setLatLng([st.lat, st.lon]);
        marker.setIcon(icon);
      }

      const roleColor =
        st.role === 'tx' ? '#34d399' : st.role === 'relay' ? '#22d3ee' : '#fbbf24';
      const roleThai =
        st.role === 'tx' ? 'แม่ข่าย (TX)' : st.role === 'relay' ? 'ทวนสัญญาณ (RLY)' : 'ลูกข่าย (RX)';

      marker.bindPopup(`
        <div style="min-width:195px;font-size:12px;">
          <div style="font-weight:700;color:${roleColor};margin-bottom:4px;">${roleThai}: ${st.name}</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#e2e8f0;letter-spacing:0.04em;">
            LAT/LON: ${st.lat.toFixed(5)}, ${st.lon.toFixed(5)}<br/>
            MGRS: <span style="color:${roleColor};">${latLonToMgrs(st.lat, st.lon)}</span>
          </div>
          <div style="margin-top:4px;color:#94a3b8;font-size:10.5px;">ลากหมุดเพื่อย้ายตำแหน่งได้ทันที</div>
        </div>
      `);
    }
  }, [stations, activeRxId]);

  // Sync RF link polylines, obstructions, and AM Skip Zone
  useEffect(() => {
    const map = mapRef.current;
    const overlays = overlaysRef.current;
    if (!map || !overlays) return;

    overlays.clearLayers();

    const drawLeg = (pA, pB, statusCode, labelText, fmLegResult, isActive, dashed = false, rxId = null) => {
      const color = statusToColor(statusCode);

      if (isActive) {
        L.polyline(
          [
            [pA.lat, pA.lon],
            [pB.lat, pB.lon],
          ],
          {
            color,
            weight: 8,
            opacity: 0.17,
            interactive: false,
          }
        ).addTo(overlays);
      }

      const line = L.polyline(
        [
          [pA.lat, pA.lon],
          [pB.lat, pB.lon],
        ],
        {
          color,
          weight: isActive ? 3 : 2,
          opacity: isActive ? 0.95 : 0.6,
          dashArray: dashed || statusCode === 'blocked' ? '6, 5' : null,
        }
      ).addTo(overlays);

      if (rxId) {
        line.on('click', () => callbacksRef.current.onSelectStation(rxId));
      }

      if (labelText) {
        line.bindTooltip(labelText, {
          permanent: isActive,
          direction: 'center',
          className: 'tactical-tooltip',
        });
      }

      if (
        isActive &&
        fmLegResult?.worstPoint &&
        (fmLegResult.isLosBlocked || !fmLegResult.isFresnel60Clear)
      ) {
        const wp = fmLegResult.worstPoint;
        const obsMarker = L.marker([wp.lat, wp.lon], {
          icon: createObstructionIcon(),
          interactive: true,
        }).addTo(overlays);

        obsMarker.bindTooltip(
          fmLegResult.isLosBlocked
            ? `▲ จุดติดภูเขา (${wp.elevationM} ม.) ที่ ${wp.distanceKm} กม.`
            : `▲ รุกล้ำ Fresnel 60% (${wp.fresnelPct}%)`,
          {
            direction: 'top',
            className: 'skipzone-tooltip',
          }
        );
      }
    };

    // Draw all Tx -> Rx links (non-active first, active on top)
    const sortedLinks = [...netLinks].sort((a, b) =>
      a.rx.id === activeRxId ? 1 : b.rx.id === activeRxId ? -1 : 0
    );

    for (const lnk of sortedLinks) {
      const isActive = lnk.rx.id === activeRxId;
      if (mode === 'FM' && relayStation && lnk.relaySummary) {
        if (isActive) {
          L.polyline(
            [
              [lnk.tx.lat, lnk.tx.lon],
              [lnk.rx.lat, lnk.rx.lon],
            ],
            {
              color: '#64748b',
              weight: 1.2,
              opacity: 0.4,
              dashArray: '4, 6',
              interactive: false,
            }
          ).addTo(overlays);
        }

        const d1 = haversineDistanceKm(lnk.tx.lat, lnk.tx.lon, relayStation.lat, relayStation.lon);
        const b1 = calculateBearing(lnk.tx.lat, lnk.tx.lon, relayStation.lat, relayStation.lon);
        const d2 = haversineDistanceKm(relayStation.lat, relayStation.lon, lnk.rx.lat, lnk.rx.lon);
        const b2 = calculateBearing(relayStation.lat, relayStation.lon, lnk.rx.lat, lnk.rx.lon);

        drawLeg(
          lnk.tx,
          relayStation,
          lnk.relaySummary.leg1?.statusCode || 'clear',
          `L1: ${d1.toFixed(1)} KM • ${b1.azimuth.toFixed(1)}°`,
          lnk.relaySummary.leg1,
          isActive,
          false,
          lnk.rx.id
        );
        drawLeg(
          relayStation,
          lnk.rx,
          lnk.relaySummary.leg2?.statusCode || 'clear',
          `L2: ${d2.toFixed(1)} KM • ${b2.azimuth.toFixed(1)}°`,
          lnk.relaySummary.leg2,
          isActive,
          false,
          lnk.rx.id
        );
      } else {
        const res = mode === 'FM' ? lnk.fmResult : lnk.amResult;
        drawLeg(
          lnk.tx,
          lnk.rx,
          res?.statusCode || 'clear',
          `${lnk.distanceKm.toFixed(1)} KM • AZ ${lnk.bearing.azimuth.toFixed(1)}° (${lnk.bearing.cardinalEn})`,
          mode === 'FM' ? lnk.fmResult : null,
          isActive,
          mode === 'AM',
          lnk.rx.id
        );
      }
    }

    // AM Mode: Ground Wave circle + Skip Zone warning ring around Tx for active link
    if (mode === 'AM' && txStation && activeLink?.amResult) {
      const am = activeLink.amResult;
      L.circle([txStation.lat, txStation.lon], {
        radius: am.groundWaveKm * 1000,
        color: '#34d399',
        weight: 1.6,
        dashArray: '4, 4',
        fillColor: '#10b981',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(overlays);

      if (am.hasSkipZone) {
        const outerRadiusKm = am.isPenetratingAll
          ? Math.max(activeLink.distanceKm * 1.15, 650)
          : Math.min(2500, am.skipDistanceKm);
        const innerRadiusKm = Math.min(outerRadiusKm - 5, am.groundWaveKm);

        if (outerRadiusKm > innerRadiusKm && innerRadiusKm > 0) {
          const outerRing = generateGeodesicRing(txStation.lat, txStation.lon, outerRadiusKm, 80);
          const innerRing = generateGeodesicRing(txStation.lat, txStation.lon, innerRadiusKm, 64).reverse();

          const skipDonut = L.polygon([outerRing, innerRing], {
            color: '#ef4444',
            weight: 2,
            dashArray: '8, 6',
            fillColor: '#ef4444',
            fillOpacity: am.isRxInSkipZone ? 0.24 : 0.14,
          }).addTo(overlays);

          const skipLabel = am.isPenetratingAll
            ? `⚠ เขต Skip Zone (ความถี่ทะลุชั้น F2 — แนะนำ ${am.fotMHz.toFixed(1)} MHz)`
            : `⚠ Skip Zone (${Math.round(innerRadiusKm)}–${Math.round(outerRadiusKm)} กม.) — แนะนำ ≤ ${am.foF2.toFixed(1)} MHz`;

          skipDonut.bindTooltip(skipLabel, {
            sticky: true,
            className: 'skipzone-tooltip',
          });
        }
      }
    }
  }, [netLinks, activeRxId, activeLink, mode, txStation, relayStation]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    if (stations.length === 0) {
      map.flyTo([13.75, 100.85], 6, { duration: 0.7 });
      return;
    }
    if (stations.length === 1) {
      map.flyTo([stations[0].lat, stations[0].lon], 10, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(stations.map((s) => [s.lat, s.lon]));
    const isDesktop = window.innerWidth >= 1024;
    map.fitBounds(bounds, {
      paddingTopLeft: isDesktop ? [360, 130] : [45, 120],
      paddingBottomRight: isDesktop ? [90, 240] : [45, 170],
      maxZoom: 12,
    });
  };

  const handleSearchAdd = (role, item) => {
    onAddStationFromSearch(role, item);
    mapRef.current?.flyTo([item.lat, item.lon], Math.max(mapRef.current.getZoom(), 9), {
      duration: 0.8,
    });
  };

  const bannerText =
    mapAction?.type === 'add'
      ? `คลิกบนแผนที่เพื่อวางสถานี ${
          mapAction.role === 'tx'
            ? 'แม่ข่าย (Tx)'
            : mapAction.role === 'relay'
              ? 'ทวนสัญญาณ (Relay)'
              : 'ลูกข่าย (Rx)'
        } ใหม่`
      : mapAction?.type === 'move'
        ? 'คลิกบนแผนที่เพื่อย้ายตำแหน่งสถานีที่เลือก'
        : '';

  return (
    <div className="absolute inset-0 z-0 h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      {/* Placement Crosshair Banner */}
      {mapAction && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-[1250] -translate-x-1/2">
          <div className="flex items-center gap-3 rounded-lg border border-emerald-400/80 bg-[#0a120d]/95 px-4 py-2 text-xs text-emerald-200 shadow-[0_0_26px_rgba(16,185,129,0.45)] backdrop-blur-md">
            <Crosshair className="h-4 w-4 animate-pulse text-emerald-400" />
            <span className="font-semibold">{bannerText}</span>
            <button
              type="button"
              onClick={onCancelMapAction}
              className="rounded border border-emerald-500/40 bg-emerald-950/70 px-2 py-0.5 text-[11px] text-emerald-200 hover:bg-emerald-500/25"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* Floating Right Map Controls */}
      <div className="pointer-events-auto fixed top-1/2 right-3 z-[1115] flex -translate-y-1/2 flex-col items-end gap-2 lg:top-[152px] lg:translate-y-0">
        <PlaceSearchBox
          landmarks={landmarks}
          mode={mode}
          hasTx={Boolean(txStation)}
          onAddStationAtLocation={handleSearchAdd}
        />

        {/* Map Layer Switcher */}
        <div className="flex flex-col gap-1 rounded-lg border border-emerald-500/25 bg-[#0a120d]/80 p-1 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md">
          <div className="flex items-center gap-1 px-1.5 pt-0.5 text-[10px] font-semibold tracking-wider text-emerald-400/80 uppercase">
            <Layers className="h-3 w-3" />
            แผนที่
          </div>
          {Object.entries(TILE_LAYERS).map(([key, conf]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeBaseLayer(key)}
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
        <div className="flex flex-col overflow-hidden rounded-lg border border-emerald-500/25 bg-[#0a120d]/80 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md">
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
            title="จัดกึ่งกลางทุกสถานี"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Live ATAK Cursor MGRS HUD */}
        {cursorCoords && (
          <div className="hidden rounded-lg border border-emerald-500/30 bg-[#0a120d]/85 px-2.5 py-1.5 text-right font-mono text-[10px] tracking-wider shadow-[0_0_16px_rgba(0,0,0,0.65)] backdrop-blur-md sm:block">
            <div className="text-[9px] text-emerald-400/75">CURSOR MGRS</div>
            <div className="font-bold text-emerald-400">{cursorCoords.mgrs}</div>
            <div className="text-slate-300">
              {cursorCoords.lat.toFixed(5)}, {cursorCoords.lon.toFixed(5)}
            </div>
          </div>
        )}

        {/* AM Skip Zone quick badge */}
        {mode === 'AM' && activeLink?.amResult?.hasSkipZone && (
          <div className="max-w-[205px] rounded-lg border border-red-500/50 bg-[#1a0a0a]/85 px-2.5 py-1.5 text-[10.5px] text-red-200 shadow-[0_0_16px_rgba(239,68,68,0.35)] backdrop-blur-md">
            <div className="flex items-center gap-1 font-bold text-red-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              SKIP ZONE ALERT
            </div>
            <div className="font-mono mt-0.5 tracking-wider text-red-200/90">
              {activeLink.amResult.isPenetratingAll
                ? 'ทะลุชั้น F2 ทั้งหมด'
                : `${Math.round(activeLink.amResult.groundWaveKm)}–${Math.round(activeLink.amResult.skipDistanceKm)} กม.`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
