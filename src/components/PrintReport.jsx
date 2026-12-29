import PrintMapView from './PrintMapView';

/**
 * Dedicated Print-Friendly PDF Report (A4) with Tactical Route Map + Vector SVG Charts
 */
function PrintFmSvgChart({ fmResult, title }) {
  const profile = fmResult?.profile || [];
  if (profile.length < 2) return null;

  const W = 680;
  const H = 175;
  const pad = { top: 18, right: 20, bottom: 26, left: 44 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxD = Math.max(0.01, profile[profile.length - 1].distanceKm);
  const allY = profile.flatMap((p) => [
    p.terrainEffectiveM,
    p.losM,
    p.fresnel60LowerM,
    p.fresnel60UpperM,
  ]);
  const minY = Math.min(...allY) - 10;
  const maxY = Math.max(...allY) + 15;
  const spanY = Math.max(10, maxY - minY);

  const sx = (d) => pad.left + (d / maxD) * plotW;
  const sy = (y) => pad.top + plotH - ((y - minY) / spanY) * plotH;

  const terrainLine = profile.map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.terrainEffectiveM).toFixed(1)}`).join(' ');
  const terrainArea = `${sx(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} ${terrainLine} ${sx(maxD).toFixed(1)},${(pad.top + plotH).toFixed(1)}`;
  const losLine = `${sx(0).toFixed(1)},${sy(profile[0].losM).toFixed(1)} ${sx(maxD).toFixed(1)},${sy(profile[profile.length - 1].losM).toFixed(1)}`;
  const f60Low = profile.map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.fresnel60LowerM).toFixed(1)}`).join(' ');

  return (
    <div className="print-break-avoid mb-3 rounded-lg border border-slate-300 bg-white p-2.5">
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-800">
        <span>{title}</span>
        <span className="font-mono text-[10px] font-normal text-slate-600">
          K=4/3 • เส้นทึบ: ภูมิประเทศ | เส้นประเขียว: LOS | เส้นประฟ้า: 60% Fresnel
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {/* Horizontal Grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const yVal = minY + t * spanY;
          const yPos = sy(yVal);
          return (
            <g key={t}>
              <line x1={pad.left} y1={yPos} x2={W - pad.right} y2={yPos} stroke="#e2e8f0" strokeWidth="1" />
              <text x={pad.left - 5} y={yPos + 3} textAnchor="end" fontSize="9" fill="#475569" fontFamily="JetBrains Mono, monospace">
                {Math.round(yVal)}m
              </text>
            </g>
          );
        })}

        {/* Terrain Area */}
        <polygon points={terrainArea} fill="#d1fae5" stroke="none" />
        <polyline points={terrainLine} fill="none" stroke="#047857" strokeWidth="1.6" />

        {/* 60% Fresnel Lower */}
        <polyline points={f60Low} fill="none" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="4 3" />

        {/* LOS */}
        <polyline
          points={losLine}
          fill="none"
          stroke={fmResult.isLosBlocked ? '#dc2626' : '#059669'}
          strokeWidth="2"
          strokeDasharray="6 3"
        />

        {/* Worst obstruction point */}
        {fmResult.worstPoint && (fmResult.isLosBlocked || !fmResult.isFresnel60Clear) && (
          <circle
            cx={sx(fmResult.worstPoint.distanceKm)}
            cy={sy(fmResult.worstPoint.terrainEffectiveM)}
            r="4"
            fill="#dc2626"
            stroke="#ffffff"
            strokeWidth="1"
          />
        )}

        {/* X Axis labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <text
            key={t}
            x={pad.left + t * plotW}
            y={H - 6}
            textAnchor="middle"
            fontSize="9"
            fill="#475569"
            fontFamily="JetBrains Mono, monospace"
          >
            {(maxD * t).toFixed(1)} km
          </text>
        ))}
      </svg>
    </div>
  );
}

function PrintAmSvgChart({ amResult, freqMHz }) {
  const data = amResult?.hourlyProfile || [];
  if (data.length < 2) return null;

  const W = 680;
  const H = 165;
  const pad = { top: 18, right: 20, bottom: 26, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const sx = (hr) => pad.left + (hr / 23) * plotW;
  const sy = (f) => pad.top + plotH - (Math.min(30, Math.max(0, f)) / 30) * plotH;

  const mufPts = data.map((d) => `${sx(d.hour).toFixed(1)},${sy(d.mufMHz).toFixed(1)}`).join(' ');
  const fotPts = data.map((d) => `${sx(d.hour).toFixed(1)},${sy(d.fotMHz).toFixed(1)}`).join(' ');
  const lufPts = data.map((d) => `${sx(d.hour).toFixed(1)},${sy(d.lufMHz).toFixed(1)}`).join(' ');

  return (
    <div className="print-break-avoid mb-3 rounded-lg border border-slate-300 bg-white p-2.5">
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-800">
        <span>กราฟพยากรณ์ความถี่ HF ราย 24 ชม. (ละติจูด {amResult.midLat}°N)</span>
        <span className="font-mono text-[10px] font-normal text-slate-600">
          แดง: MUF | เขียว: FOT | เทา: LUF | ส้มประ: ความถี่ที่เลือก ({freqMHz.toFixed(2)} MHz)
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 5, 10, 15, 20, 25, 30].map((v) => (
          <g key={v}>
            <line x1={pad.left} y1={sy(v)} x2={W - pad.right} y2={sy(v)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={pad.left - 5} y={sy(v) + 3} textAnchor="end" fontSize="9" fill="#475569" fontFamily="JetBrains Mono, monospace">
              {v}M
            </text>
          </g>
        ))}

        {/* Selected Frequency horizontal line */}
        <line
          x1={pad.left}
          y1={sy(freqMHz)}
          x2={W - pad.right}
          y2={sy(freqMHz)}
          stroke="#d97706"
          strokeWidth="1.5"
          strokeDasharray="5 3"
        />

        <polyline points={mufPts} fill="none" stroke="#dc2626" strokeWidth="1.6" />
        <polyline points={fotPts} fill="none" stroke="#059669" strokeWidth="2.2" />
        <polyline points={lufPts} fill="none" stroke="#64748b" strokeWidth="1.4" />

        {[0, 4, 8, 12, 16, 20, 23].map((hr) => (
          <text
            key={hr}
            x={sx(hr)}
            y={H - 6}
            textAnchor="middle"
            fontSize="9"
            fill="#475569"
            fontFamily="JetBrains Mono, monospace"
          >
            {String(hr).padStart(2, '0')}:00
          </text>
        ))}
      </svg>
    </div>
  );
}

