import PrintMapView from './PrintMapView';
import MilSymbolIcon from './MilSymbolIcon';
import { getDefaultSymbolType } from '../utils/milSymbols';

function PrintFmSvgChart({ fmResult, title }) {
  const profile = fmResult?.profile || [];
  if (profile.length < 2) return null;

  const W = 680;
  const H = 165;
  const pad = { top: 18, right: 20, bottom: 24, left: 44 };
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

  const terrainLine = profile
    .map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.terrainEffectiveM).toFixed(1)}`)
    .join(' ');
  const terrainArea = `${sx(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} ${terrainLine} ${sx(maxD).toFixed(1)},${(pad.top + plotH).toFixed(1)}`;
  const losLine = `${sx(0).toFixed(1)},${sy(profile[0].losM).toFixed(1)} ${sx(maxD).toFixed(1)},${sy(profile[profile.length - 1].losM).toFixed(1)}`;
  const f60Low = profile
    .map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.fresnel60LowerM).toFixed(1)}`)
    .join(' ');

  return (
    <div className="print-break-avoid mb-3 rounded-lg border border-slate-300 bg-white p-2.5">
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-800">
        <span>{title}</span>
        <span className="font-mono text-[9.5px] font-normal text-slate-600">
          K=4/3 • ทึบ: ภูมิประเทศ | ประเขียว: LOS | ประฟ้า: 60% Fresnel
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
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
        <polygon points={terrainArea} fill="#d1fae5" stroke="none" />
        <polyline points={terrainLine} fill="none" stroke="#047857" strokeWidth="1.6" />
        <polyline points={f60Low} fill="none" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="4 3" />
        <polyline
          points={losLine}
          fill="none"
          stroke={fmResult.isLosBlocked ? '#dc2626' : '#059669'}
          strokeWidth="2"
          strokeDasharray="6 3"
        />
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
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <text
            key={t}
            x={pad.left + t * plotW}
            y={H - 5}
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
  const H = 160;
  const pad = { top: 18, right: 20, bottom: 24, left: 42 };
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
        <span className="font-mono text-[9.5px] font-normal text-slate-600">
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
        <line x1={pad.left} y1={sy(freqMHz)} x2={W - pad.right} y2={sy(freqMHz)} stroke="#d97706" strokeWidth="1.5" strokeDasharray="5 3" />
        <polyline points={mufPts} fill="none" stroke="#dc2626" strokeWidth="1.6" />
        <polyline points={fotPts} fill="none" stroke="#059669" strokeWidth="2.2" />
        <polyline points={lufPts} fill="none" stroke="#64748b" strokeWidth="1.4" />
        {[0, 4, 8, 12, 16, 20, 23].map((hr) => (
          <text key={hr} x={sx(hr)} y={H - 5} textAnchor="middle" fontSize="9" fill="#475569" fontFamily="JetBrains Mono, monospace">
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
  stations,
  txStation,
  relayStation,
  stationMgrsMap,
  radios,
  antennas,
  netLinks,
  activeLink,
  clutterProfile,
  printTileStyle = 'osm',
  symbolTheme = 'nato',
}) {
  const nowStr = new Date().toLocaleString('th-TH', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const roleThai = {
    tx: 'แม่ข่าย (Tx)',
    relay: 'ทวนสัญญาณ (RLY)',
    rx: 'ลูกข่าย (Rx)',
  };

  const activeRes = activeLink
    ? mode === 'FM'
      ? activeLink.relaySummary || activeLink.fmResult
      : activeLink.amResult
    : null;

  return (
    <div className="print-only hidden bg-white p-2 text-slate-900">
      {/* Header */}
      <div className="mb-3 border-b-2 border-slate-900 pb-2.5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-bold tracking-widest text-slate-500 uppercase">
              COMMPLAN TH — RADIO COMMUNICATION PLAN REPORT
            </div>
            <h1 className="mt-0.5 text-lg font-bold text-slate-950">
              เอกสารรายงานแผนการติดต่อสื่อสารวิทยุ ({mode === 'FM' ? 'FM VHF/UHF' : 'AM HF/NVIS/Skywave'}
              {mode === 'FM' && relayStation ? ' + Relay' : ''})
            </h1>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>จัดทำเมื่อ: {nowStr}</div>
            <div>
              ความถี่: <strong className="font-mono">{freqMHz.toFixed(3)} MHz</strong> • รวม {stations.length} สถานี
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Tactical Route Map */}
      <div className="print-break-avoid mb-3">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">
          1. แผนที่แนวการติดต่อสื่อสาร (Tactical Route Map)
        </h2>
        <PrintMapView
          stations={stations}
          txStation={txStation}
          relayStation={relayStation}
          netLinks={netLinks}
          activeLink={activeLink}
          mode={mode}
          tileStyle={printTileStyle}
          symbolTheme={symbolTheme}
        />
      </div>

      {/* Section 2: All Stations Table */}
      <div className="print-break-avoid mb-3">
        <h2 className="mb-1.5 text-sm font-bold text-slate-900">
          2. บัญชีรายชื่อสถานีวิทยุและพิกัดภูมิศาสตร์ ({stations.length} สถานี)
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-[11px]">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-300 px-2 py-1">บทบาท</th>
              <th className="border border-slate-300 px-2 py-1">ชื่อสถานี</th>
              <th className="border border-slate-300 px-2 py-1">พิกัด WGS84</th>
              <th className="border border-slate-300 px-2 py-1">พิกัด MGRS</th>
              <th className="border border-slate-300 px-2 py-1">วิทยุ / สายอากาศ / เสา</th>
            </tr>
          </thead>
          <tbody>
            {stations.map((st) => {
              const r = radios.find((x) => x.id === st.radioId);
              const a = antennas.find((x) => x.id === st.antennaId);
              const symType = st.symbolType || getDefaultSymbolType(st.role, st.radioId);
              return (
                <tr key={st.id}>
                  <td className="border border-slate-300 px-2 py-1 font-semibold">
                    <div className="flex items-center gap-1.5">
                      <MilSymbolIcon
                        symbolType={symType}
                        echelon={st.echelon || 'none'}
                        role={st.role}
                        theme={symbolTheme}
                        forPrint={true}
                        className="h-6 w-7"
                      />
                      <span>{roleThai[st.role] || st.role}</span>
                    </div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1">{st.name}</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    {st.lat.toFixed(5)}, {st.lon.toFixed(5)}
                  </td>
                  <td className="font-mono border border-slate-300 px-2 py-1 font-semibold">
                    {stationMgrsMap[st.id] || ''}
                  </td>
                  <td className="border border-slate-300 px-2 py-1">
                    {r?.shortName || st.radioId} ({st.powerW}W) • {a?.shortName || st.antennaId} • {st.antHeightM} ม.
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Section 3: Network Link Summary Table */}
      {netLinks.length > 0 && (
        <div className="print-break-avoid mb-3">
          <h2 className="mb-1.5 text-sm font-bold text-slate-900">
            3. ตารางสรุปผลการประเมินโครงข่ายการติดต่อสื่อสาร ({netLinks.length} เส้นทาง)
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 px-2 py-1">เส้นทาง (Tx → Rx)</th>
                <th className="border border-slate-300 px-2 py-1 text-right">ระยะทาง</th>
                <th className="border border-slate-300 px-2 py-1 text-center">มุมทิศ</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Path Loss</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Rx Power</th>
                <th className="border border-slate-300 px-2 py-1">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {netLinks.map((lnk) => {
                const res = mode === 'FM' ? lnk.relaySummary || lnk.fmResult : lnk.amResult;
                const dist =
                  mode === 'FM' && lnk.relaySummary ? lnk.relaySummary.totalDistKm : lnk.distanceKm;
                const pl =
                  mode === 'FM' && lnk.relaySummary
                    ? Math.max(
                        lnk.relaySummary.leg1?.totalPathLossDb ?? 0,
                        lnk.relaySummary.leg2?.totalPathLossDb ?? 0
                      )
                    : res?.totalPathLossDb;
                const rxp =
                  mode === 'FM' && lnk.relaySummary
                    ? Math.min(
                        lnk.relaySummary.leg1?.rxPowerDbm ?? -999,
                        lnk.relaySummary.leg2?.rxPowerDbm ?? -999
                      )
                    : res?.rxPowerDbm;
                return (
                  <tr key={lnk.rx.id}>
                    <td className="border border-slate-300 px-2 py-1 font-medium">
                      {lnk.tx.name} → {lnk.rx.name}
                      {mode === 'FM' && lnk.relaySummary ? ' (ผ่าน RLY)' : ''}
                    </td>
                    <td className="font-mono border border-slate-300 px-2 py-1 text-right">
                      {dist.toFixed(1)} กม.
                    </td>
                    <td className="font-mono border border-slate-300 px-2 py-1 text-center">
                      {lnk.bearing.azimuth.toFixed(1)}° ({lnk.bearing.cardinalEn})
                    </td>
                    <td className="font-mono border border-slate-300 px-2 py-1 text-right">
                      {Number.isFinite(pl) ? `${pl.toFixed(1)} dB` : '—'}
                    </td>
                    <td className="font-mono border border-slate-300 px-2 py-1 text-right">
                      {Number.isFinite(rxp) ? `${rxp.toFixed(1)} dBm` : '—'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 font-bold">
                      {res?.status || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Section 4: Active Link Graphs & Recommendation */}
      {activeLink && (
        <div className="mb-3">
          <h2 className="mb-1.5 text-sm font-bold text-slate-900">
            4. กราฟวิเคราะห์เส้นทางหลัก ({activeLink.tx.name} → {activeLink.rx.name})
          </h2>

          {mode === 'FM' && !activeLink.relaySummary && activeLink.fmResult && (
            <PrintFmSvgChart
              fmResult={activeLink.fmResult}
              title={`หน้าตัดภูมิประเทศ 50 จุด (${activeLink.distanceKm.toFixed(1)} กม. • Clutter: ${clutterProfile?.label || '0 dB'})`}
            />
          )}

          {mode === 'FM' && activeLink.relaySummary && (
            <>
              {activeLink.relaySummary.leg1 && (
                <PrintFmSvgChart
                  fmResult={activeLink.relaySummary.leg1}
                  title={`ช่วงที่ 1 (Tx → Relay: ${activeLink.relaySummary.leg1DistKm.toFixed(1)} กม. • ${activeLink.relaySummary.leg1.status})`}
                />
              )}
              {activeLink.relaySummary.leg2 && (
                <PrintFmSvgChart
                  fmResult={activeLink.relaySummary.leg2}
                  title={`ช่วงที่ 2 (Relay → Rx: ${activeLink.relaySummary.leg2DistKm.toFixed(1)} กม. • ${activeLink.relaySummary.leg2.status})`}
                />
              )}
            </>
          )}

          {mode === 'AM' && activeLink.amResult && (
            <PrintAmSvgChart amResult={activeLink.amResult} freqMHz={freqMHz} />
          )}

          {activeRes && (
            <div className="print-break-avoid rounded-lg border border-slate-400 bg-slate-50 p-3 text-xs">
              <div className="mb-1 text-sm font-bold text-slate-950">
                สรุปและข้อเสนอแนะเชิงยุทธวิธี: {activeRes.status}
              </div>
              <p className="mb-1 text-slate-800">
                <strong>ผลการวิเคราะห์:</strong> {activeRes.statusReason}
              </p>
              <p className="text-slate-800">
                <strong>ข้อเสนอแนะ:</strong> {activeRes.recommendation}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex justify-between border-t border-slate-300 pt-2 text-[10px] text-slate-500">
        <span>CommPlan TH — ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF)</span>
        <span>
          {activeLink
            ? `Back Azimuth (Rx → Tx): ${activeLink.bearing.backAzimuth.toFixed(1)}° (${activeLink.bearing.backCardinalThai})`
            : 'WGS84 / MGRS'}
        </span>
      </div>
    </div>
  );
}
