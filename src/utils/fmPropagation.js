import { EARTH_RADIUS_KM } from './geo.js';

export const K_FACTOR = 4 / 3;
export const EFFECTIVE_EARTH_RADIUS_KM = EARTH_RADIUS_KM * K_FACTOR; // ~8494.68 km

/**
 * Convert transmit power in Watts to dBm
 */
export function wattsToDbm(watts) {
  const safeW = Math.max(0.001, Number(watts) || 0.001);
  return 10 * Math.log10(safeW * 1000);
}

/**
 * Free Space Path Loss (dB)
 * FSPL = 32.44 + 20*log10(d_km) + 20*log10(f_MHz)
 */
export function calculateFsplDb(distanceKm, freqMHz) {
  const d = Math.max(0.01, distanceKm);
  const f = Math.max(1, freqMHz);
  return 32.44 + 20 * Math.log10(d) + 20 * Math.log10(f);
}

/**
 * ITU-R P.526 Single Knife-Edge Diffraction Loss (dB)
 * nu = sqrt(2) * (obstructionHeightM / r1)
 * positive obstructionHeightM means terrain rises ABOVE the LOS ray.
 */
export function calculateKnifeEdgeLossDb(nu) {
  if (!Number.isFinite(nu) || nu <= -0.78) return 0;
  const term = Math.sqrt((nu - 0.1) ** 2 + 1) + nu - 0.1;
  return Math.max(0, 6.9 + 20 * Math.log10(term));
}

/**
 * Analyze FM (VHF/UHF) propagation profile, Earth Curvature (K=4/3), LOS,
 * 1st Fresnel Zone (100% & 60% clearance), Radio Horizon, FSPL, Diffraction, and Link Budget.
 */
