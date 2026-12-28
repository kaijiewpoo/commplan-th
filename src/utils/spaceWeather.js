const NOAA_FLUX_URL = 'https://services.swpc.noaa.gov/products/summary/10cm-flux.json';
const NOAA_KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';

async function fetchJsonWithTimeout(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch live Solar Flux (F10.7 cm SFI) and Planetary K-Index (Kp) from NOAA SWPC.
 * Falls back gracefully when offline.
 */
export async function fetchNoaaSpaceWeather() {
  try {
    const [fluxRes, kpRes] = await Promise.allSettled([
      fetchJsonWithTimeout(NOAA_FLUX_URL),
      fetchJsonWithTimeout(NOAA_KP_URL),
    ]);

    let sfi = null;
    let fluxTime = null;
    if (fluxRes.status === 'fulfilled' && fluxRes.value?.Flux) {
      const parsed = Number(fluxRes.value.Flux);
      if (Number.isFinite(parsed) && parsed >= 50 && parsed <= 400) {
        sfi = parsed;
        fluxTime = fluxRes.value.TimeStamp || null;
      }
    }

    let kp = null;
    if (kpRes.status === 'fulfilled' && Array.isArray(kpRes.value) && kpRes.value.length > 1) {
      // Last row format: [time_tag, Kp, a_running, station_count]
      const latest = kpRes.value[kpRes.value.length - 1];
      const parsedKp = Number(latest?.[1]);
      if (Number.isFinite(parsedKp)) {
        kp = parsedKp;
      }
    }

    if (sfi === null && kp === null) {
      throw new Error('No valid NOAA space weather data');
    }

    // Estimate Sunspot Number & Solar Factor from F10.7 Solar Flux
    // Empirical relation: SFI ~70 -> low (0.84), ~125 -> medium (1.0), ~185+ -> high (1.20)
    const effectiveSfi = sfi ?? 125;
    const solarFactor = Math.max(0.78, Math.min(1.28, 0.62 + effectiveSfi * 0.0031));
    const estimatedSsn = Math.max(0, Math.round((effectiveSfi - 63.7) * 1.15));

    const kpVal = kp ?? 2;
    let geomagStatus = 'ปกติ (Quiet)';
    let geomagSeverity = 'normal';
    if (kpVal >= 6) {
      geomagStatus = 'พายุแม่เหล็กรุนแรง (G2+ Storm)';
      geomagSeverity = 'storm';
    } else if (kpVal >= 5) {
      geomagStatus = 'พายุแม่เหล็ก (G1 Storm)';
      geomagSeverity = 'storm';
    } else if (kpVal >= 4) {
      geomagStatus = 'แปรปรวนเล็กน้อย (Active)';
      geomagSeverity = 'active';
    }

    return {
      isLive: true,
      sfi: effectiveSfi,
      kp: kpVal,
      estimatedSsn,
      solarFactor,
      geomagStatus,
      geomagSeverity,
      updatedAt: fluxTime || new Date().toISOString(),
    };
  } catch {
    return {
      isLive: false,
      sfi: null,
      kp: null,
      estimatedSsn: null,
      solarFactor: null,
      geomagStatus: 'โหมดกำหนดค่าเอง (ออฟไลน์)',
      geomagSeverity: 'offline',
      updatedAt: null,
    };
  }
}
