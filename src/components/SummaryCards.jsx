import {
  Ruler,
  Compass,
  Radio,
  Activity,
  ShieldCheck,
  AlertTriangle,
  Mountain,
} from 'lucide-react';

export default function SummaryCards({
  mode,
  distanceKm,
  bearing,
  freqMHz,
  fmResult,
  amResult,
}) {
  const activeResult = mode === 'FM' ? fmResult : amResult;
  const statusCode = activeResult?.statusCode || 'clear';
  const statusText = activeResult?.status || 'กำลังคำนวณ...';

  const statusStyles = {
    clear: {
      border: 'border-emerald-500/40 bg-emerald-950/25',
      badge: 'text-emerald-300',
      dot: 'bg-emerald-400',
      Icon: ShieldCheck,
    },
    weak: {
      border: 'border-amber-500/40 bg-amber-950/25',
      badge: 'text-amber-300',
      dot: 'bg-amber-400',
      Icon: AlertTriangle,
    },
    blocked: {
      border: 'border-rose-500/50 bg-rose-950/30',
      badge: 'text-rose-300',
      dot: 'bg-rose-400',
      Icon: Mountain,
    },
  };

  const st = statusStyles[statusCode] || statusStyles.clear;
  const StatusIcon = st.Icon;

  const bandLabel =
    mode === 'FM'
      ? freqMHz >= 300
        ? 'UHF (300–3000 MHz)'
        : 'VHF (30–300 MHz)'
      : amResult
        ? `HF • FOT แนะนำ ${amResult.fotMHz.toFixed(2)} MHz`
        : 'HF (2–30 MHz)';

  const pathLossVal =
    mode === 'FM'
      ? fmResult
        ? `${fmResult.totalPathLossDb.toFixed(1)} dB`
        : '—'
      : amResult
        ? `${amResult.totalPathLossDb.toFixed(1)} dB`
        : '—';

  const pathLossSub =
    mode === 'FM' && fmResult
      ? `FSPL ${fmResult.fsplDb.toFixed(1)} dB • Rx ${fmResult.rxPowerDbm.toFixed(1)} dBm`
      : amResult
        ? `โหมด ${amResult.waveMode} • Rx ~${amResult.rxPowerDbm.toFixed(1)} dBm`
        : '';

  return (
    <section
      aria-label="สรุปค่าสำคัญการสื่อสาร"
      className="grid grid-cols-2 gap-3 lg:grid-cols-5"
    >
      {/* Distance */}
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>ระยะทาง (Distance)</span>
          <Ruler className="h-4 w-4 text-sky-400" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-bold tracking-tight text-slate-100">
            {distanceKm.toFixed(2)}
          </span>
          <span className="text-xs font-medium text-slate-400">กม.</span>
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-400">
          {(distanceKm * 0.539957).toFixed(1)} ไมล์ทะเล •{' '}
          {Math.round(distanceKm * 1000).toLocaleString('th-TH')} ม.
        </p>
      </div>

      {/* Bearing */}
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>มุมทิศทาง (Bearing)</span>
          <Compass className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-bold tracking-tight text-slate-100">
            {bearing.azimuth.toFixed(1)}°
          </span>
          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-300">
            {bearing.cardinalEn}
          </span>
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-400">
          ทิศ{bearing.cardinalThai} • ย้อนกลับ {bearing.backAzimuth.toFixed(1)}°
        </p>
      </div>

      {/* Frequency */}
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>ความถี่ใช้งาน (Freq)</span>
          <Radio className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-bold tracking-tight text-emerald-300">
            {freqMHz.toFixed(freqMHz < 30 ? 3 : 2)}
          </span>
          <span className="text-xs font-medium text-slate-400">MHz</span>
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-400">{bandLabel}</p>
      </div>

      {/* Path Loss */}
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>การสูญเสียเส้นทาง (Path Loss)</span>
          <Activity className="h-4 w-4 text-violet-400" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-bold tracking-tight text-slate-100">
            {pathLossVal}
          </span>
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-400">{pathLossSub}</p>
      </div>

      {/* Link Status */}
      <div
        className={`col-span-2 rounded-xl border p-3.5 shadow-sm backdrop-blur lg:col-span-1 ${st.border}`}
      >
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>สถานะการติดต่อ (Link Status)</span>
          <StatusIcon className={`h-4 w-4 ${st.badge}`} />
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} />
          <span className={`truncate text-lg font-bold tracking-tight ${st.badge}`}>
            {statusText}
          </span>
        </div>
        <p className="mt-1 truncate text-[11px] text-slate-300/80">
          {mode === 'FM' && fmResult
            ? `Margin ${fmResult.fadeMarginDb >= 0 ? '+' : ''}${fmResult.fadeMarginDb.toFixed(1)} dB • Fresnel ${Math.max(-99, Math.min(999, fmResult.worstFresnelPct)).toFixed(0)}%`
            : amResult
              ? `มุมยิง ${amResult.takeoffAngleDeg.toFixed(1)}° • ${amResult.waveMode}`
              : 'พร้อมวิเคราะห์'}
        </p>
      </div>
    </section>
  );
}
