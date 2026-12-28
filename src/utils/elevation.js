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
 * Captures macro topographic regions of Thailand:
 * - Northern mountain chains (Thanon Thong Chai, Daen Lao, Phi Pan Nam)
 * - Western Tenasserim range
 * - Phetchabun / Dong Phaya Yen escarpment & Khorat Plateau
 * - Central Chao Phraya alluvial plain
 * - Southern Sankalakhiri / Banthad mountain spine
 */
export function estimateSimulatedThailandElevation(lat, lon) {
  let base = 15;

  // Northern highlands (lat > 17.2)
  if (lat > 16.8) {
    const northFactor = Math.min(1, (lat - 16.8) / 2.6);
    base += 260 * northFactor;
    // Thanon Thong Chai & Daen Lao ridges (west of 99.3E)
    const ridge1 = Math.exp(-(((lon - 98.45) / 0.45) ** 2)) * 980 * northFactor;
    // Doi Suthep / Khun Tan ridge (~98.9E - 99.3E)
    const ridge2 = Math.exp(-(((lon - 98.92) / 0.22) ** 2)) * 720 * northFactor;
    // Phi Pan Nam / Nan mountains (~100.6E - 101.2E)
    const ridge3 = Math.exp(-(((lon - 100.85) / 0.4) ** 2)) * 680 * northFactor;
    base += ridge1 + ridge2 + ridge3;
  }

  // Western Tenasserim mountain belt (Kanchanaburi - Tak - Phetchaburi)
  if (lat >= 11.5 && lat <= 17.5 && lon < 99.6) {
    const westRidge = Math.exp(-(((lon - 98.75) / 0.42) ** 2)) * 650;
    base += westRidge;
  }

  // Phetchabun / Dong Phaya Yen / Khao Yai range separating Central & Isan
  if (lat >= 14.0 && lat <= 17.5) {
    const khaoYai =
      Math.exp(-(((lat - 14.45) / 0.4) ** 2 + ((lon - 101.35) / 0.45) ** 2)) * 680;
    const phetchabun =
      Math.exp(-(((lon - 101.05) / 0.35) ** 2)) *
      Math.max(0, 1 - Math.abs(lat - 16.2) / 1.8) *
      540;
    base += khaoYai + phetchabun;
  }

  // Khorat Plateau (Isan)
  if (lat >= 14.3 && lat <= 18.2 && lon >= 101.6) {
    base += 165;
    // Phu Phan hills
    const phuPhan =
      Math.exp(-(((lat - 16.95) / 0.45) ** 2 + ((lon - 103.85) / 0.55) ** 2)) * 280;
    base += phuPhan;
  }

  // Southern peninsula mountain spine (Phuket / Nakhon Si Thammarat / Sankalakhiri)
  if (lat < 11.5) {
    const spineLon = 99.6 + Math.max(0, (9.0 - lat) * 0.42);
    const southRidge = Math.exp(-(((lon - spineLon) / 0.28) ** 2)) * 520;
    // Budo-Su-ngai Padi / Yala border hills
    const deepSouth =
      Math.exp(-(((lat - 6.2) / 0.55) ** 2 + ((lon - 101.3) / 0.55) ** 2)) * 450;
    base += southRidge + deepSouth;
  }

  // Central Chao Phraya valley depression (keep flat around Bangkok-Ayutthaya)
  const centralFlat = Math.exp(
    -(((lat - 14.2) / 1.15) ** 2 + ((lon - 100.45) / 0.7) ** 2)
  );
  base = base * (1 - 0.85 * centralFlat) + 8 * centralFlat;

  // Deterministic multi-scale terrain undulation
  const ripple =
    Math.sin(lat * 21.7 + lon * 17.3) * 35 +
    Math.cos(lat * 47.1 - lon * 39.2) * 20 +
    Math.sin(lat * 89.3 + lon * 73.1) * 10;

  const roughScale = base > 120 ? 1.0 : 0.2;
  return Math.max(2, Math.round(base + ripple * roughScale));
}

export function buildSimulatedProfile(pathPoints) {
  return pathPoints.map((pt) => ({
    ...pt,
    elevationM: estimateSimulatedThailandElevation(pt.lat, pt.lon),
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
 * Fetch 50-point elevation profile between Tx and Rx with automatic cascade:
 * 1) Open-Elevation API
 * 2) OpenTopoData SRTM30m
 * 3) Offline Thailand Terrain Simulation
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

  // Primary: Open-Elevation API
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
    // Fallback 1: OpenTopoData SRTM30m
    try {
      const elevated = await fetchFromOpenTopoData(points);
      return {
        totalDistanceKm,
        points: elevated,
        source: 'opentopodata',
        sourceLabel: 'OpenTopoData SRTM30m (Fallback)',
        warning: `Open-Elevation ไม่ตอบสนอง (${err1.message}) — สลับใช้ข้อมูลจริงจาก OpenTopoData SRTM30m อัตโนมัติ`,
        fetchedAt: new Date().toISOString(),
      };
    } catch (err2) {
      // Fallback 2: Offline simulation
      return {
        totalDistanceKm,
        points: buildSimulatedProfile(points),
        source: 'simulated',
        sourceLabel: 'โหมดจำลองภูมิประเทศ (ออฟไลน์)',
        warning: `ไม่สามารถเชื่อมต่อ API ภูมิประเทศได้ (${err1.message} / ${err2.message}) — ระบบสลับสู่โหมดจำลองภูมิประเทศประเทศไทยอัตโนมัติ`,
        fetchedAt: new Date().toISOString(),
      };
    }
  }
}
