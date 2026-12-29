import { EARTH_RADIUS_KM } from './geo.js';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildGeodesicCircleKmlCoords(latDeg, lonDeg, radiusKm, steps = 64) {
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
    pts.push(`${((lon2 * 180) / Math.PI).toFixed(6)},${((lat2 * 180) / Math.PI).toFixed(6)},0`);
  }
  return pts.join(' ');
}

/**
 * Export multi-station tactical communication plan to KML (ATAK / Google Earth / Garmin)
 */
export function exportCommPlanKml({
  mode,
  freqMHz,
  stations,
  txStation,
  relayStation,
  rxStations,
  stationMgrsMap,
  amResult,
}) {
  const docName = `CommPlan-TH (${mode} ${freqMHz.toFixed(2)} MHz — ${stations.length} สถานี)`;

  const roleColor = {
    tx: 'ff99d334',    // Emerald
    relay: 'ffffd422', // Cyan
    rx: 'ff24bffb',    // Amber
  };

  const roleTag = {
    tx: '[TX]',
    relay: '[RLY]',
    rx: '[RX]',
  };

  const placemarks = stations
    .map((st) => {
      const mgrs = stationMgrsMap[st.id] || '';
      const desc = `Role: ${st.role.toUpperCase()}\nMGRS: ${mgrs}\nPower: ${st.powerW}W | Ant Height: ${st.antHeightM}m AGL`;
      return `
    <Placemark>
      <name>${escapeXml(`${roleTag[st.role] || ''} ${st.name}`)}</name>
      <description>${escapeXml(desc)}</description>
      <Style>
        <IconStyle><color>${roleColor[st.role] || 'ffffffff'}</color><scale>1.2</scale></IconStyle>
      </Style>
      <Point><coordinates>${st.lon},${st.lat},0</coordinates></Point>
    </Placemark>`;
    })
    .join('');

  const linkPlacemarks =
    txStation && rxStations.length > 0
      ? rxStations
          .map((rx) => {
            const useRelay = mode === 'FM' && relayStation;
            const coords = useRelay
              ? `${txStation.lon},${txStation.lat},0 ${relayStation.lon},${relayStation.lat},0 ${rx.lon},${rx.lat},0`
              : `${txStation.lon},${txStation.lat},0 ${rx.lon},${rx.lat},0`;
            return `
    <Placemark>
      <name>${escapeXml(`${txStation.name} -> ${rx.name}`)}</name>
      <Style>
        <LineStyle><color>ff99d334</color><width>3</width></LineStyle>
      </Style>
      <LineString>
        <tessellate>1</tessellate>
        <coordinates>${coords}</coordinates>
      </LineString>
    </Placemark>`;
          })
          .join('')
      : '';

  const skipZonePlacemark =
    mode === 'AM' && txStation && amResult?.hasSkipZone && amResult.skipDistanceKm
      ? `
    <Placemark>
      <name>Skip Zone Outer Limit (${amResult.skipDistanceKm} km)</name>
      <description>${escapeXml(`Skip Zone warning for ${freqMHz.toFixed(2)} MHz (FOT: ${amResult.fotMHz.toFixed(2)} MHz)`)}</description>
      <Style>
        <LineStyle><color>ff4444ef</color><width>2.5</width></LineStyle>
        <PolyStyle><color>334444ef</color></PolyStyle>
      </Style>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${buildGeodesicCircleKmlCoords(txStation.lat, txStation.lon, Math.min(2500, amResult.skipDistanceKm))}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>`
      : '';

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(docName)}</name>
    ${placemarks}
    ${linkPlacemarks}
    ${skipZonePlacemark}
  </Document>
</kml>`;

  const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateSlug = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `CommPlan-TH_${mode}_${freqMHz.toFixed(1)}MHz_${dateSlug}.kml`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
