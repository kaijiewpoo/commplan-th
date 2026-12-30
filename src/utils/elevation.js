import { interpolatePath } from './geo.js';

const REQUEST_TIMEOUT_MS = 8500;

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deterministic synthetic Thailand terrain model for offline fallback.
 * Captures macro topographic regions of Thailand including Eastern Sa Kaeo / Sankamphaeng / Bantad / Khao Soi Dao ranges.
 */
export function estimateSimulatedThailandElevation(lat, lon) {
  let base = 20;

  // Northern highlands (lat > 16.8)
  if (lat > 16.8) {
    const northFactor = Math.min(1, (lat - 16.8) / 2.6);
    base += 260 * northFactor;
    const ridge1 = Math.exp(-(((lon - 98.45) / 0.45) ** 2)) * 980 * northFactor;
    const ridge2 = Math.exp(-(((lon - 98.92) / 0.22) ** 2)) * 720 * northFactor;
    const ridge3 = Math.exp(-(((lon - 100.85) / 0.4) ** 2)) * 680 * northFactor;
    base += ridge1 + ridge2 + ridge3;
  }

  // Western Tenasserim mountain belt (Kanchanaburi - Tak - Phetchaburi)
  if (lat >= 11.5 && lat <= 17.5 && lon < 99.6) {
    const westRidge = Math.exp(-(((lon - 98.75) / 0.42) ** 2)) * 650;
    base += westRidge;
  }

  // Phetchabun / Dong Phaya Yen / Khao Yai / Sankamphaeng (Nakhon Ratchasima - Prachin Buri - Sa Kaeo North)
  if (lat >= 13.8 && lat <= 17.5) {
    const khaoYai =
      Math.exp(-(((lat - 14.45) / 0.42) ** 2 + ((lon - 101.4) / 0.55) ** 2)) * 700;
    const pangSida =
      Math.exp(-(((lat - 14.12) / 0.28) ** 2 + ((lon - 102.3) / 0.55) ** 2)) * 460;
    const phetchabun =
      Math.exp(-(((lon - 101.05) / 0.35) ** 2)) *
      Math.max(0, 1 - Math.abs(lat - 16.2) / 1.8) *
      540;
    base += khaoYai + pangSida + phetchabun;
  }

  // Eastern Thailand (Sa Kaeo / Chanthaburi / Trat: Aranyaprathet basin ~45m + Khao Ang Rue Nai + Khao Soi Dao / Bantad range)
  if (lat >= 12.0 && lat <= 14.3 && lon >= 101.5 && lon <= 103.0) {
    base += 32; // Eastern undulating plain (~45–60m around Sa Kaeo / Aranyaprathet)
    const khaoAngRueNai =
      Math.exp(-(((lat - 13.42) / 0.25) ** 2 + ((lon - 101.85) / 0.28) ** 2)) * 380;
    const khaoChakan =
      Math.exp(-(((lat - 13.66) / 0.12) ** 2 + ((lon - 102.08) / 0.15) ** 2)) * 220;
    const khaoSoiDao =
      Math.exp(-(((lat - 13.1) / 0.26) ** 2 + ((lon - 102.22) / 0.28) ** 2)) * 920;
    const borderHills =
      Math.exp(-(((lat - 13.45) / 0.22) ** 2 + ((lon - 102.72) / 0.18) ** 2)) * 260;
    base += khaoAngRueNai + khaoChakan + khaoSoiDao + borderHills;
  }

  // Khorat Plateau (Isan)
  if (lat >= 14.3 && lat <= 18.2 && lon >= 101.6) {
    base += 165;
    const phuPhan =
      Math.exp(-(((lat - 16.95) / 0.45) ** 2 + ((lon - 103.85) / 0.55) ** 2)) * 280;
    base += phuPhan;
  }

  // Southern peninsula mountain spine
  if (lat < 11.5) {
    const spineLon = 99.6 + Math.max(0, (9.0 - lat) * 0.42);
    const southRidge = Math.exp(-(((lon - spineLon) / 0.28) ** 2)) * 520;
    const deepSouth =
      Math.exp(-(((lat - 6.2) / 0.55) ** 2 + ((lon - 101.3) / 0.55) ** 2)) * 450;
    base += southRidge + deepSouth;
  }

  // Central Chao Phraya valley depression
  const centralFlat = Math.exp(
    -(((lat - 14.2) / 1.1) ** 2 + ((lon - 100.45) / 0.65) ** 2)
  );
  base = base * (1 - 0.85 * centralFlat) + 8 * centralFlat;

  const ripple =
    Math.sin(lat * 21.7 + lon * 17.3) * 28 +
    Math.cos(lat * 47.1 - lon * 39.2) * 16 +
    Math.sin(lat * 89.3 + lon * 73.1) * 9;

  const roughScale = base > 110 ? 1.0 : 0.28;
  return Math.max(2, Math.round(base + ripple * roughScale));
}

