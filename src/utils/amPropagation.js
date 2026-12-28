import { EARTH_RADIUS_KM } from './geo.js';
import { wattsToDbm } from './fmPropagation.js';

const toDeg = (rad) => (rad * 180) / Math.PI;
const toRad = (deg) => (deg * Math.PI) / 180;

export const TIME_SLOTS = [
  {
    id: 'day',
    label: 'กลางวัน',
    sublabel: '09:00 – 16:00 น.',
    repHour: 13,
    description: 'ชั้นไอโอโนสเฟียร์ F2 เข้มข้นสูง ชั้น D ดูดกลืนความถี่ต่ำมาก เหมาะกับ 6–10 MHz (NVIS) หรือ 12–21 MHz (Skywave)',
  },
  {
    id: 'dawn_dusk',
    label: 'เช้า / เย็น (รอยต่อ)',
    sublabel: '05:00–08:00, 17:00–19:00 น.',
    repHour: 18,
    description: 'ช่วงเปลี่ยนผ่านไอโอโนสเฟียร์ (Greyline) ความถี่ใช้งานลดลงปานกลาง เหมาะกับ 4.5–7.5 MHz',
  },
  {
    id: 'night',
    label: 'กลางคืน',
    sublabel: '20:00 – 04:00 น.',
    repHour: 23,
    description: 'ชั้น D หายไป ชั้น F2 ยกตัวสูงและเบาบางลง ต้องลดความถี่ลงช่วง 2.5–5.0 MHz เพื่อไม่ให้ทะลุชั้นบรรยากาศ',
  },
];

export const SOLAR_LEVELS = [
  { id: 'low', label: 'ต่ำ (SSN ~30)', factor: 0.84 },
  { id: 'medium', label: 'ปานกลาง (SSN ~90)', factor: 1.0 },
  { id: 'high', label: 'สูง (SSN ~150)', factor: 1.2 },
];

/**
 * Low-latitude Thailand (6°N–20°N) empirical ionospheric parameters at a given local hour (ICT, UTC+7)
 * Captures the Northern Equatorial Ionization Anomaly (EIA) crest around 14°N–18°N.
 */
function getIonosphereAtHour(hourIct, midLat, solarFactor = 1.0) {
  const clampedLat = Math.max(6, Math.min(20, midLat || 14));
  // Equatorial anomaly enhancement peaks near 15°N in Thailand
  const latFactor = 1 + 0.08 * Math.exp(-(((clampedLat - 15.5) / 5.5) ** 2));

  // Diurnal curve for foF2 (MHz) at Thai latitudes (6°N–20°N)
  // Minimum around 04:30 ICT (~3.3 MHz), peak around 14:00 ICT (~9.4 MHz),
  // plus mild post-sunset equatorial resurgence around 19:30 ICT.
  const h = ((hourIct % 24) + 24) % 24;
  const primaryWave = Math.cos(toRad(((h - 14.2) / 24) * 360));
  const postSunsetBump = 0.65 * Math.exp(-(((h - 19.5) / 2.2) ** 2));
  const preDawnDip = -0.55 * Math.exp(-(((h - 4.5) / 2.0) ** 2));

  const foF2Base = 6.3 + 2.95 * primaryWave + postSunsetBump + preDawnDip;
  const foF2 = Math.max(2.6, Math.min(13.5, foF2Base * latFactor * solarFactor));

  // Virtual height of F2 reflection layer (km)
  // Lower during daytime (~280 km), rises after sunset (~345 km) due to equatorial ExB drift
  const hvKm = Math.round(
    310 - 30 * primaryWave + 18 * Math.exp(-(((h - 20.5) / 3.0) ** 2))
  );

  // D-layer solar absorption factor (0 at night, peaks at solar noon ~12:30 ICT)
  const solarElev = Math.max(0, Math.cos(toRad(((h - 12.3) / 12) * 180)));
  const dLayerFactor = Math.pow(solarElev, 1.15);

  return { foF2, hvKm, dLayerFactor, clampedLat };
}

/**
 * Spherical-earth ionospheric ray geometry for 1-hop (or multi-hop) reflection at virtual height hvKm
 */
