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
 * Export tactical communication plan to KML for ATAK / Google Earth / Garmin
 */
export function exportCommPlanKml({
  mode,
  freqMHz,
  tx,
  rx,
  relay,
  relayEnabled,
  txMgrs,
  rxMgrs,
  relayMgrs,
  distanceKm,
  bearing,
  amResult,
}) {
  const docName = `CommPlan-TH (${mode} ${freqMHz.toFixed(2)} MHz)`;
  const useRelay = mode === 'FM' && relayEnabled && relay;

  const pathCoords = useRelay
    ? `${tx.lon},${tx.lat},0 ${relay.lon},${relay.lat},0 ${rx.lon},${rx.lat},0`
    : `${tx.lon},${tx.lat},0 ${rx.lon},${rx.lat},0`;

  const relayPlacemark = useRelay
    ? `
    <Placemark>
      <name>${escapeXml(`[RLY] ${relay.name}`)}</name>
      <description>${escapeXml(`MGRS: ${relayMgrs}\nHeight: ${relay.antHeightM}m AGL\nPower: ${relay.powerW}W`)}</description>
      <Style>
        <IconStyle><color>ffffd422</color><scale>1.1</scale></IconStyle>
      </Style>
      <Point><coordinates>${relay.lon},${relay.lat},0</coordinates></Point>
    </Placemark>`
    : '';

  const skipZonePlacemark =
    mode === 'AM' && amResult?.hasSkipZone && amResult.skipDistanceKm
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
            <coordinates>${buildGeodesicCircleKmlCoords(tx.lat, tx.lon, Math.min(2500, amResult.skipDistanceKm))}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>`
      : '';

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(docName)}</name>
    <description>${escapeXml(`Distance: ${distanceKm.toFixed(2)} km | Azimuth: ${bearing.azimuth.toFixed(1)}°`)}</description>
    <Placemark>
      <name>${escapeXml(`[TX] ${tx.name}`)}</name>
      <description>${escapeXml(`MGRS: ${txMgrs}\nPower: ${tx.powerW}W | Ant Height: ${tx.antHeightM}m`)}</description>
      <Style>
        <IconStyle><color>ff99d334</color><scale>1.2</scale></IconStyle>
      </Style>
      <Point><coordinates>${tx.lon},${tx.lat},0</coordinates></Point>
    </Placemark>
    ${relayPlacemark}
    <Placemark>
      <name>${escapeXml(`[RX] ${rx.name}`)}</name>
      <description>${escapeXml(`MGRS: ${rxMgrs}\nSensitivity: ${rx.rxSensitivityDbm} dBm | Ant Height: ${rx.antHeightM}m`)}</description>
      <Style>
        <IconStyle><color>ff24bffb</color><scale>1.2</scale></IconStyle>
      </Style>
      <Point><coordinates>${rx.lon},${rx.lat},0</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>${escapeXml(`RF Link ${mode} ${freqMHz.toFixed(2)} MHz`)}</name>
      <Style>
        <LineStyle><color>ff99d334</color><width>3</width></LineStyle>
      </Style>
      <LineString>
        <tessellate>1</tessellate>
        <coordinates>${pathCoords}</coordinates>
      </LineString>
    </Placemark>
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