export function buildSimulatedProfile(pathPoints) {
  return pathPoints.map((pt) => ({
    ...pt,
    elevationM: estimateSimulatedThailandElevation(pt.lat, pt.lon),
  }));
}

/**
 * Primary (CORS-native, fast, high-reliability): Open-Meteo Copernicus DEM 90m/30m API
 * Supports up to 100 coordinates per GET request with Access-Control-Allow-Origin: *
 */
async function fetchFromOpenMeteo(pathPoints) {
  const lats = pathPoints.map((p) => p.lat.toFixed(5)).join(',');
  const lons = pathPoints.map((p) => p.lon.toFixed(5)).join(',');
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;

  const res = await fetchWithTimeout(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!Array.isArray(data?.elevation) || data.elevation.length !== pathPoints.length) {
    throw new Error('Open-Meteo returned incomplete elevation array');
  }

  return pathPoints.map((pt, idx) => ({
    ...pt,
    elevationM: Math.round(Number(data.elevation[idx] ?? 0)),
  }));
}

async function fetchFromOpenElevation(pathPoints) {
  const payload = {
    locations: pathPoints.map((p) => ({
      latitude: p.lat,
      longitude: p.lon,
    })),
  };

  const res = await fetchWithTimeout('https://api.open-elevation.com/api/v1/lookup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Open-Elevation HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!data?.results || data.results.length !== pathPoints.length) {
    throw new Error('Open-Elevation returned incomplete results');
  }

  return pathPoints.map((pt, idx) => ({
    ...pt,
    elevationM: Math.round(Number(data.results[idx].elevation ?? 0)),
  }));
}

async function fetchFromOpenTopoData(pathPoints) {
  const locationsStr = pathPoints.map((p) => `${p.lat},${p.lon}`).join('|');
  const url = `https://api.opentopodata.org/v1/srtm30m?locations=${encodeURIComponent(locationsStr)}`;

  const res = await fetchWithTimeout(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`OpenTopoData HTTP ${res.status}`);
  }

  const data = await res.json();
  if (data?.status !== 'OK' || !Array.isArray(data.results) || data.results.length !== pathPoints.length) {
    throw new Error('OpenTopoData returned invalid payload');
  }

  return pathPoints.map((pt, idx) => ({
    ...pt,
    elevationM: Math.round(Number(data.results[idx].elevation ?? 0)),
  }));
}

/**
 * Fetch 50-point real elevation profile between Tx and Rx with 4-tier cascade:
 * 1) Open-Meteo Copernicus DEM (CORS-native, fastest & most reliable on GitHub Pages)
 * 2) Open-Elevation API
 * 3) OpenTopoData SRTM30m
 * 4) Offline Thailand Terrain Simulation
 */
export async function fetchElevationProfile(tx, rx, options = {}) {
  const { numPoints = 50, forceSimulated = false } = options;
  const { totalDistanceKm, points } = interpolatePath(tx, rx, numPoints);

  if (forceSimulated) {
    return {
      totalDistanceKm,
      points: buildSimulatedProfile(points),
      source: 'simulated',
      sourceLabel: 'โหมดจำลองภูมิประเทศ (ออฟไลน์)',
      warning: 'กำลังแสดงความสูงภูมิประเทศจากการจำลอง (เลือกใช้งานแบบออฟไลน์)',
      fetchedAt: new Date().toISOString(),
    };
  }

  // Tier 1: Open-Meteo Copernicus DEM (CORS-enabled)
  try {
    const elevated = await fetchFromOpenMeteo(points);
    return {
      totalDistanceKm,
      points: elevated,
      source: 'open-meteo',
      sourceLabel: 'Copernicus DEM (ข้อมูลความสูงจริง)',
      warning: null,
      fetchedAt: new Date().toISOString(),
    };
  } catch (err0) {
    // Tier 2: Open-Elevation API
    try {
      const elevated = await fetchFromOpenElevation(points);
      return {
        totalDistanceKm,
        points: elevated,
        source: 'open-elevation',
        sourceLabel: 'Open-Elevation API (ข้อมูลจริง)',
        warning: null,
        fetchedAt: new Date().toISOString(),
      };
    } catch (err1) {
      // Tier 3: OpenTopoData SRTM30m
      try {
        const elevated = await fetchFromOpenTopoData(points);
        return {
          totalDistanceKm,
          points: elevated,
          source: 'opentopodata',
          sourceLabel: 'OpenTopoData SRTM30m (ข้อมูลจริง)',
          warning: null,
          fetchedAt: new Date().toISOString(),
        };
      } catch (err2) {
        // Tier 4: Offline simulation
        return {
          totalDistanceKm,
          points: buildSimulatedProfile(points),
          source: 'simulated',
          sourceLabel: 'โหมดจำลองภูมิประเทศ (ออฟไลน์)',
          warning: `ไม่สามารถเชื่อมต่อ API ความสูงจริงได้ (${err0.message} / ${err1.message} / ${err2.message}) — สลับใช้โหมดจำลองอัตโนมัติ`,
          fetchedAt: new Date().toISOString(),
        };
      }
    }
  }
}