function computeHopGeometry(distanceKm, hvKm) {
  const hops = distanceKm > 3200 ? Math.ceil(distanceKm / 2800) : 1;
  const hopDistKm = Math.max(0.1, distanceKm / hops);

  // Half central angle in radians
  const beta = hopDistKm / (2 * EARTH_RADIUS_KM);
  const ratio = EARTH_RADIUS_KM / (EARTH_RADIUS_KM + hvKm);

  let takeoffAngleDeg = 90;
  let incidenceAngleDeg = 0;

  if (beta > 1e-6) {
    const tanTheta = (Math.cos(beta) - ratio) / Math.sin(beta);
    takeoffAngleDeg = Math.max(2, toDeg(Math.atan(tanTheta)));
    const sinPhi = Math.min(0.999, ratio * Math.cos(toRad(takeoffAngleDeg)));
    incidenceAngleDeg = toDeg(Math.asin(sinPhi));
  }

  // Secant factor M(D) with curved ionosphere correction
  const secPhi = 1 / Math.max(0.22, Math.cos(toRad(incidenceAngleDeg)));
  const curveCorr = 1 + 0.045 * Math.min(1, hopDistKm / 1500);
  const mFactor = Math.min(3.5, secPhi * curveCorr);

  return {
    hops,
    hopDistKm,
    takeoffAngleDeg,
    incidenceAngleDeg,
    mFactor,
  };
}

/**
 * Compute Skip Distance (km) for a given frequency, foF2, and reflection height hvKm.
 * Returns 0 if f <= foF2 (no skip zone; vertical NVIS reflection occurs).
 * Returns Infinity if f exceeds max horizon MUF (penetrates ionosphere at all angles).
 */
export function computeSkipDistanceKm(freqMHz, foF2, hvKm) {
  if (freqMHz <= foF2) return 0;

  const cosPhiMin = foF2 / freqMHz;
  const phiMin = Math.acos(Math.min(1, Math.max(0, cosPhiMin)));
  const sinPhiMin = Math.sin(phiMin);

  const cosThetaMax = ((EARTH_RADIUS_KM + hvKm) / EARTH_RADIUS_KM) * sinPhiMin;
  if (cosThetaMax >= 0.9994) {
    // Penetrates ionosphere even near horizon
    return Infinity;
  }

  const thetaMax = Math.acos(cosThetaMax);
  const betaSkip = Math.PI / 2 - thetaMax - phiMin;
  if (betaSkip <= 0) return 0;

  return 2 * EARTH_RADIUS_KM * betaSkip;
}

/**
 * Estimate Ground Wave range (km) over typical Thai tropical soil (sigma ~ 0.005 S/m)
 */
export function estimateGroundWaveKm(freqMHz, txPowerW) {
  const f = Math.max(2, Math.min(30, freqMHz));
  const pFactor = Math.pow(Math.max(1, txPowerW) / 20, 0.18);
  // Lower HF frequencies propagate significantly farther along the ground
  const gw = (125 / Math.pow(f, 0.78)) * pFactor;
  return Math.max(8, Math.min(75, gw));
}

/**
 * Compute MUF, FOT, LUF for a specific hour, distance, latitude, and radio power
 */
function computeFrequenciesAtHour(hourIct, distanceKm, midLat, solarFactor, txPowerW) {
  const { foF2, hvKm, dLayerFactor } = getIonosphereAtHour(hourIct, midLat, solarFactor);
  const geom = computeHopGeometry(distanceKm, hvKm);

  const mufMHz = Math.min(30, foF2 * geom.mFactor);
  const fotMHz = Math.min(29.5, Math.max(2.0, mufMHz * 0.85));

  // LUF increases with D-layer absorption (daytime) and distance, decreases with Tx power
  const powerRelief = Math.min(0.8, 0.28 * Math.log10(Math.max(5, txPowerW) / 10));
  const distTerm = 0.75 * Math.min(1.8, distanceKm / 650);
  const rawLuf = 1.9 + dLayerFactor * (2.6 + distTerm) - powerRelief;
  const lufMHz = Math.max(2.0, Math.min(fotMHz * 0.78, rawLuf));

  return {
    hour: hourIct,
    timeLabel: `${String(hourIct).padStart(2, '0')}:00`,
    foF2: Number(foF2.toFixed(2)),
    hvKm,
    mufMHz: Number(mufMHz.toFixed(2)),
    fotMHz: Number(fotMHz.toFixed(2)),
    lufMHz: Number(lufMHz.toFixed(2)),
    ...geom,
  };
}