export function analyzeFmLink({
  elevationPoints,
  totalDistanceKm,
  freqMHz,
  txAntHeightM,
  rxAntHeightM,
  txPowerW,
  txGainDbi,
  rxGainDbi,
  txCableLossDb,
  rxCableLossDb,
  rxSensitivityDbm,
  clutterLossDb = 0,
}) {
  if (!elevationPoints || elevationPoints.length < 2) {
    return null;
  }

  const dTotal = Math.max(0.01, totalDistanceKm);
  const fGHz = Math.max(0.001, freqMHz / 1000);

  const txGroundM = elevationPoints[0].elevationM;
  const rxGroundM = elevationPoints[elevationPoints.length - 1].elevationM;

  const txTipM = txGroundM + txAntHeightM;
  const rxTipM = rxGroundM + rxAntHeightM;

  // Baseline elevation for drawing the standalone K=4/3 Earth Curvature curve cleanly on the chart
  const minElevM = Math.min(...elevationPoints.map((p) => p.elevationM));
  const curvatureAnchorM = Math.max(0, Math.floor(minElevM / 20) * 20);

  let worstFresnelPct = Infinity;
  let worstClearanceM = Infinity;
  let worstNu = -Infinity;
  let worstPoint = null;
  let maxTerrainM = -Infinity;

  const profile = elevationPoints.map((pt, idx) => {
    const d1 = pt.distanceKm;
    const d2 = Math.max(0, dTotal - d1);

    // Earth bulge (m) with K = 4/3
    const earthBulgeM = ((d1 * d2) / (2 * EFFECTIVE_EARTH_RADIUS_KM)) * 1000;

    // Effective terrain height including Earth curvature bulge
    const terrainEffectiveM = pt.elevationM + earthBulgeM;

    // Linear Line-of-Sight ray between Tx antenna tip and Rx antenna tip
    const fraction = dTotal > 0 ? d1 / dTotal : 0;
    const losM = txTipM + fraction * (rxTipM - txTipM);

    // 1st Fresnel zone radius (m): r1 = 17.32 * sqrt((d1 * d2) / (f_GHz * D))
    const r1M =
      d1 > 0 && d2 > 0 ? 17.32 * Math.sqrt((d1 * d2) / (fGHz * dTotal)) : 0;
    const r60M = 0.6 * r1M;

    const fresnel60LowerM = losM - r60M;
    const fresnel60UpperM = losM + r60M;
    const fresnel100LowerM = losM - r1M;

    // Clearance relative to LOS (positive = clear below LOS, negative = obstructed above LOS)
    const clearanceM = losM - terrainEffectiveM;
    const fresnelPct = r1M > 0.01 ? (clearanceM / r1M) * 100 : 100;

    if (pt.elevationM > maxTerrainM) {
      maxTerrainM = pt.elevationM;
    }

    // Evaluate interior points for obstruction
    if (idx > 0 && idx < elevationPoints.length - 1 && r1M > 0.01) {
      const obstructionM = terrainEffectiveM - losM; // >0 if blocking LOS
      const nu = Math.SQRT2 * (obstructionM / r1M);

      if (fresnelPct < worstFresnelPct) {
        worstFresnelPct = fresnelPct;
        worstClearanceM = clearanceM;
        worstNu = nu;
        worstPoint = {
          index: idx,
          distanceKm: Number(d1.toFixed(2)),
          elevationM: pt.elevationM,
          earthBulgeM: Number(earthBulgeM.toFixed(1)),
          terrainEffectiveM: Number(terrainEffectiveM.toFixed(1)),
          losM: Number(losM.toFixed(1)),
          r1M: Number(r1M.toFixed(1)),
          r60M: Number(r60M.toFixed(1)),
          clearanceM: Number(clearanceM.toFixed(1)),
          fresnelPct: Number(fresnelPct.toFixed(1)),
          lat: pt.lat,
          lon: pt.lon,
        };
      }
    }

    return {
      index: idx,
      distanceKm: Number(d1.toFixed(2)),
      lat: pt.lat,
      lon: pt.lon,
      elevationM: Number(pt.elevationM.toFixed(1)),
      earthBulgeM: Number(earthBulgeM.toFixed(1)),
      earthCurveRefM: Number((curvatureAnchorM + earthBulgeM).toFixed(1)),
      terrainEffectiveM: Number(terrainEffectiveM.toFixed(1)),
      losM: Number(losM.toFixed(1)),
      fresnel60LowerM: Number(fresnel60LowerM.toFixed(1)),
      fresnel60UpperM: Number(fresnel60UpperM.toFixed(1)),
      fresnel100LowerM: Number(fresnel100LowerM.toFixed(1)),
      fresnel60Band: [Number(fresnel60LowerM.toFixed(1)), Number(fresnel60UpperM.toFixed(1))],
      r1M: Number(r1M.toFixed(1)),
      clearanceM: Number(clearanceM.toFixed(1)),
      fresnelPct: Number(fresnelPct.toFixed(1)),
    };
  });

  if (!Number.isFinite(worstFresnelPct)) {
    worstFresnelPct = 100;
    worstClearanceM = Math.min(txAntHeightM, rxAntHeightM);
    worstNu = -2;
  }

  // Radio Horizon (km) with K = 4/3: d = 4.124 * (sqrt(h_tx) + sqrt(h_rx))
  // Standard antenna-height horizon and terrain-assisted effective horizon
  const radioHorizonAntKm =
    4.124 * (Math.sqrt(Math.max(0.1, txAntHeightM)) + Math.sqrt(Math.max(0.1, rxAntHeightM)));

  const avgTerrainM =
    elevationPoints.reduce((acc, p) => acc + p.elevationM, 0) / elevationPoints.length;
  const effTxH = Math.max(txAntHeightM, txTipM - Math.min(avgTerrainM, txGroundM));
  const effRxH = Math.max(rxAntHeightM, rxTipM - Math.min(avgTerrainM, rxGroundM));
  const radioHorizonEffectiveKm =
    4.124 * (Math.sqrt(Math.max(0.1, effTxH)) + Math.sqrt(Math.max(0.1, effRxH)));

  // Path Loss & Link Budget
  const fsplDb = calculateFsplDb(dTotal, freqMHz);
  const diffractionLossDb = calculateKnifeEdgeLossDb(worstNu);
  const safeClutterLossDb = Math.max(0, Number(clutterLossDb) || 0);
  const totalPathLossDb = fsplDb + diffractionLossDb + safeClutterLossDb;

  const txPowerDbm = wattsToDbm(txPowerW);
  const eirpDbm = txPowerDbm + txGainDbi - txCableLossDb;
  const rxPowerDbm = eirpDbm - totalPathLossDb + rxGainDbi - rxCableLossDb;
  const fadeMarginDb = rxPowerDbm - rxSensitivityDbm;

  const maxBulgeM = ((dTotal / 2) * (dTotal / 2) / (2 * EFFECTIVE_EARTH_RADIUS_KM)) * 1000;
  const maxR1M = 17.32 * Math.sqrt((dTotal / 4) / fGHz);

  // Determine Link Status: "ติดต่อได้ชัดเจน" / "สัญญาณอ่อน" / "ติดภูเขา"
  let status = 'ติดต่อได้ชัดเจน';
  let statusCode = 'clear'; // 'clear' | 'weak' | 'blocked'
  let statusReason = '';
  let recommendation = '';

  const isLosBlocked = worstClearanceM < 0;
  const isFresnel60Clear = worstFresnelPct >= 60;
  let hasSignificantObstruction = false;

  if (isLosBlocked) {
    status = 'ติดภูเขา';
    statusCode = 'blocked';
    hasSignificantObstruction = true;
    const isMainlyCurvature =
      worstPoint &&
      worstPoint.losM >= worstPoint.elevationM &&
      worstPoint.losM < worstPoint.terrainEffectiveM;

    if (isMainlyCurvature) {
      statusReason = `ความโค้งของโลก (K=4/3, โค้งนูนสูงสุด ${maxBulgeM.toFixed(1)} ม.) บดบังแนวสายตาที่ระยะ ${worstPoint.distanceKm} กม.`;
      recommendation =
        'ระยะทางเกินขอบฟ้าวิทยุ แนะนำเพิ่มความสูงเสาอากาศ ตั้งสถานีทวนสัญญาณ (Repeater) หรือสลับไปใช้โหมด AM (HF/NVIS)';
    } else {
      statusReason = `ภูเขา/สันเนินสูง ${worstPoint?.elevationM ?? 0} ม. ที่ระยะ ${worstPoint?.distanceKm ?? 0} กม. บดบังเส้น LOS ลึก ${Math.abs(worstClearanceM).toFixed(1)} ม. (สูญเสียการเลี้ยวเบน ${diffractionLossDb.toFixed(1)} dB)`;
      recommendation =
        'แนะนำย้ายสถานีขึ้นยอดเนิน/เพิ่มความสูงเสา ตั้งสถานีรีเลย์บนยอดเขา หรือเปลี่ยนมาใช้วิทยุ AM ย่าน HF/NVIS เพื่อส่งคลื่นข้ามภูเขา';
    }
  } else if (fadeMarginDb < 0) {
    status = 'สัญญาณอ่อน';
    statusCode = 'weak';
    statusReason = `แนวสายตาปลอดโปร่งแต่กำลังสัญญาณรับ (${rxPowerDbm.toFixed(1)} dBm) ต่ำกว่าความไวเครื่องรับ (${rxSensitivityDbm} dBm)`;
    recommendation =
      'แนะนำเพิ่มกำลังส่งวิทยุ เปลี่ยนใช้สายอากาศอัตราขยายสูง (เช่น Yagi 9 dBi หรือ Collinear 6 dBi) หรือลดความถี่ลงย่าน VHF';
  } else if (fadeMarginDb < 12) {
    status = 'สัญญาณอ่อน';
    statusCode = 'weak';
    hasSignificantObstruction = !isFresnel60Clear;
    statusReason = `แนวสายตาปลอดโปร่งแต่มี Fade Margin ต่ำ (${fadeMarginDb.toFixed(1)} dB < 12 dB • Fresnel เคลียร์ ${worstFresnelPct.toFixed(0)}%)`;
    recommendation =
      'แนะนำเพิ่มกำลังส่ง ลดความสูญเสียสายนำสัญญาณ หรือเปลี่ยนเป็นสายอากาศเกนสูงเพื่อเผื่อสัญญาณจางหายจากฝน/ต้นไม้';
  } else if (!isFresnel60Clear && fadeMarginDb < 25) {
    status = 'สัญญาณอ่อน';
    statusCode = 'weak';
    hasSignificantObstruction = true;
    statusReason = `ภูมิประเทศรุกล้ำเขต 1st Fresnel Zone 60% ที่ระยะ ${worstPoint?.distanceKm ?? 0} กม. (เคลียร์ ${worstFresnelPct.toFixed(0)}%) และ Fade Margin ปานกลาง (+${fadeMarginDb.toFixed(1)} dB)`;
    recommendation =
      'สัญญาณอาจมีเสียงซ่า แนะนำยกความสูงเสาอากาศเพิ่มอีก 5–15 ม. หรือใช้สายอากาศเกนสูงเพื่อเพิ่มความเสถียร';
  } else {
    status = 'ติดต่อได้ชัดเจน';
    statusCode = 'clear';
    hasSignificantObstruction = false;
    if (!isFresnel60Clear) {
      statusReason = `แนวสายตา (LOS) ปลอดโปร่งและมี Fade Margin สูงมาก (+${fadeMarginDb.toFixed(1)} dB) แม้ความถี่ ${freqMHz.toFixed(1)} MHz จะมีลำคลื่น Fresnel กว้างแตะพื้นดิน (เคลียร์ ${worstFresnelPct.toFixed(0)}%) แต่สัญญาณแรงชัดเจนเต็มที่`;
    } else {
      statusReason = `แนวสายตา (LOS) และเขต 1st Fresnel Zone 60% ปลอดโปร่ง (${Math.min(999, worstFresnelPct).toFixed(0)}%) พร้อม Fade Margin +${fadeMarginDb.toFixed(1)} dB`;
    }
    recommendation =
      'เงื่อนไขการติดต่อสื่อสารอยู่ในเกณฑ์ดีเยี่ยม สามารถติดต่อสื่อสารด้วยเสียงได้คมชัดเต็มที่';
  }

  return {
    profile,
    txGroundM,
    rxGroundM,
    txTipM,
    rxTipM,
    txAntHeightM,
    rxAntHeightM,
    maxTerrainM,
    maxBulgeM,
    maxR1M,
    worstPoint,
    worstClearanceM,
    worstFresnelPct,
    isLosBlocked,
    isFresnel60Clear,
    hasSignificantObstruction,
    radioHorizonAntKm,
    radioHorizonEffectiveKm,
    fsplDb,
    diffractionLossDb,
    clutterLossDb: safeClutterLossDb,
    totalPathLossDb,
    txPowerDbm,
    eirpDbm,
    rxPowerDbm,
    fadeMarginDb,
    status,
    statusCode,
    statusReason,
    recommendation,
  };
}