export default function PrintReport({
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
  relayRadio,
  txAntenna,
  rxAntenna,
  relayAntenna,
  distanceKm,
  bearing,
  fmResult,
  relaySummary,
  clutterProfile,
  amResult,
  elevationMeta,
  printTileStyle = 'osm',
}) {
  const nowStr = new Date().toLocaleString('th-TH', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const isRelayMode = mode === 'FM' && relayEnabled && relay && relaySummary;
  const activeResult = mode === 'FM' ? (isRelayMode ? relaySummary : fmResult) : amResult;
  const displayDist = isRelayMode ? relaySummary.totalDistKm : distanceKm;

  return (
    <div className="print-only hidden bg-white p-2 text-slate-900">
      {/* Header */}
      <div className="mb-4 border-b-2 border-slate-900 pb-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-bold tracking-widest text-slate-500 uppercase">
              COMMPLAN TH — RADIO COMMUNICATION PLAN REPORT
            </div>
            <h1 className="mt-0.5 text-xl font-bold text-slate-950">
              เอกสารรายงานแผนการติดต่อสื่อสารวิทยุ (
              {mode === 'FM'
                ? isRelayMode
                  ? 'FM VHF/UHF + Relay ทวนสัญญาณ'
                  : 'FM VHF/UHF'
                : 'AM HF/NVIS/Skywave'}
              )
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
          <div className="text-[10px] font-semibold text-slate-500">ระยะทางรวม</div>
          <div className="font-mono text-base font-bold">{displayDist.toFixed(2)} กม.</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">มุมทิศทาง (Bearing)</div>
          <div className="font-mono text-base font-bold">
            {bearing.azimuth.toFixed(1)}° ({bearing.cardinalEn})
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">ความถี่ใช้งาน</div>
          <div className="font-mono text-base font-bold">{freqMHz.toFixed(3)} MHz</div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">Path Loss</div>
          <div className="font-mono text-base font-bold">
            {mode === 'FM' && isRelayMode
              ? `${Math.max(relaySummary.leg1?.totalPathLossDb ?? 0, relaySummary.leg2?.totalPathLossDb ?? 0).toFixed(1)} dB`
              : activeResult?.totalPathLossDb
                ? `${activeResult.totalPathLossDb.toFixed(1)} dB`
                : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-slate-500">สถานะการสื่อสาร</div>
          <div className="text-sm font-bold text-slate-950">{activeResult?.status || '—'}</div>
        </div>
      </div>

      {/* Section 1: Tactical Route Map */}
      <div className="print-break-avoid mb-3">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">
          1. แผนที่แนวการติดต่อสื่อสาร (Tactical Route Map)
        </h2>
        <PrintMapView
          tx={tx}
          rx={rx}
          relay={relay}
          relayEnabled={relayEnabled}
          mode={mode}
          fmResult={fmResult}
          relaySummary={relaySummary}
          amResult={amResult}
          tileStyle={printTileStyle}
        />
      </div>

      {/* Section 2: Station Comparison Table */}
      <div className="print-break-avoid mb-4">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">2. ข้อมูลสถานีวิทยุและพิกัดภูมิศาสตร์</h2>
        <table className="w-full border-collapse border border-slate-300 text-xs">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-300 px-2 py-1.5">รายการ</th>
              <th className="border border-slate-300 px-2 py-1.5">สถานีแม่ข่าย (Tx)</th>
              {isRelayMode && (
                <th className="border border-slate-300 px-2 py-1.5">สถานีทวนสัญญาณ (Relay)</th>
              )}
              <th className="border border-slate-300 px-2 py-1.5">สถานีลูกข่าย (Rx)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-2 py-1 font-medium">ชื่อสถานี</td>
              <td className="border border-slate-300 px-2 py-1">{tx.name}</td>
              {isRelayMode && <td className="border border-slate-300 px-2 py-1">{relay.name}</td>}
              <td className="border border-slate-300 px-2 py-1">{rx.name}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2 py-1 font-medium">พิกัด WGS84</td>
              <td className="font-mono border border-slate-300 px-2 py-1">
                {tx.lat.toFixed(5)}, {tx.lon.toFixed(5)}
              </td>
              {isRelayMode && (
                <td className="font-mono border border-slate-300 px-2 py-1">
                  {relay.lat.toFixed(5)}, {relay.lon.toFixed(5)}
                </td>
              )}
              <td className="font-mono border border-slate-300 px-2 py-1">
                {rx.lat.toFixed(5)}, {rx.lon.toFixed(5)}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2 py-1 font-medium">พิกัด MGRS</td>
              <td className="font-mono border border-slate-300 px-2 py-1 font-semibold">{txMgrs}</td>
              {isRelayMode && (
                <td className="font-mono border border-slate-300 px-2 py-1 font-semibold">{relayMgrs}</td>
              )}
              <td className="font-mono border border-slate-300 px-2 py-1 font-semibold">{rxMgrs}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2 py-1 font-medium">วิทยุ / กำลังส่ง</td>
              <td className="border border-slate-300 px-2 py-1">
                {txRadio.shortName} ({tx.powerW} W)
              </td>
              {isRelayMode && (
                <td className="border border-slate-300 px-2 py-1">
                  {relayRadio ? `${relayRadio.shortName} (${relay.powerW} W)` : `Relay (${relay.powerW} W)`}
                </td>
              )}
              <td className="border border-slate-300 px-2 py-1">
                {rxRadio.shortName} ({rx.rxSensitivityDbm} dBm)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-2 py-1 font-medium">สายอากาศ / ความสูงเสา</td>
              <td className="border border-slate-300 px-2 py-1">
                {txAntenna.shortName} • {tx.antHeightM} ม.
              </td>
              {isRelayMode && (
                <td className="border border-slate-300 px-2 py-1">
                  {relayAntenna ? `${relayAntenna.shortName} • ${relay.antHeightM} ม.` : `สูง ${relay.antHeightM} ม.`}
                </td>
              )}
              <td className="border border-slate-300 px-2 py-1">
                {rxAntenna.shortName} • {rx.antHeightM} ม.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Embedded Vector Chart */}
      <div className="mb-3">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">
          3. กราฟวิเคราะห์การแพร่กระจายคลื่นและ Link Budget
        </h2>
        {mode === 'FM' && !isRelayMode && fmResult && (
          <PrintFmSvgChart
            fmResult={fmResult}
            title={`กราฟหน้าตัดภูมิประเทศ 50 จุด (Tx → Rx: ${distanceKm.toFixed(1)} กม. • ${elevationMeta?.sourceLabel || ''})`}
          />
        )}
        {mode === 'FM' && isRelayMode && (
          <>
            {relaySummary.leg1 && (
              <PrintFmSvgChart
                fmResult={relaySummary.leg1}
                title={`ช่วงที่ 1 (Tx → Relay: ${relaySummary.leg1DistKm.toFixed(1)} กม. • สถานะ: ${relaySummary.leg1.status})`}
              />
            )}
            {relaySummary.leg2 && (
              <PrintFmSvgChart
                fmResult={relaySummary.leg2}
                title={`ช่วงที่ 2 (Relay → Rx: ${relaySummary.leg2DistKm.toFixed(1)} กม. • สถานะ: ${relaySummary.leg2.status})`}
              />
            )}
          </>
        )}
        {mode === 'AM' && amResult && <PrintAmSvgChart amResult={amResult} freqMHz={freqMHz} />}
      </div>

      {/* Detailed Table */}
      <div className="print-break-avoid mb-4">
        {mode === 'FM' && fmResult && !isRelayMode && (
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <tbody>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">สภาพแวดล้อม (Clutter)</td>
                <td className="border border-slate-300 px-2.5 py-1">{clutterProfile?.label || '0 dB'}</td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">ความสูงพื้นดิน Tx / Rx</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1">
                  {fmResult.txGroundM} ม. / {fmResult.rxGroundM} ม.
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">Radio Horizon (K=4/3)</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1">
                  เสา {fmResult.radioHorizonAntKm.toFixed(1)} กม. / รวมภูมิประเทศ {fmResult.radioHorizonEffectiveKm.toFixed(1)} กม.
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">1st Fresnel Clearance ต่ำสุด</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1">
                  {fmResult.worstFresnelPct.toFixed(1)}% (เกณฑ์ ≥ 60%)
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">FSPL / Diffraction / Clutter</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1">
                  {fmResult.fsplDb.toFixed(1)} / {fmResult.diffractionLossDb.toFixed(1)} / {fmResult.clutterLossDb.toFixed(1)} dB
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">Rx Power / Fade Margin</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1 font-bold">
                  {fmResult.rxPowerDbm.toFixed(1)} dBm ({fmResult.fadeMarginDb >= 0 ? '+' : ''}{fmResult.fadeMarginDb.toFixed(1)} dB)
                </td>
              </tr>
            </tbody>
          </table>
        )}

        {mode === 'AM' && amResult && (
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <tbody>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">ช่วงเวลา / ดวงอาทิตย์</td>
                <td className="border border-slate-300 px-2.5 py-1">
                  {amResult.timeSlot.label} • {amResult.solarActivity.label}
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">โหมดคลื่น</td>
                <td className="border border-slate-300 px-2.5 py-1 font-semibold">{amResult.waveModeThai}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">LUF / FOT / MUF / foF2</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1 font-semibold">
                  {amResult.lufMHz.toFixed(2)} / {amResult.fotMHz.toFixed(2)} / {amResult.mufMHz.toFixed(2)} / {amResult.foF2.toFixed(2)} MHz
                </td>
                <td className="border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium">Takeoff Angle / Skip</td>
                <td className="font-mono border border-slate-300 px-2.5 py-1">
                  {amResult.takeoffAngleDeg.toFixed(1)}° •{' '}
                  {amResult.isPenetratingAll
                    ? 'ทะลุชั้นบรรยากาศ'
                    : amResult.skipDistanceKm
                      ? `Skip ${amResult.skipDistanceKm} กม.`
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
            4. สรุปสถานะและข้อเสนอแนะเชิงยุทธวิธี: {activeResult.status}
          </div>
          <p className="mb-1 text-slate-800">
            <strong>ผลการวิเคราะห์:</strong> {activeResult.statusReason}
          </p>
          <p className="text-slate-800">
            <strong>ข้อเสนอแนะ:</strong> {activeResult.recommendation}
          </p>
        </div>
      )}

      <div className="mt-5 flex justify-between border-t border-slate-300 pt-2 text-[10px] text-slate-500">
        <span>CommPlan TH — ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF)</span>
        <span>Back Azimuth (Rx → Tx): {bearing.backAzimuth.toFixed(1)}° ({bearing.backCardinalThai})</span>
      </div>
    </div>
  );
}
