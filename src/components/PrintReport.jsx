import PrintMapView from './PrintMapView';
import MilSymbolIcon from './MilSymbolIcon';
import { getDefaultSymbolType } from '../utils/milSymbols';

function PrintFmSvgChart({ fmResult, title, sourceLabel }) {
  const profile = fmResult?.profile || [];
  if (profile.length < 2) return null;

  const W = 680;
  const H = 205;
  const pad = { top: 24, right: 34, bottom: 28, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxD = Math.max(0.01, profile[profile.length - 1].distanceKm);
  const terrainVals = profile.map((p) => p.terrainEffectiveM);
  const losVals = profile.map((p) => p.losM);
  const minGround = Math.min(...terrainVals);
  const maxFeature = Math.max(...terrainVals, ...losVals);
  const span = Math.max(25, maxFeature - minGround);

  // Smart Y domain focused on real hills/mountains & antenna heights (no underground squash!)
  const minY = Math.floor((minGround - Math.max(8, span * 0.14)) / 5) * 5;
  const maxUpper = Math.max(
    maxFeature + Math.max(12, span * 0.28),
    Math.min(maxFeature + span * 0.65, Math.max(...profile.map((p) => p.fresnel60UpperM)))
  );
  const maxY = Math.ceil(maxUpper / 5) * 5;
  const spanY = Math.max(10, maxY - minY);

  const sx = (d) => pad.left + (d / maxD) * plotW;
  const sy = (y) => pad.top + plotH - ((y - minY) / spanY) * plotH;

  // 1. Shaded 60% Fresnel RF Wave Beam Polygon (upper curve forward + lower curve reversed)
  const f60UpperPts = profile.map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.fresnel60UpperM).toFixed(1)}`);
  const f60LowerPtsRev = [...profile]
    .reverse()
    .map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.fresnel60LowerM).toFixed(1)}`);
  const fresnelLensPoly = [...f60UpperPts, ...f60LowerPtsRev].join(' ');
  const f60UpperLine = f60UpperPts.join(' ');
  const f60LowerLine = profile
    .map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.fresnel60LowerM).toFixed(1)}`)
    .join(' ');

  // 2. Earth / Mountain Terrain Polygon
  const terrainLine = profile
    .map((p) => `${sx(p.distanceKm).toFixed(1)},${sy(p.terrainEffectiveM).toFixed(1)}`)
    .join(' ');
  const terrainArea = `${sx(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} ${terrainLine} ${sx(maxD).toFixed(1)},${(pad.top + plotH).toFixed(1)}`;

  // 3. Center LOS Ray
  const losLine = `${sx(0).toFixed(1)},${sy(profile[0].losM).toFixed(1)} ${sx(maxD).toFixed(1)},${sy(profile[profile.length - 1].losM).toFixed(1)}`;

  // Midpoint positions for clear direct callout labels
  const midIdx = Math.floor(profile.length / 2);
  const midPt = profile[midIdx];
  const midX = sx(midPt.distanceKm);
  const midLosY = sy(midPt.losM);
  const midGroundY = sy(midPt.terrainEffectiveM);

  const clipId = `clip_fm_${Math.round(maxD * 100)}_${Math.round(maxFeature)}`;

  return (
    <div className="print-break-avoid mb-3 rounded-lg border border-slate-300 bg-white p-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-slate-900">
        <span>{title}</span>
        {sourceLabel && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-700">
            แหล่งความสูง: {sourceLabel}
          </span>
        )}
      </div>

      {/* Explicit Visual Color Key above chart */}
      <div className="mb-1 flex flex-wrap items-center gap-3 text-[9.5px] text-slate-700">
        <span className="inline-flex items-center gap-1 font-semibold">
          <span className="inline-block h-2.5 w-3.5 rounded-sm border border-amber-800 bg-amber-200" />
          พื้นดิน / ภูเขา (รวมความโค้งโลก K=4/3)
        </span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <span className="inline-block h-2.5 w-3.5 rounded-sm border border-dashed border-sky-600 bg-sky-200/70" />
          เขตลำคลื่นวิทยุ (60% Fresnel Zone)
        </span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-emerald-700" />
          เส้นแนวคลื่นตรง (LOS)
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <defs>
          <clipPath id={clipId}>
            <rect x={pad.left} y={pad.top} width={plotW} height={plotH} />
          </clipPath>
          <linearGradient id={`${clipId}_earth`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c9a56b" stopOpacity="0.92" />
            <stop offset="60%" stopColor="#9c7a45" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#6e5229" stopOpacity="0.72" />
          </linearGradient>
        </defs>

        {/* Clean light sky backdrop */}
        <rect x={pad.left} y={pad.top} width={plotW} height={plotH} fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />

        {/* Horizontal Elevation Grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const yVal = minY + t * spanY;
          const yPos = sy(yVal);
          return (
            <g key={t}>
              <line x1={pad.left} y1={yPos} x2={W - pad.right} y2={yPos} stroke="#e2e8f0" strokeWidth="0.9" />
              <text x={pad.left - 5} y={yPos + 3} textAnchor="end" fontSize="8.8" fill="#475569" fontFamily="JetBrains Mono, monospace">
                {Math.round(yVal)}ม.
              </text>
            </g>
          );
        })}

        {/* Clipped Plot Interior: RF Wave Beam + Earth Mountain + LOS */}
        <g clipPath={`url(#${clipId})`}>
          {/* 1. Shaded Sky-Blue RF Wave Beam (60% Fresnel Zone) */}
          <polygon points={fresnelLensPoly} fill="rgba(14, 165, 233, 0.20)" stroke="none" />
          <polyline points={f60UpperLine} fill="none" stroke="#0284c7" strokeWidth="1.1" strokeDasharray="4 3" />
          <polyline points={f60LowerLine} fill="none" stroke="#0284c7" strokeWidth="1.3" strokeDasharray="4 3" />

          {/* 2. Earth / Mountain Terrain Fill (Warm Earthy Brown) */}
          <polygon points={terrainArea} fill={`url(#${clipId}_earth)`} stroke="none" />
          <polyline points={terrainLine} fill="none" stroke="#5c3d16" strokeWidth="1.9" />

          {/* 3. Direct LOS Radio Wave Ray */}
          <polyline
            points={losLine}
            fill="none"
            stroke={fmResult.isLosBlocked ? '#dc2626' : '#047857'}
            strokeWidth="2.2"
            strokeDasharray="6 3"
          />

          {/* 4. Vertical Antenna Masts at Tx and Rx */}
          <line
            x1={sx(0)}
            y1={sy(fmResult.txGroundM)}
            x2={sx(0)}
            y2={sy(fmResult.txTipM)}
            stroke="#047857"
            strokeWidth="3.5"
          />
          <line
            x1={sx(maxD)}
            y1={sy(fmResult.rxGroundM)}
            x2={sx(maxD)}
            y2={sy(fmResult.rxTipM)}
            stroke="#b45309"
            strokeWidth="3.5"
          />

          {/* Direct In-Chart Labels so anyone immediately knows Wave vs Ground */}
          <text
            x={midX}
            y={Math.max(pad.top + 12, midLosY - 6)}
            textAnchor="middle"
            fontSize="8.8"
            fontWeight="700"
            fill={fmResult.isLosBlocked ? '#b91c1c' : '#065f46'}
            style={{ paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: '3px' }}
          >
            แนวคลื่นวิทยุ (LOS) • เขตลำคลื่น 60% Fresnel
          </text>

          <text
            x={midX}
            y={Math.min(pad.top + plotH - 6, midGroundY + 14)}
            textAnchor="middle"
            fontSize="8.8"
            fontWeight="700"
            fill="#451a03"
            style={{ paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.85)', strokeWidth: '3px' }}
          >
            ภูมิประเทศ / พื้นดิน ({Math.round(minGround)}–{Math.round(fmResult.maxTerrainM)} ม. MSL)
          </text>

          {/* Obstruction Dot ONLY when significantly obstructed */}
          {fmResult.worstPoint && fmResult.hasSignificantObstruction && (
            <g>
              <circle
                cx={sx(fmResult.worstPoint.distanceKm)}
                cy={sy(fmResult.worstPoint.terrainEffectiveM)}
                r="4.5"
                fill="#dc2626"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
              <text
                x={sx(fmResult.worstPoint.distanceKm)}
                y={sy(fmResult.worstPoint.terrainEffectiveM) - 8}
                textAnchor="middle"
                fontSize="8.2"
                fontWeight="700"
                fill="#b91c1c"
                style={{ paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: '2.5px' }}
              >
                จุดบัง ({fmResult.worstPoint.elevationM}ม.)
              </text>
            </g>
          )}
        </g>

        {/* Tx / Rx Antenna Callout Badges */}
        <circle cx={sx(0)} cy={sy(fmResult.txTipM)} r="3.5" fill="#047857" stroke="#ffffff" strokeWidth="1" />
        <text x={pad.left + 4} y={pad.top - 7} fontSize="8.5" fontWeight="700" fill="#047857">
          ▲ เสา Tx (+{fmResult.txAntHeightM ?? 0}ม. | พื้น {fmResult.txGroundM}ม.)
        </text>

        <circle cx={sx(maxD)} cy={sy(fmResult.rxTipM)} r="3.5" fill="#b45309" stroke="#ffffff" strokeWidth="1" />
        <text x={W - pad.right - 4} y={pad.top - 7} textAnchor="end" fontSize="8.5" fontWeight="700" fill="#b45309">
          ▲ เสา Rx (+{fmResult.rxAntHeightM ?? 0}ม. | พื้น {fmResult.rxGroundM}ม.)
        </text>

        {/* X Axis Distance Labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <text
            key={t}
            x={pad.left + t * plotW}
            y={H - 8}
            textAnchor="middle"
            fontSize="8.8"
            fill="#475569"
            fontFamily="JetBrains Mono, monospace"
          >
            {(maxD * t).toFixed(1)} กม.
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
  antennas,
  netLinks,
  activeLink,
  clutterProfile,
  printTileStyle = 'osm',
  symbolTheme = 'nato',
  ceoi = null,
  coverageData = null,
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

  const hasCeoiBlock = Boolean(
    ceoi &&
      (ceoi.missionName?.trim() ||
        ceoi.unitName?.trim() ||
        ceoi.altFreqMHz?.trim() ||
        ceoi.emergencyFreqMHz?.trim() ||
        ceoi.toneCode?.trim() ||
        ceoi.authNote?.trim())
  );
  const hasAnyCallsign = Boolean(
    ceoi?.callsigns && Object.values(ceoi.callsigns).some((v) => v?.trim())
  );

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

      {/* Optional Formal CEOI / SOI Command Header Block */}
      {hasCeoiBlock && (
        <div className="print-break-avoid mb-3 rounded-lg border border-slate-400 bg-slate-50 p-2.5 text-[10.5px]">
          <div className="mb-1.5 flex items-center justify-between border-b border-slate-300 pb-1">
            <span className="font-bold text-slate-900">
              คำสั่งและแผนความถี่การสื่อสาร (CEOI / SOI Summary)
            </span>
            {ceoi.netName && (
              <span className="font-semibold text-slate-700">{ceoi.netName}</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {ceoi.missionName && (
              <div>
                <span className="text-slate-500">ภารกิจ: </span>
                <strong className="text-slate-900">{ceoi.missionName}</strong>
              </div>
            )}
            {ceoi.unitName && (
              <div>
                <span className="text-slate-500">หน่วยรับผิดชอบ: </span>
                <strong className="text-slate-900">{ceoi.unitName}</strong>
              </div>
            )}
            <div>
              <span className="text-slate-500">ความถี่หลัก / สำรอง / ฉุกเฉิน: </span>
              <strong className="font-mono text-slate-900">
                {freqMHz.toFixed(3)} / {ceoi.altFreqMHz || '—'} / {ceoi.emergencyFreqMHz || '—'} MHz
              </strong>
            </div>
            <div>
              <span className="text-slate-500">โทน (CTCSS/DCS) / เวลารายงาน: </span>
              <strong className="text-slate-900">
                {ceoi.toneCode || 'ไม่ระบุ'} • {ceoi.checkInSchedule || '—'}
              </strong>
            </div>
          </div>
          {ceoi.authNote && (
            <div className="mt-1 border-t border-slate-200 pt-1 text-[10px] text-slate-700">
              <strong>หมายเหตุ / คำสั่งเพิ่มเติม:</strong> {ceoi.authNote}
            </div>
          )}
        </div>
      )}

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
          coverageData={mode === 'FM' ? coverageData : null}
        />
        {mode === 'FM' && coverageData && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-700/30 bg-emerald-50/70 px-2.5 py-1 text-[10px] text-slate-800">
            <span>
              <strong>พื้นที่คลุมสัญญาณรอบ Tx ({coverageData.maxRadiusKm} กม.):</strong>{' '}
              ครอบคลุมชัดเจน ~<strong>{coverageData.clearAreaKm2.toLocaleString()} ตร.กม.</strong>{' '}
              (เฉลี่ย {coverageData.avgClearKm} กม. • ไกลสุด {coverageData.maxClearKm} กม.)
            </span>
            <span className="font-mono text-[9.5px] text-slate-600">
              ทิศอับสุด: {coverageData.shortestSector?.az ?? 0}° ({coverageData.shortestSector?.clearKm?.toFixed(1) ?? 0} กม.) • {coverageData.sourceLabel}
            </span>
          </div>
        )}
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
              {hasAnyCallsign && (
                <th className="border border-slate-300 px-2 py-1">นามเรียกขาน</th>
              )}
              <th className="border border-slate-300 px-2 py-1">ชื่อสถานี</th>
              <th className="border border-slate-300 px-2 py-1">พิกัด WGS84</th>
              <th className="border border-slate-300 px-2 py-1">พิกัด MGRS</th>
              <th className="border border-slate-300 px-2 py-1">กำลังส่ง / รูปแบบสายอากาศ / เสา</th>
            </tr>
          </thead>
          <tbody>
            {stations.map((st) => {
              const a = antennas.find((x) => x.id === st.antennaId);
              const symType = st.symbolType || getDefaultSymbolType(st.role);
              const callsign = ceoi?.callsigns?.[st.id] || '';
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
                  {hasAnyCallsign && (
                    <td className="border border-slate-300 px-2 py-1 font-bold text-slate-900">
                      {callsign || '—'}
                    </td>
                  )}
                  <td className="border border-slate-300 px-2 py-1">{st.name}</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    {st.lat.toFixed(5)}, {st.lon.toFixed(5)}
                  </td>
                  <td className="font-mono border border-slate-300 px-2 py-1 font-semibold">
                    {stationMgrsMap[st.id] || ''}
                  </td>
                  <td className="border border-slate-300 px-2 py-1">
                    {st.powerW} W • {a?.shortName || st.antennaId} • เสา {st.antHeightM} ม.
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

      {/* Section 4: Active Link Graphs & Recommendation (wrapped with print-break-avoid so heading never orphans!) */}
      {activeLink && (
        <div className="mb-3">
          <div className="print-break-avoid">
            <h2 className="mb-1.5 text-sm font-bold text-slate-900">
              4. กราฟวิเคราะห์เส้นทางหลัก ({activeLink.tx.name} → {activeLink.rx.name})
            </h2>

            {mode === 'FM' && !activeLink.relaySummary && activeLink.fmResult && (
              <PrintFmSvgChart
                fmResult={activeLink.fmResult}
                title={`หน้าตัดภูมิประเทศ 50 จุด (${activeLink.distanceKm.toFixed(1)} กม. • Clutter: ${clutterProfile?.label || '0 dB'})`}
                sourceLabel={activeLink.directElev?.sourceLabel}
              />
            )}

            {mode === 'FM' && activeLink.relaySummary && activeLink.relaySummary.leg1 && (
              <PrintFmSvgChart
                fmResult={activeLink.relaySummary.leg1}
                title={`ช่วงที่ 1 (Tx → Relay: ${activeLink.relaySummary.leg1DistKm.toFixed(1)} กม. • ${activeLink.relaySummary.leg1.status})`}
                sourceLabel={activeLink.leg1Elev?.sourceLabel}
              />
            )}
          </div>

          {mode === 'FM' && activeLink.relaySummary && activeLink.relaySummary.leg2 && (
            <PrintFmSvgChart
              fmResult={activeLink.relaySummary.leg2}
              title={`ช่วงที่ 2 (Relay → Rx: ${activeLink.relaySummary.leg2DistKm.toFixed(1)} กม. • ${activeLink.relaySummary.leg2.status})`}
              sourceLabel={activeLink.leg2Elev?.sourceLabel}
            />
          )}

          {mode === 'AM' && activeLink.amResult && (
            <PrintAmSvgChart amResult={activeLink.amResult} freqMHz={freqMHz} />
          )}

          {/* Compact Technical Specs Box for Active Link */}
          {mode === 'FM' && !activeLink.relaySummary && activeLink.fmResult && (
            <table className="print-break-avoid mb-2.5 w-full border-collapse border border-slate-300 text-[10.5px]">
              <tbody>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">EIRP / Rx Power</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    +{activeLink.fmResult.eirpDbm.toFixed(1)} dBm / {activeLink.fmResult.rxPowerDbm.toFixed(1)} dBm
                  </td>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">Fade Margin</td>
                  <td className="font-mono border border-slate-300 px-2 py-1 font-bold">
                    {activeLink.fmResult.fadeMarginDb >= 0 ? '+' : ''}
                    {activeLink.fmResult.fadeMarginDb.toFixed(1)} dB
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">FSPL / Diffraction / Clutter</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    {activeLink.fmResult.fsplDb.toFixed(1)} / {activeLink.fmResult.diffractionLossDb.toFixed(1)} / {activeLink.fmResult.clutterLossDb.toFixed(1)} dB
                  </td>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">Radio Horizon (K=4/3)</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    เสา {activeLink.fmResult.radioHorizonAntKm.toFixed(1)} กม. / รวมพื้นที่ {activeLink.fmResult.radioHorizonEffectiveKm.toFixed(1)} กม.
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {mode === 'AM' && activeLink.amResult && (
            <table className="print-break-avoid mb-2.5 w-full border-collapse border border-slate-300 text-[10.5px]">
              <tbody>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">ช่วงเวลา / โหมดคลื่น</td>
                  <td className="border border-slate-300 px-2 py-1">
                    {activeLink.amResult.timeSlot.label} • <strong>{activeLink.amResult.waveModeThai}</strong>
                  </td>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">มุมยิง (Takeoff)</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    {activeLink.amResult.takeoffAngleDeg.toFixed(1)}° (ชั้น F2 ~{activeLink.amResult.hvKm} กม.)
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">LUF / FOT / MUF / foF2</td>
                  <td className="font-mono border border-slate-300 px-2 py-1 font-semibold">
                    {activeLink.amResult.lufMHz.toFixed(2)} / {activeLink.amResult.fotMHz.toFixed(2)} / {activeLink.amResult.mufMHz.toFixed(2)} / {activeLink.amResult.foF2.toFixed(2)} MHz
                  </td>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1 font-medium">Ground Wave / Skip</td>
                  <td className="font-mono border border-slate-300 px-2 py-1">
                    {activeLink.amResult.groundWaveKm} กม. /{' '}
                    {activeLink.amResult.isPenetratingAll
                      ? 'ทะลุชั้นบรรยากาศ'
                      : activeLink.amResult.skipDistanceKm
                        ? `Skip ${activeLink.amResult.skipDistanceKm} กม.`
                        : 'ไม่มี Skip Zone'}
                  </td>
                </tr>
              </tbody>
            </table>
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
