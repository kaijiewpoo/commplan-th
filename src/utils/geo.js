import { forward as mgrsForward, toPoint as mgrsToPoint } from 'mgrs';

export const EARTH_RADIUS_KM = 6371.0088;

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

/**
 * Format compact MGRS string into tactical spaced notation, e.g. "47PQR0542121893" -> "47P QR 05421 21893"
 */
export function formatMgrsSpaced(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  const match = clean.match(/^(\d{1,2}[C-X])([A-Z]{2})(\d+)$/);
  if (!match) return clean;
  const [, gzd, sq, digits] = match;
  const half = digits.length / 2;
  if (Number.isInteger(half) && half > 0) {
    return `${gzd} ${sq} ${digits.slice(0, half)} ${digits.slice(half)}`;
  }
  return `${gzd} ${sq} ${digits}`;
}

/**
 * Convert WGS84 Lat/Lon to MGRS string (5-digit = 1m precision by default)
 */
export function latLonToMgrs(lat, lon, accuracy = 5) {
  try {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
    if (lat < -80 || lat > 84 || lon < -180 || lon > 180) return 'นอกขอบเขต MGRS';
    const raw = mgrsForward([lon, lat], accuracy);
    return formatMgrsSpaced(raw);
  } catch {
    return 'พิกัดไม่ถูกต้อง';
  }
}

/**
 * Parse MGRS string (with or without spaces) to { lat, lon }
 */
export function mgrsToLatLon(mgrsString) {
  try {
    if (!mgrsString || typeof mgrsString !== 'string') return null;
    const clean = mgrsString.replace(/\s+/g, '').toUpperCase();
    if (clean.length < 5) return null;
    const [lon, lat] = mgrsToPoint(clean);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
    };
  } catch {
    return null;
  }
}

/**
 * Haversine great-circle distance in kilometers
 */
export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
  return EARTH_RADIUS_KM * c;
}

const CARDINAL_THAI = [
  { dir: 'N', thai: 'เหนือ' },
  { dir: 'NE', thai: 'ตะวันออกเฉียงเหนือ' },
  { dir: 'E', thai: 'ตะวันออก' },
  { dir: 'SE', thai: 'ตะวันออกเฉียงใต้' },
  { dir: 'S', thai: 'ใต้' },
  { dir: 'SW', thai: 'ตะวันตกเฉียงใต้' },
  { dir: 'W', thai: 'ตะวันตก' },
  { dir: 'NW', thai: 'ตะวันตกเฉียงเหนือ' },
];

export function getCardinalDirection(deg) {
  const norm = ((deg % 360) + 360) % 360;
  const idx = Math.round(norm / 45) % 8;
  return CARDINAL_THAI[idx];
}

/**
 * Initial bearing (azimuth) from point 1 to point 2 in degrees (0-360)
 */
export function calculateBearing(lat1, lon1, lat2, lon2) {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lon2 - lon1);

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  const azimuth = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const backAzimuth = (azimuth + 180) % 360;
  const cardinal = getCardinalDirection(azimuth);
  const backCardinal = getCardinalDirection(backAzimuth);

  return {
    azimuth,
    backAzimuth,
    cardinalEn: cardinal.dir,
    cardinalThai: cardinal.thai,
    backCardinalEn: backCardinal.dir,
    backCardinalThai: backCardinal.thai,
  };
}

/**
 * Great-circle interpolation of N points (default 50) between Tx and Rx
 */
export function interpolatePath(tx, rx, numPoints = 50) {
  const totalDistanceKm = haversineDistanceKm(tx.lat, tx.lon, rx.lat, rx.lon);
  const lat1 = toRad(tx.lat);
  const lon1 = toRad(tx.lon);
  const lat2 = toRad(rx.lat);
  const lon2 = toRad(rx.lon);

  const d = totalDistanceKm / EARTH_RADIUS_KM;
  const points = [];

  for (let i = 0; i < numPoints; i++) {
    const f = numPoints === 1 ? 0 : i / (numPoints - 1);
    let lat, lon;

    if (d < 1e-7) {
      lat = tx.lat;
      lon = tx.lon;
    } else {
      const sinD = Math.sin(d);
      const A = Math.sin((1 - f) * d) / sinD;
      const B = Math.sin(f * d) / sinD;

      const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
      const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
      const z = A * Math.sin(lat1) + B * Math.sin(lat2);

      lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
      lon = toDeg(Math.atan2(y, x));
    }

    points.push({
      index: i,
      fraction: f,
      distanceKm: totalDistanceKm * f,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
    });
  }

  return { totalDistanceKm, points };
}

/**
 * Check whether coordinate lies roughly inside Thailand geographic bounding box
 */
export function isInThailand(lat, lon) {
  return lat >= 5.4 && lat <= 20.6 && lon >= 97.2 && lon <= 105.8;
}
