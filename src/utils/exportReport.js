/**
 * Export Communication Plan report as UTF-8 CSV (with BOM for Thai Excel compatibility)
 */
export function exportCommPlanCsv({
  mode,
  freqMHz,
  tx,
  rx,
  relay,
  relayEnabled,
  txMgrs,
  rxMgrs,
  relayMgrs,
  txRadio,
  rxRadio,
  txAntenna,
  rxAntenna,
  distanceKm,
  bearing,
  fmResult,
  relaySummary,
  clutterProfile,
  amResult,
}) {
  const now = new Date();
  const timestamp = now.toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const rows = [
    ['รายงานแผนการติดต่อสื่อสารวิทยุ (CommPlan TH)', '', ''],
    ['วัน-เวลาที่จัดทำรายงาน', timestamp, ''],
    ['โหมดการสื่อสาร', mode === 'FM' ? 'FM (VHF/UHF Line of Sight)' : 'AM (HF/NVIS/Skywave)', ''],
    ['ความถี่ใช้งาน', `${freqMHz.toFixed(3)}`, 'MHz'],
    ['ระยะทางระหว่างสถานี', `${distanceKm.toFixed(2)}`, 'กม.'],
    ['มุมทิศทาง (Azimuth Tx -> Rx)', `${bearing.azimuth.toFixed(1)}° (${bearing.cardinalThai})`, 'องศา'],
    ['มุมทิศทางย้อนกลับ (Back Azimuth Rx -> Tx)', `${bearing.backAzimuth.toFixed(1)}° (${bearing.backCardinalThai})`, 'องศา'],
    [],
    ['--- ข้อมูลสถานีแม่ข่าย (Tx) ---', '', ''],
    ['ชื่อสถานี Tx', tx.name, ''],
    ['พิกัด WGS84 (Lat, Lon)', `${tx.lat.toFixed(6)}, ${tx.lon.toFixed(6)}`, ''],
    ['พิกัด MGRS', txMgrs, ''],
    ['วิทยุสื่อสาร Tx', `${txRadio.name} (${tx.powerW} W)`, ''],
    ['สายอากาศ Tx', `${txAntenna.name} (${txAntenna.gainDbi} dBi)`, ''],
    ['ความสูงสายอากาศ Tx', `${tx.antHeightM}`, 'เมตร (AGL)'],
    ['ความสูญเสียสายนำสัญญาณ Tx', `${tx.cableLossDb}`, 'dB'],
    [],
    ['--- ข้อมูลสถานีลูกข่าย (Rx) ---', '', ''],
    ['ชื่อสถานี Rx', rx.name, ''],
    ['พิกัด WGS84 (Lat, Lon)', `${rx.lat.toFixed(6)}, ${rx.lon.toFixed(6)}`, ''],
    ['พิกัด MGRS', rxMgrs, ''],
    ['วิทยุสื่อสาร Rx', `${rxRadio.name} (ความไว ${rx.rxSensitivityDbm} dBm)`, ''],
    ['สายอากาศ Rx', `${rxAntenna.name} (${rxAntenna.gainDbi} dBi)`, ''],
    ['ความสูงสายอากาศ Rx', `${rx.antHeightM}`, 'เมตร (AGL)'],
    ['ความสูญเสียสายนำสัญญาณ Rx', `${rx.cableLossDb}`, 'dB'],
    [],
  ];

  if (mode === 'FM' && relayEnabled && relay && relaySummary) {
    rows.push(
      ['--- สถานีทวนสัญญาณ (Relay / Repeater) ---', '', ''],
      ['ชื่อสถานี Relay', relay.name, ''],
      ['พิกัด Relay WGS84 / MGRS', `${relay.lat.toFixed(6)}, ${relay.lon.toFixed(6)} | ${relayMgrs}`, ''],
      ['ความสูงเสา Relay (AGL)', `${relay.antHeightM}`, 'เมตร'],
      ['สถานะรวมผ่าน Relay', relaySummary.status, ''],
      ['ช่วงที่ 1 (Tx -> Relay)', `${relaySummary.leg1DistKm.toFixed(2)} กม. • ${relaySummary.leg1?.status || '-'} • Rx ${relaySummary.leg1?.rxPowerDbm?.toFixed(1) ?? '-'} dBm`, ''],
      ['ช่วงที่ 2 (Relay -> Rx)', `${relaySummary.leg2DistKm.toFixed(2)} กม. • ${relaySummary.leg2?.status || '-'} • Rx ${relaySummary.leg2?.rxPowerDbm?.toFixed(1) ?? '-'} dBm`, ''],
      []
    );
  }

  if (mode === 'FM' && fmResult) {
    rows.push(
      ['--- ผลการวิเคราะห์โหมด FM (VHF/UHF) ---', '', ''],
      ['สภาพแวดล้อม (Clutter Loss)', clutterProfile ? `${clutterProfile.label}` : '0 dB', ''],
      ['สถานะการติดต่อสื่อสาร', fmResult.status, ''],
      ['รายละเอียดสถานะ', fmResult.statusReason, ''],
      ['คำแนะนำเชิงยุทธวิธี', fmResult.recommendation, ''],
      ['ความสูงภูมิประเทศ Tx / Rx', `${fmResult.txGroundM} / ${fmResult.rxGroundM}`, 'เมตร (MSL)'],
      ['Radio Horizon (เฉพาะเสาอากาศ K=4/3)', `${fmResult.radioHorizonAntKm.toFixed(2)}`, 'กม.'],
      ['Radio Horizon (รวมความสูงภูมิประเทศ)', `${fmResult.radioHorizonEffectiveKm.toFixed(2)}`, 'กม.'],
      ['Free Space Path Loss (FSPL)', `${fmResult.fsplDb.toFixed(2)}`, 'dB'],
      ['Knife-Edge Diffraction Loss', `${fmResult.diffractionLossDb.toFixed(2)}`, 'dB'],
      ['Total Path Loss', `${fmResult.totalPathLossDb.toFixed(2)}`, 'dB'],
      ['กำลังส่งออกอากาศ (EIRP)', `${fmResult.eirpDbm.toFixed(2)}`, 'dBm'],
      ['ระดับสัญญาณรับ (Rx Power)', `${fmResult.rxPowerDbm.toFixed(2)}`, 'dBm'],
      ['Fade Margin', `${fmResult.fadeMarginDb.toFixed(2)}`, 'dB'],
      ['1st Fresnel Zone Clearance ต่ำสุด', `${fmResult.worstFresnelPct.toFixed(1)}`, '%'],
      ['ความโค้งโลกสูงสุดกลางเส้นทาง (K=4/3)', `${fmResult.maxBulgeM.toFixed(1)}`, 'เมตร']
    );
  } else if (mode === 'AM' && amResult) {
    rows.push(
      ['--- ผลการวิเคราะห์โหมด AM (HF/NVIS/Skywave) ---', '', ''],
      ['สถานะการติดต่อสื่อสาร', amResult.status, ''],
      ['รายละเอียดสถานะ', amResult.statusReason, ''],
      ['คำแนะนำเชิงยุทธวิธี', amResult.recommendation, ''],
      ['ช่วงเวลาปฏิบัติการ', `${amResult.timeSlot.label} (${amResult.timeSlot.sublabel})`, ''],
      ['โหมดคลื่นที่ประเมิน', amResult.waveModeThai, ''],
      ['มุมยิง / มุมตกกระทบ (Takeoff Angle)', `${amResult.takeoffAngleDeg.toFixed(1)}`, 'องศา'],
      ['ความสูงชั้นไอโอโนสเฟียร์ F2 เสมือน', `${amResult.hvKm}`, 'กม.'],
      ['ความถี่วิกฤต (foF2)', `${amResult.foF2.toFixed(2)}`, 'MHz'],
      ['ความถี่ต่ำสุดที่ใช้งานได้ (LUF)', `${amResult.lufMHz.toFixed(2)}`, 'MHz'],
      ['ความถี่แนะนำเหมาะสมที่สุด (FOT)', `${amResult.fotMHz.toFixed(2)}`, 'MHz'],
      ['ความถี่สูงสุดที่ใช้งานได้ (MUF)', `${amResult.mufMHz.toFixed(2)}`, 'MHz'],
      ['รัศมีคลื่นผิวดิน (Ground Wave)', `${amResult.groundWaveKm}`, 'กม.'],
      [
        'ระยะ Skip Distance',
        amResult.isPenetratingAll
          ? 'ทะลุชั้นบรรยากาศ (เกิน MUF)'
          : amResult.skipDistanceKm
            ? `${amResult.skipDistanceKm} กม.`
            : 'ไม่มี Skip Zone (NVIS ครอบคลุม)',
        '',
      ],
      ['สถานี Rx อยู่ใน Skip Zone หรือไม่', amResult.isRxInSkipZone ? 'ใช่ (อับสัญญาณ!)' : 'ไม่ใช่', ''],
      ['Total Path Loss โดยประมาณ', `${amResult.totalPathLossDb.toFixed(1)}`, 'dB'],
      ['ระดับสัญญาณรับโดยประมาณ (Rx Power)', `${amResult.rxPowerDbm.toFixed(1)}`, 'dBm']
    );
  }

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateSlug = now.toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `CommPlan-TH_${mode}_${freqMHz.toFixed(1)}MHz_${dateSlug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