/**
 * Complete AM (HF 2–30 MHz / NVIS / Skywave) propagation analysis for Thailand (6°N–20°N)
 */
export function analyzeAmLink({
  distanceKm,
  txLat,
  rxLat,
  freqMHz,
  timeSlot = 'day',
  solarActivity = 'medium',
  liveSpaceWeather = null,
  useLiveSpaceWeather = false,
  txPowerW = 20,
  txAntenna,
  rxAntenna,
  txCableLossDb = 1.0,
  rxCableLossDb = 1.0,
}) {
  const dKm = Math.max(0.5, distanceKm);
  const midLat = (txLat + rxLat) / 2;
  const slotObj = TIME_SLOTS.find((t) => t.id === timeSlot) || TIME_SLOTS[0];
  const solarObj = SOLAR_LEVELS.find((s) => s.id === solarActivity) || SOLAR_LEVELS[1];

  const isUsingNoaa = Boolean(useLiveSpaceWeather && liveSpaceWeather?.isLive && liveSpaceWeather.solarFactor);
  const effectiveSolarFactor = isUsingNoaa ? liveSpaceWeather.solarFactor : solarObj.factor;
  const kpVal = isUsingNoaa ? (liveSpaceWeather.kp ?? 2) : 2;
  const geomagPenaltyDb = kpVal >= 6 ? 12 : kpVal >= 5 ? 6 : 0;

  const current = computeFrequenciesAtHour(
    slotObj.repHour,
    dKm,
    midLat,
    effectiveSolarFactor,
    txPowerW
  );

  // Build 24-hour propagation curve for Recharts
  const hourlyProfile = Array.from({ length: 24 }, (_, hr) =>
    computeFrequenciesAtHour(hr, dKm, midLat, effectiveSolarFactor, txPowerW)
  );

  // Ground Wave & Skip Distance for selected frequency
  const groundWaveKm = estimateGroundWaveKm(freqMHz, txPowerW);
  const skipDistanceKm = computeSkipDistanceKm(freqMHz, current.foF2, current.hvKm);
  const isPenetratingAll = !Number.isFinite(skipDistanceKm);
  const hasSkipZone = freqMHz > current.foF2 && (isPenetratingAll || skipDistanceKm > groundWaveKm);
  const isRxInSkipZone =
    hasSkipZone && dKm > groundWaveKm && (isPenetratingAll || dKm < skipDistanceKm);

  // Determine Wave Mode
  let waveMode = 'NVIS';
  let waveModeThai = 'NVIS (คลื่นฟ้ามุมยิงสูง)';
  let waveModeDesc = '';

  if (dKm <= groundWaveKm) {
    waveMode = 'Ground Wave';
    waveModeThai = 'Ground Wave (คลื่นผิวดิน)';
    waveModeDesc = `ระยะทาง ${dKm.toFixed(1)} กม. อยู่ในรัศมีคลื่นผิวดิน (~${groundWaveKm.toFixed(0)} กม.) ติดต่อตรงได้ทันทีโดยไม่ต้องพึ่งชั้นไอโอโนสเฟียร์`;
  } else if (dKm <= 420 && current.takeoffAngleDeg >= 52) {
    waveMode = 'NVIS';
    waveModeThai = 'NVIS (คลื่นฟ้ามุมยิงสูง)';
    waveModeDesc = `มุมยิงสูง ${current.takeoffAngleDeg.toFixed(1)}° เหมาะสำหรับคลื่น NVIS สะท้อนชั้น F2 (${current.hvKm} กม.) ข้ามภูเขาได้โดยไม่มีจุดอับ (แนะนำความถี่ ≤ ${current.foF2.toFixed(1)} MHz)`;
  } else {
    waveMode = 'Skywave';
    waveModeThai =
      current.hops > 1
        ? `Skywave (${current.hops}-Hop คลื่นฟ้ามุมต่ำ)`
        : 'Skywave (คลื่นฟ้าสะท้อนชั้น F2)';
    waveModeDesc = `ระยะทางไกล ${dKm.toFixed(1)} กม. ใช้คลื่นฟ้ามุมยิง ${current.takeoffAngleDeg.toFixed(1)}° สะท้อนชั้น F2 ที่ความสูงเสมือน ${current.hvKm} กม.`;
  }

  // Approximate HF Skywave/Groundwave Path Loss & Rx Power estimate
  const slantPathKm =
    waveMode === 'Ground Wave'
      ? dKm
      : 2 * current.hops * Math.sqrt((current.hopDistKm / 2) ** 2 + current.hvKm ** 2);

  const fsplSlantDb = 32.44 + 20 * Math.log10(Math.max(1, slantPathKm)) + 20 * Math.log10(freqMHz);
  // Ionospheric absorption (stronger at low frequencies during daytime)
  const { dLayerFactor } = getIonosphereAtHour(slotObj.repHour, midLat, effectiveSolarFactor);
  const absorptionDb =
    waveMode === 'Ground Wave'
      ? 12 * Math.pow(dKm / Math.max(10, groundWaveKm), 1.4)
      : (dLayerFactor * 380) / Math.pow(freqMHz + 1.4, 1.85) + 4.5 * current.hops + geomagPenaltyDb;
  const skipPenaltyDb = isRxInSkipZone ? 45 : 0;
  const totalPathLossDb = fsplSlantDb + absorptionDb + skipPenaltyDb;

  // Antenna gain based on takeoff angle (NVIS Inverted-V shines at high angles!)
  const isHighAngle = current.takeoffAngleDeg >= 55 && waveMode !== 'Ground Wave';
  const txEffGain = isHighAngle
    ? (txAntenna?.highAngleGainDbi ?? txAntenna?.gainDbi ?? 0)
    : (txAntenna?.lowAngleGainDbi ?? txAntenna?.gainDbi ?? 0);
  const rxEffGain = isHighAngle
    ? (rxAntenna?.highAngleGainDbi ?? rxAntenna?.gainDbi ?? 0)
    : (rxAntenna?.lowAngleGainDbi ?? rxAntenna?.gainDbi ?? 0);

  const txPowerDbm = wattsToDbm(txPowerW);
  const rxPowerDbm =
    txPowerDbm + txEffGain - txCableLossDb - totalPathLossDb + rxEffGain - rxCableLossDb;

  // Evaluate link status in AM HF mode
  let status = 'ติดต่อได้ชัดเจน';
  let statusCode = 'clear';
  let statusReason = '';
  let recommendation = '';

  const isLowAngleAntForNvis =
    waveMode === 'NVIS' &&
    (txAntenna?.id === 'whip' || txAntenna?.id === 'collinear' || txAntenna?.id === 'yagi');

  if (isRxInSkipZone) {
    status = 'อยู่ใน Skip Zone';
    statusCode = 'blocked';
    const skipStr = isPenetratingAll
      ? 'ทะลุชั้นไอโอโนสเฟียร์ทั้งหมด'
      : `~${Math.round(skipDistanceKm)} กม.`;
    statusReason = `ความถี่ ${freqMHz.toFixed(2)} MHz สูงกว่าความถี่วิกฤต foF2 (${current.foF2.toFixed(2)} MHz) ทำให้เกิด Skip Zone ตั้งแต่ ${Math.round(groundWaveKm)} กม. ถึง ${skipStr} (สถานี Rx อยู่ที่ ${dKm.toFixed(1)} กม.)`;
    recommendation = `ลดความถี่ลงมาใกล้ค่า FOT ที่แนะนำ (${current.fotMHz.toFixed(2)} MHz หรือช่วง ${current.lufMHz.toFixed(1)}–${current.foF2.toFixed(1)} MHz) และใช้สายอากาศ NVIS Inverted-V`;
  } else if (freqMHz > current.mufMHz) {
    status = 'ทะลุชั้นบรรยากาศ';
    statusCode = 'blocked';
    statusReason = `ความถี่ ${freqMHz.toFixed(2)} MHz สูงกว่า MUF (${current.mufMHz.toFixed(2)} MHz) คลื่นจะทะลุชั้น F2 ออกสู่อวกาศ`;
    recommendation = `ปรับลดความถี่ลงมาที่ FOT ≈ ${current.fotMHz.toFixed(2)} MHz เพื่อให้สะท้อนกลับมายังสถานี Rx ได้อย่างเสถียร`;
  } else if (freqMHz < current.lufMHz && waveMode !== 'Ground Wave') {
    status = 'สัญญาณอ่อน';
    statusCode = 'weak';
    statusReason = `ความถี่ ${freqMHz.toFixed(2)} MHz ต่ำกว่า LUF (${current.lufMHz.toFixed(2)} MHz) ถูกชั้นบรรยากาศ D ดูดกลืนสัญญาณมาก (${absorptionDb.toFixed(1)} dB)`;
    recommendation = `ปรับเพิ่มความถี่ขึ้นสู่ช่วง FOT (${current.fotMHz.toFixed(2)} MHz) หรือเพิ่มกำลังส่งสถานี`;
  } else if (isLowAngleAntForNvis) {
    status = 'สัญญาณอ่อน';
    statusCode = 'weak';
    statusReason = `ความถี่เหมาะสม (${current.lufMHz.toFixed(1)}–${current.mufMHz.toFixed(1)} MHz) แต่สายอากาศแนวตั้ง (${txAntenna?.shortName}) มีจุดบอดเหนือศีรษะที่มุมยิงสูง ${current.takeoffAngleDeg.toFixed(0)}°`;
    recommendation =
      'แนะนำเปลี่ยนเป็นสายอากาศ NVIS Inverted-V (4 dBi ที่มุมสูง) หรือ Dipole แนวนอน เพื่อเพิ่มความแรงคลื่นสะท้อนแนวดิ่ง';
  } else {
    status = 'ติดต่อได้ชัดเจน';
    statusCode = 'clear';
    statusReason =
      waveMode === 'Ground Wave'
        ? `ติดต่อผ่านคลื่นผิวดินโดยตรงได้ชัดเจน (ระยะ ${dKm.toFixed(1)} กม. ≤ รัศมี Ground Wave ${groundWaveKm.toFixed(0)} กม.)`
        : `ความถี่ ${freqMHz.toFixed(2)} MHz อยู่ในหน้าต่างความถี่ใช้งาน (LUF ${current.lufMHz.toFixed(1)} – MUF ${current.mufMHz.toFixed(1)} MHz) โหมด ${waveMode}`;
    recommendation =
      waveMode === 'NVIS'
        ? `เหมาะสำหรับ NVIS — ความถี่เหมาะสมที่สุด (FOT) คือ ${current.fotMHz.toFixed(2)} MHz ที่มุมยิง ${current.takeoffAngleDeg.toFixed(1)}°`
        : `ความถี่เหมาะสมที่สุด (FOT) สำหรับช่วงเวลานี้คือ ${current.fotMHz.toFixed(2)} MHz`;
  }

  return {
    ...current,
    midLat: Number(midLat.toFixed(3)),
    isInThailandLat: midLat >= 6 && midLat <= 20,
    timeSlot: slotObj,
    solarActivity: isUsingNoaa
      ? { id: 'noaa', label: `NOAA Live (SFI ${liveSpaceWeather.sfi}, Kp ${kpVal})`, factor: effectiveSolarFactor }
      : solarObj,
    isUsingNoaa,
    kpVal,
    geomagPenaltyDb,
    waveMode,
    waveModeThai,
    waveModeDesc,
    groundWaveKm: Number(groundWaveKm.toFixed(1)),
    skipDistanceKm: isPenetratingAll ? null : Number(skipDistanceKm.toFixed(1)),
    isPenetratingAll,
    hasSkipZone,
    isRxInSkipZone,
    slantPathKm: Number(slantPathKm.toFixed(1)),
    absorptionDb: Number(absorptionDb.toFixed(1)),
    totalPathLossDb: Number(totalPathLossDb.toFixed(1)),
    txEffGain,
    rxEffGain,
    rxPowerDbm: Number(rxPowerDbm.toFixed(1)),
    status,
    statusCode,
    statusReason,
    recommendation,
    hourlyProfile,
  };
}
