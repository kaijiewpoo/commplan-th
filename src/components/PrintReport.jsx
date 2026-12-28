/**
 * Dedicated Print-Friendly PDF Report (rendered cleanly on A4 via @media print)
 */
export default function PrintReport({
  mode,
  freqMHz,
  tx,
  rx,
  txMgrs,
  rxMgrs,
  txRadio,
  rxRadio,
  txAntenna,
  rxAntenna,
  distanceKm,
  bearing,
  fmResult,
  amResult,
  elevationMeta,
}) {
  const nowStr = new Date().toLocaleString('th-TH', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const activeResult = mode === 'FM' ? fmResult : amResult;

  return (
    <div className="print-only hidden bg-white p-2 text-slate-900">
      {/* Header */}
      <div className="mb-4 border-b-2 border-slate-900 pb-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">
              COMMPLAN TH — RADIO COMMUNICATION PLAN REPORT
            </div>
            <h1 className="mt-0.5 text-xl font-bold text-slate-950">
              เอกสารรายงานแผนการติดต่อสื่อสารวิทยุ ({mode === 'FM' ? 'FM VHF/UHF' : 'AM HF/NVIS/Skywave'})
            </h1>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>จัดทำเมื่อ: {nowStr}</div>
            <div>ระบบพิกัด: WGS84 / MGRS</div>
          </div>
        </div>
      </div>

      {/* Executive Summary Grid */}
      <div className="print-break-avoid mb-4 grid grid-cols-5 gap-2 rounded-lg border border-slate-300 bg-slate-50 p-3 text-center">
        <div>
          <div className="text-[10px] font-semibold text-slate-500">ระยะทาง (Distance)</div>
          <div className="font-mono-tech text-base font-bold">{distanceKm.toFixed(2)} กม.</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">มุมทิศทาง (Bearing)</div>
          <div className="font-mono-tech text-base font-bold">
            {bearing.azimuth.toFixed(1)}° ({bearing.cardinalEn})
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">ความถี่ใช้งาน</div>
          <div className="font-mono-tech text-base font-bold">{freqMHz.toFixed(3)} MHz</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">Total Path Loss</div>
          <div className="font-mono-tech text-base font-bold">
            {activeResult ? `${activeResult.totalPathLossDb.toFixed(1)} dB` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">สถานะการสื่อสาร</div>
          <div className="text-sm font-bold text-slate-950">{activeResult?.status || '—'}</div>
        </div>
      </div>

      {/* Station Comparison Table */}
      <div className="print-break-avoid mb-4">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">1. ข้อมูลสถานีวิทยุและพิกัดภูมิศาสตร์</h2>
        <table className="w-full border-collapse border border-slate-300 text-xs">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-300 px-2.5 py-1.5">รายการ</th>
              <th className="border border-slate-300 px-2.5 py-1.5">สถานีแม่ข่าย (Tx)</th>
              <th className="border border-slate-300 px-2.5 py-1.5">สถานีลูกข่าย (Rx)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1 font-medium">ชื่อสถานี</td>
              <td className="border border-slate-300 px-2.5 py-1">{tx.name}</td>
              <td className="border border-slate-300 px-2.5 py-1">{rx.name}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1 font-medium">พิกัด WGS84 (Lat, Lon)</td>
              <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                {tx.lat.toFixed(6)}, {tx.lon.toFixed(6)}
              </td>
              <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                {rx.lat.toFixed(6)}, {rx.lon.toFixed(6)}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1 font-medium">พิกัดกริดทหาร (MGRS)</td>
              <td className="font-mono-tech border border-slate-300 px-2.5 py-1 font-semibold">{txMgrs}</td>
              <td className="font-mono-tech border border-slate-300 px-2.5 py-1 font-semibold">{rxMgrs}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1 font-medium">เครื่องวิทยุ</td>
              <td className="border border-slate-300 px-2.5 py-1">
                {txRadio.name} ({tx.powerW} W)
              </td>
              <td className="border border-slate-300 px-2.5 py-1">
                {rxRadio.name} (Sensitivity {rx.rxSensitivityDbm} dBm)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1 font-medium">สายอากาศ</td>
              <td className="border border-slate-300 px-2.5 py-1">
                {txAntenna.name} ({txAntenna.gainDbi} dBi)
              </td>
              <td className="border border-slate-300 px-2.5 py-1">
                {rxAntenna.name} ({rxAntenna.gainDbi} dBi)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2.5 py-1 font-medium">ความสูงเสา (AGL) / Cable Loss</td>
              <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                {tx.antHeightM} ม. / {tx.cableLossDb} dB
              </td>
              <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                {rx.antHeightM} ม. / {rx.cableLossDb} dB
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Mode-specific Analysis */}
      <div className="print-break-avoid mb-4">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">
          2. ผลการคำนวณการแพร่กระจายคลื่น ({mode === 'FM' ? 'FM VHF/UHF Link Budget' : 'AM HF/NVIS Ionosphere'})
        </h2>

        {mode === 'FM' && fmResult && (
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <tbody>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">แหล่งข้อมูลความสูงภูมิประเทศ</td>
                <td className="border border-slate-300 px-2.5 py-1">{elevationMeta?.sourceLabel || '—'}</td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">ความสูงพื้นดิน Tx / Rx (MSL)</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {fmResult.txGroundM} ม. / {fmResult.rxGroundM} ม.
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">Radio Horizon (K=4/3)</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  เสา {fmResult.radioHorizonAntKm.toFixed(1)} กม. / รวมภูมิประเทศ {fmResult.radioHorizonEffectiveKm.toFixed(1)} กม.
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">1st Fresnel Clearance ต่ำสุด</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {fmResult.worstFresnelPct.toFixed(1)}% (เกณฑ์ ≥ 60%)
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">FSPL / Diffraction Loss</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {fmResult.fsplDb.toFixed(1)} dB / {fmResult.diffractionLossDb.toFixed(1)} dB
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">EIRP / Rx Power</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  +{fmResult.eirpDbm.toFixed(1)} dBm / {fmResult.rxPowerDbm.toFixed(1)} dBm
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">Fade Margin</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1 font-bold">
                  {fmResult.fadeMarginDb >= 0 ? '+' : ''}{fmResult.fadeMarginDb.toFixed(1)} dB
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">ความโค้งโลกสูงสุด (K=4/3)</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {fmResult.maxBulgeM.toFixed(1)} ม.
                </td>
              </tr>
            </tbody>
          </table>
        )}

        {mode === 'AM' && amResult && (
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <tbody>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">ช่วงเวลา / กิจกรรมดวงอาทิตย์</td>
                <td className="border border-slate-300 px-2.5 py-1">
                  {amResult.timeSlot.label} ({amResult.timeSlot.sublabel}) • {amResult.solarActivity.label}
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">โหมดคลื่นที่ประเมิน</td>
                <td className="border border-slate-300 px-2.5 py-1 font-semibold">{amResult.waveModeThai}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">ความถี่ LUF / FOT / MUF</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1 font-semibold">
                  {amResult.lufMHz.toFixed(2)} / {amResult.fotMHz.toFixed(2)} / {amResult.mufMHz.toFixed(2)} MHz
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">foF2 (วิกฤต NVIS)</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {amResult.foF2.toFixed(2)} MHz (ชั้น F2 ~{amResult.hvKm} กม.)
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">มุมยิง (Takeoff Angle)</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {amResult.takeoffAngleDeg.toFixed(1)}°
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">Ground Wave / Skip Distance</td>
                <td className="font-mono-tech border border-slate-300 px-2.5 py-1">
                  {amResult.groundWaveKm} กม. /{' '}
                  {amResult.isPenetratingAll
                    ? 'ทะลุชั้นบรรยากาศ'
                    : amResult.skipDistanceKm
                      ? `${amResult.skipDistanceKm} กม.`
                      : 'ไม่มี Skip Zone'}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* Assessment & Recommendation */}
      {activeResult && (
        <div className="print-break-avoid rounded-lg border border-slate-400 bg-slate-50 p-3 text-xs">
          <div className="mb-1 text-sm font-bold text-slate-950">
            3. สรุปสถานะและข้อเสนอแนะเชิงยุทธวิธี: {activeResult.status}
          </div>
          <p className="mb-1 text-slate-800">
            <strong>ผลการวิเคราะห์:</strong> {activeResult.statusReason}
          </p>
          <p className="text-slate-800">
            <strong>ข้อเสนอแนะ:</strong> {activeResult.recommendation}
          </p>
        </div>
      )}

      <div className="mt-6 flex justify-between border-t border-slate-300 pt-2 text-[10px] text-slate-500">
        <span>CommPlan TH — ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF)</span>
        <span>Back Azimuth (Rx → Tx): {bearing.backAzimuth.toFixed(1)}° ({bearing.backCardinalThai})</span>
      </div>
    </div>
  );
}
