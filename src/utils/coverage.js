import { EARTH_RADIUS_KM } from './geo.js';
import { estimateSimulatedThailandElevation } from './elevation.js';
import { EFFECTIVE_EARTH_RADIUS_KM, calculateFsplDb, calculateKnifeEdgeLossDb, wattsToDbm } from './fmPropagation.js';

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

/**
 * Compute destination lat/lon given origin, bearing (deg), and distance (km)
 */
function destinationPoint(latDeg, lonDeg, bearingDeg, distanceKm) {
  const lat1 = toRad(latDeg);
  const lon1 = toRad(lonDeg);
  const brg = toRad(bearingDeg);
  const ang = distanceKm / EARTH_RADIUS_KM;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(ang) + Math.cos(lat1) * Math.sin(ang) * Math.cos(brg)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brg) * Math.sin(ang) * Math.cos(lat1),
      Math.cos(ang) - Math.sin(lat1) * Math.sin(lat2)
    );
  return {
    lat: Number(toDeg(lat2).toFixed(5)),
    lon: Number(toDeg(lon2).toFixed(5)),
  };
}

async function fetchBatchElevations(points, forceSimulated = false) {
  if (forceSimulated) {
    return {
      elevations: points.map((p) => estimateSimulatedThailandElevation(p.lat, p.lon)),
      source: 'simulated',
    };
  }

  // Chunk into batches of <= 98 points for Open-Meteo Copernicus DEM (CORS-native)
  const chunkSize = 96;
  const chunks = [];
  for (let i = 0; i < points.length; i += chunkSize) {
    chunks.push(points.slice(i, i + chunkSize));
  }

  try {
    const results = await Promise.all(
      chunks.map(async (chunk) => {
        const lats = chunk.map((p) => p.lat).join(',');
        const lons = chunk.map((p) => p.lon).join(',');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        try {
          const res = await fetch(
            `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`,
            { signal: controller.signal }
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (!Array.isArray(data?.elevation) || data.elevation.length !== chunk.length) {
            throw new Error('Invalid DEM batch');
          }
          return data.elevation.map((v) => Math.round(Number(v ?? 0)));
        } finally {
          clearTimeout(timer);
        }
      })
    );

    return {
      elevations: results.flat(),
      source: 'open-meteo',
    };
  } catch {
    return {
      elevations: points.map((p) => estimateSimulatedThailandElevation(p.lat, p.lon)),
      source: 'simulated',
    };
  }
}

/**
 * Compute 360-degree Radial RF Coverage Viewshed around a Tx station (24 bearings x 8 distance rings)
 * using real Copernicus DEM (or offline fallback), K=4/3 earth curvature, Knife-Edge diffraction, and Link Budget.
 */
export async function computeTxCoverage({
  tx,
  txGainDbi = 6,
  freqMHz = 145,
  maxRadiusKm = 30,
  rxHeightM = 3,
  rxGainDbi = 0,
  rxSensitivityDbm = -118,
  clutterLossDb = 0,
  forceSimulated = false,
}) {
  const numBearings = 24; // every 15 degrees
  const numRings = 8;
  const fGHz = Math.max(0.001, freqMHz / 1000);

  // Point 0 is Tx center; remaining points are numBearings * numRings
  const samplePoints = [{ lat: Number(tx.lat.toFixed(5)), lon: Number(tx.lon.toFixed(5)) }];
  for (let bIdx = 0; bIdx < numBearings; bIdx++) {
    const az = (360 / numBearings) * bIdx;
    for (let rIdx = 1; rIdx <= numRings; rIdx++) {
      const distKm = (maxRadiusKm * rIdx) / numRings;
      samplePoints.push(destinationPoint(tx.lat, tx.lon, az, distKm));
    }
  }

  const { elevations, source } = await fetchBatchElevations(samplePoints, forceSimulated);
  const txGroundM = elevations[0];
  const txTipM = txGroundM + (tx.antHeightM || 15);
  const txPowerDbm = wattsToDbm(tx.powerW || 50);
  const eirpDbm = txPowerDbm + txGainDbi - (tx.cableLossDb || 1.5);

  const clearPolygon = [];
  const weakPolygon = [];
  const radialStats = [];

  for (let bIdx = 0; bIdx < numBearings; bIdx++) {
    const az = (360 / numBearings) * bIdx;
    const baseOffset = 1 + bIdx * numRings;

    let maxClearDistKm = 0;
    let maxWeakDistKm = 0;

    // Evaluate each ring step along this radial
    for (let rIdx = 1; rIdx <= numRings; rIdx++) {
      const dTotal = (maxRadiusKm * rIdx) / numRings;
      const rxGroundM = elevations[baseOffset + rIdx - 1];
      const rxTipM = rxGroundM + rxHeightM;

      // Check worst obstruction across intermediate ring points 1..(rIdx-1)
      let worstNu = -2;
      let isBlocked = false;

      for (let k = 1; k < rIdx; k++) {
        const d1 = (maxRadiusKm * k) / numRings;
        const d2 = dTotal - d1;
        const elevK = elevations[baseOffset + k - 1];
        const bulgeM = ((d1 * d2) / (2 * EFFECTIVE_EARTH_RADIUS_KM)) * 1000;
        const effTerrainM = elevK + bulgeM;
        const losM = txTipM + (d1 / dTotal) * (rxTipM - txTipM);
        const r1M = 17.32 * Math.sqrt((d1 * d2) / (fGHz * dTotal));

        if (effTerrainM > losM) isBlocked = true;
        if (r1M > 0.01) {
          const nu = Math.SQRT2 * ((effTerrainM - losM) / r1M);
          if (nu > worstNu) worstNu = nu;
        }
      }

      const fsplDb = calculateFsplDb(dTotal, freqMHz);
      const diffDb = calculateKnifeEdgeLossDb(worstNu);
      const rxPowerDbm = eirpDbm - (fsplDb + diffDb + clutterLossDb) + rxGainDbi - 1.0;
      const marginDb = rxPowerDbm - rxSensitivityDbm;

      if (!isBlocked && marginDb >= 12) {
        maxClearDistKm = dTotal;
        maxWeakDistKm = dTotal;
      } else if (marginDb >= 0 && (!isBlocked || diffDb < 18)) {
        maxWeakDistKm = Math.max(maxWeakDistKm, dTotal);
      } else {
        // Blocked sharply by mountain ridge — stop advancing clear coverage beyond shadow
        if (isBlocked && diffDb >= 20) break;
      }
    }

    // Minimum tiny radius so polygon stays valid around Tx
    const clearR = Math.max(maxRadiusKm * 0.06, maxClearDistKm);
    const weakR = Math.max(clearR, maxWeakDistKm);

    const clearPt = destinationPoint(tx.lat, tx.lon, az, clearR);
    const weakPt = destinationPoint(tx.lat, tx.lon, az, weakR);

    clearPolygon.push([clearPt.lat, clearPt.lon]);
    weakPolygon.push([weakPt.lat, weakPt.lon]);
    radialStats.push({ az, clearKm: maxClearDistKm, weakKm: maxWeakDistKm });
  }

  // Approximate covered area (sum of circular sector areas)
  const sectorAngleRad = (2 * Math.PI) / numBearings;
  const clearAreaKm2 = radialStats.reduce(
    (sum, r) => sum + 0.5 * r.clearKm * r.clearKm * sectorAngleRad,
    0
  );
  const weakAreaKm2 = radialStats.reduce(
    (sum, r) => sum + 0.5 * r.weakKm * r.weakKm * sectorAngleRad,
    0
  );

  const avgClearKm =
    radialStats.reduce((sum, r) => sum + r.clearKm, 0) / numBearings;
  const maxClearKm = Math.max(...radialStats.map((r) => r.clearKm));
  const minSector = radialStats.reduce((best, r) => (r.clearKm < best.clearKm ? r : best), radialStats[0]);

  return {
    txId: tx.id,
    txName: tx.name,
    maxRadiusKm,
    freqMHz,
    source,
    sourceLabel: source === 'open-meteo' ? 'Copernicus DEM (จริง)' : 'โหมดจำลอง (ออฟไลน์)',
    clearPolygon,
    weakPolygon,
    clearAreaKm2: Math.round(clearAreaKm2),
    weakAreaKm2: Math.round(weakAreaKm2),
    avgClearKm: Number(avgClearKm.toFixed(1)),
    maxClearKm: Number(maxClearKm.toFixed(1)),
    shortestSector: minSector,
  };
}
