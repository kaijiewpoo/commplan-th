/**
 * Export Multi-Station Communication Plan report as UTF-8 CSV (with BOM for Thai Excel compatibility)
 */
export function exportCommPlanCsv({
  mode,
  freqMHz,
  stations,
  stationMgrsMap,
  antennas,
  netLinks,
  activeLink,
  clutterProfile,
  ceoi = null,
  coverageData = null,
}) {
  const now = new Date();
  const timestamp = now.toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const roleLabel = {
    tx: 'แม่ข่าย (Tx)',
    relay: 'ทวนสัญญาณ (Relay)',
    rx: 'ลูกข่าย (Rx)',
  };

  const rows = [
    ['รายงานแผนการติดต่อสื่อสารวิทยุ (CommPlan TH)', '', '', '', '', '', '', ''],
    ['วัน-เวลาที่จัดทำรายงาน', timestamp, '', '', '', '', '', ''],
    ['โหมดการสื่อสาร', mode === 'FM' ? 'FM (VHF/UHF Line of Sight)' : 'AM (HF/NVIS/Skywave)', '', '', '', '', '', ''],
    ['ความถี่หลัก (MHz)', `${freqMHz.toFixed(3)}`, '', '', '', '', '', ''],
    ['จำนวนสถานีทั้งหมด', `${stations.length} สถานี`, '', '', '', '', '', ''],
    mode === 'FM' ? ['สภาพแวดล้อม (Clutter Loss)', clutterProfile?.label || '0 dB', '', '', '', '', '', ''] : [],
  ];

  if (ceoi && (ceoi.missionName || ceoi.unitName || ceoi.altFreqMHz || ceoi.emergencyFreqMHz || ceoi.toneCode || ceoi.authNote)) {
    rows.push(
      [],
      ['--- แผนความถี่และคำสั่งการสื่อสาร (CEOI / SOI) ---', '', '', '', '', '', '', ''],
      ['ชื่อภารกิจ / แผนปฏิบัติการ', ceoi.missionName || '-', 'หน่วยรับผิดชอบ', ceoi.unitName || '-'],
      ['ชื่อข่ายสื่อสาร (Net)', ceoi.netName || '-', 'โทน (CTCSS/DCS)', ceoi.toneCode || '-'],
      ['ความถี่สำรอง (MHz)', ceoi.altFreqMHz || '-', 'ความถี่ฉุกเฉิน (MHz)', ceoi.emergencyFreqMHz || '-'],
      ['ตารางรายงานตัว (Check-in)', ceoi.checkInSchedule || '-', 'หมายเหตุ / คำสั่ง', ceoi.authNote || '-']
    );
  }

  rows.push(
    [],
    ['--- 1. รายชื่อสถานีวิทยุทั้งหมด ---', '', '', '', '', '', '', ''],
    ['บทบาท', 'นามเรียกขาน (Callsign)', 'ชื่อสถานี', 'พิกัด WGS84 (Lat, Lon)', 'พิกัด MGRS', 'กำลังส่ง (Watt)', 'รูปแบบสายอากาศ', 'ความสูงเสา (ม.) / Cable (dB)']
  );

  for (const st of stations) {
    const a = antennas.find((item) => item.id === st.antennaId);
    rows.push([
      roleLabel[st.role] || st.role,
      ceoi?.callsigns?.[st.id] || '',
      st.name,
      `${st.lat.toFixed(6)}, ${st.lon.toFixed(6)}`,
      stationMgrsMap[st.id] || '',
      `${st.powerW} W`,
      `${a?.shortName || st.antennaId}`,
      `${st.antHeightM} ม. / ${st.cableLossDb} dB`,
    ]);
  }

  rows.push([]);
  rows.push(['--- 2. สรุปผลการวิเคราะห์โครงข่าย (Link Summary) ---', '', '', '', '', '', '']);
  rows.push([
    'เส้นทาง (Tx -> Rx)',
    'ระยะทาง (กม.)',
    'มุมทิศ (Azimuth)',
    'สถานะการติดต่อ',
    'Path Loss (dB)',
    'Rx Power (dBm)',
    'หมายเหตุ / คำแนะนำ',
  ]);

  for (const lnk of netLinks) {
    const res = mode === 'FM' ? (lnk.relaySummary || lnk.fmResult) : lnk.amResult;
    const dist = lnk.relaySummary && mode === 'FM' ? lnk.relaySummary.totalDistKm : lnk.distanceKm;
    const pathLoss =
      mode === 'FM' && lnk.relaySummary
        ? Math.max(lnk.relaySummary.leg1?.totalPathLossDb ?? 0, lnk.relaySummary.leg2?.totalPathLossDb ?? 0)
        : res?.totalPathLossDb;
    const rxPow =
      mode === 'FM' && lnk.relaySummary
        ? Math.min(lnk.relaySummary.leg1?.rxPowerDbm ?? -999, lnk.relaySummary.leg2?.rxPowerDbm ?? -999)
        : res?.rxPowerDbm;

    rows.push([
      `${lnk.tx.name} -> ${lnk.rx.name}${lnk.relaySummary && mode === 'FM' ? ' (ผ่าน Relay)' : ''}`,
      dist.toFixed(2),
      `${lnk.bearing.azimuth.toFixed(1)}° (${lnk.bearing.cardinalThai})`,
      res?.status || 'กำลังคำนวณ',
      Number.isFinite(pathLoss) ? pathLoss.toFixed(1) : '-',
      Number.isFinite(rxPow) ? rxPow.toFixed(1) : '-',
      res?.statusReason || '',
    ]);
  }

  if (activeLink) {
    rows.push([]);
    if (mode === 'AM' && activeLink.amResult) {
      const am = activeLink.amResult;
      rows.push(
        ['--- รายละเอียดไอโอโนสเฟียร์ AM (เส้นทางที่เลือก) ---', '', '', '', '', '', ''],
        ['ช่วงเวลา / ดวงอาทิตย์', `${am.timeSlot.label} • ${am.solarActivity.label}`],
        ['โหมดคลื่น', am.waveModeThai],
        ['LUF / FOT / MUF / foF2 (MHz)', `${am.lufMHz} / ${am.fotMHz} / ${am.mufMHz} / ${am.foF2}`],
        ['มุมยิง (Takeoff Angle)', `${am.takeoffAngleDeg.toFixed(1)}°`],
        ['Ground Wave / Skip Distance', `${am.groundWaveKm} กม. / ${am.isPenetratingAll ? 'ทะลุชั้นบรรยากาศ' : am.skipDistanceKm ? `${am.skipDistanceKm} กม.` : 'ไม่มี Skip Zone'}`]
      );
    } else if (mode === 'FM' && activeLink.fmResult && !activeLink.relaySummary) {
      const fm = activeLink.fmResult;
      rows.push(
        ['--- รายละเอียด FM (เส้นทางที่เลือก) ---', '', '', '', '', '', ''],
        ['Radio Horizon (เสา / รวมพื้นที่)', `${fm.radioHorizonAntKm.toFixed(1)} / ${fm.radioHorizonEffectiveKm.toFixed(1)} กม.`],
        ['FSPL / Diffraction / Clutter (dB)', `${fm.fsplDb.toFixed(1)} / ${fm.diffractionLossDb.toFixed(1)} / ${fm.clutterLossDb.toFixed(1)}`],
        ['1st Fresnel Clearance ต่ำสุด', `${fm.worstFresnelPct.toFixed(1)}%`],
        ['Fade Margin', `${fm.fadeMarginDb.toFixed(1)} dB`]
      );
    }
  }

  if (mode === 'FM' && coverageData) {
    rows.push(
      [],
      ['--- 3. สรุปพื้นที่คลุมสัญญาณรอบ Tx (RF Viewshed) ---', '', '', '', '', '', '', ''],
      ['รัศมีวิเคราะห์สูงสุด', `${coverageData.maxRadiusKm} กม.`, 'แหล่งข้อมูลความสูง', coverageData.sourceLabel || '-'],
      ['พื้นที่ครอบคลุมชัดเจน', `${coverageData.clearAreaKm2} ตร.กม.`, 'พื้นที่สัญญาณอ่อนรวม', `${coverageData.weakAreaKm2} ตร.กม.`],
      ['ระยะครอบคลุมเฉลี่ย / ไกลสุด', `${coverageData.avgClearKm} / ${coverageData.maxClearKm} กม.`, 'ทิศทางอับสัญญาณที่สุด', `${coverageData.shortestSector?.az ?? 0}° (${coverageData.shortestSector?.clearKm?.toFixed(1) ?? 0} กม.)`]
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
