import {
  Ruler,
  Compass,
  Radio,
  Activity,
  ShieldCheck,
  AlertTriangle,
  Mountain,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import TacticalHudCard from './TacticalHudCard';

export default function SummaryCards({
  mode,
  distanceKm,
  bearing,
  freqMHz,
  fmResult,
  relayEnabled,
  relaySummary,
  amResult,
  collapsed,
  onToggleCollapse,
}) {
  const isRelayMode = mode === 'FM' && relayEnabled && relaySummary;
  const activeResult = mode === 'FM' ? (isRelayMode ? relaySummary : fmResult) : amResult;
  const displayDistKm = isRelayMode ? relaySummary.totalDistKm : distanceKm;
  const statusCode = activeResult?.statusCode || 'clear';
  const statusText = activeResult?.status || 'กำลังคำนวณ...';

  const statusStyles = {
    clear: {
      border: 'border-emerald-400/45 bg-emerald-950/35',
      text: 'text-emerald-400',
      dot: 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
      Icon: ShieldCheck,
    },
    weak: {
      border: 'border-amber-400/45 bg-amber-950/35',
      text: 'text-amber-400',
      dot: 'bg-amber-400 shadow-[0_0_8px_#fbbf24]',
      Icon: AlertTriangle,
    },
    blocked: {
      border: 'border-red-500/55 bg-red-950/40',
      text: 'text-red-500',
      dot: 'bg-red-500 shadow-[0_0_8px_#ef4444]',
      Icon: Mountain,
    },
  };

  const st = statusStyles[statusCode] || statusStyles.clear;
  const StatusIcon = st.Icon;

  const bandLabel =
    mode === 'FM'
      ? freqMHz >= 300
        ? 'UHF 300–3000'
        : 'VHF 30–300'
      : amResult
        ? `FOT ${amResult.fotMHz.toFixed(2)} MHz`
        : 'HF 2–30';

  const pathLossVal =
    mode === 'FM'
      ? isRelayMode
        ? `${Math.max(relaySummary.leg1?.totalPathLossDb ?? 0, relaySummary.leg2?.totalPathLossDb ?? 0).toFixed(1)} dB`
        : fmResult
          ? `${fmResult.totalPathLossDb.toFixed(1)} dB`
          : '—'
      : amResult
        ? `${amResult.totalPathLossDb.toFixed(1)} dB`
        : '—';

  const pathLossSub =
    mode === 'FM'
      ? isRelayMode
        ? `L1 ${relaySummary.leg1?.rxPowerDbm?.toFixed(0) ?? '-'} / L2 ${relaySummary.leg2?.rxPowerDbm?.toFixed(0) ?? '-'} dBm`
        : fmResult
          ? `FSPL ${fmResult.fsplDb.toFixed(1)} • Rx ${fmResult.rxPowerDbm.toFixed(1)} dBm`
          : ''
      : amResult
        ? `${amResult.waveMode} • Rx ${amResult.rxPowerDbm.toFixed(1)} dBm`
        : '';

  if (collapsed) {
    return (
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-[#0a120d]/80 px-3 py-1 text-[11px] font-medium text-emerald-400 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md transition hover:border-emerald-400 hover:bg-emerald-950/60"
        >
          <span className={`h-2 w-2 rounded-full ${st.dot}`} />
          <span className="font-mono tracking-wider text-slate-100">
            {displayDistKm.toFixed(1)} km • {bearing.azimuth.toFixed(1)}° • {freqMHz.toFixed(2)} MHz
          </span>
          <span className={`font-semibold ${st.text}`}>[{statusText}]</span>
          <ChevronDown className="h-3.5 w-3.5 text-emerald-400" />
        </button>
      </div>
    );
  }

  return (
    <TacticalHudCard className="p-1.5 sm:p-2" bracketSize="h-2.5 w-2.5">
      <div className="flex items-stretch gap-1.5 sm:gap-2">
        {/* Single-row horizontal scroll on Mobile/Tablet; 5-col grid on Desktop -> NEVER blocks map vertically! */}
        <div className="flex flex-1 gap-1.5 overflow-x-auto pb-0.5 lg:grid lg:grid-cols-5 lg:gap-2 lg:overflow-visible lg:pb-0">
          {/* Distance */}
          <div className="min-w-[120px] shrink-0 rounded border border-emerald-500/20 bg-black/30 px-2.5 py-1.5 lg:min-w-0">
            <div className="flex items-center justify-between text-[10px] font-medium text-emerald-400/80">
              <span>ระยะทาง</span>
              <Ruler className="h-3 w-3 text-emerald-400" />
            </div>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="font-mono text-base font-bold tracking-wider text-slate-100 sm:text-lg">
                {displayDistKm.toFixed(2)}
              </span>
              <span className="font-mono text-[10px] tracking-wider text-emerald-400/80">km</span>
            </div>
            <div className="font-mono truncate text-[9.5px] tracking-wider text-slate-400">
              {isRelayMode
                ? `L1 ${relaySummary.leg1DistKm.toFixed(1)} + L2 ${relaySummary.leg2DistKm.toFixed(1)} km`
                : `${(distanceKm * 0.539957).toFixed(1)} NM`}
            </div>
          </div>

          {/* Bearing */}
          <div className="min-w-[124px] shrink-0 rounded border border-emerald-500/20 bg-black/30 px-2.5 py-1.5 lg:min-w-0">
            <div className="flex items-center justify-between text-[10px] font-medium text-emerald-400/80">
              <span>มุมทิศ</span>
              <Compass className="h-3 w-3 text-emerald-400" />
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono text-base font-bold tracking-wider text-slate-100 sm:text-lg">
                {bearing.azimuth.toFixed(1)}°
              </span>
              <span className="font-mono rounded border border-emerald-500/30 bg-emerald-500/10 px-1 py-0.5 text-[9.5px] font-bold tracking-wider text-emerald-400">
                {bearing.cardinalEn}
              </span>
            </div>
            <div className="font-mono truncate text-[9.5px] tracking-wider text-slate-400">
              BACK {bearing.backAzimuth.toFixed(1)}° • {bearing.cardinalThai}
            </div>
          </div>

          {/* Frequency */}
          <div className="min-w-[124px] shrink-0 rounded border border-emerald-500/20 bg-black/30 px-2.5 py-1.5 lg:min-w-0">
            <div className="flex items-center justify-between text-[10px] font-medium text-emerald-400/80">
              <span>ความถี่</span>
              <Radio className="h-3 w-3 text-emerald-400" />
            </div>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="font-mono text-base font-bold tracking-wider text-emerald-400 sm:text-lg">
                {freqMHz.toFixed(freqMHz < 30 ? 3 : 2)}
              </span>
              <span className="font-mono text-[10px] tracking-wider text-slate-400">MHz</span>
            </div>
            <div className="font-mono truncate text-[9.5px] tracking-wider text-slate-400">
              {bandLabel}
            </div>
          </div>

          {/* Path Loss */}
          <div className="min-w-[132px] shrink-0 rounded border border-emerald-500/20 bg-black/30 px-2.5 py-1.5 lg:min-w-0">
            <div className="flex items-center justify-between text-[10px] font-medium text-emerald-400/80">
              <span>Path Loss</span>
              <Activity className="h-3 w-3 text-emerald-400" />
            </div>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="font-mono text-base font-bold tracking-wider text-slate-100 sm:text-lg">
                {pathLossVal}
              </span>
            </div>
            <div className="font-mono truncate text-[9.5px] tracking-wider text-slate-400">
              {pathLossSub}
            </div>
          </div>

          {/* Link Status */}
          <div
            className={`min-w-[148px] shrink-0 rounded border px-2.5 py-1.5 lg:min-w-0 ${st.border}`}
          >
            <div className="flex items-center justify-between text-[10px] font-medium text-slate-200/80">
              <span>สถานะลิงก์</span>
              <StatusIcon className={`h-3.5 w-3.5 ${st.text}`} />
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${st.dot}`} />
              <span className={`truncate text-xs font-bold tracking-wide sm:text-sm ${st.text}`}>
                {statusText}
              </span>
            </div>
            <div className="font-mono truncate text-[9.5px] tracking-wider text-slate-300/85">
              {mode === 'FM'
                ? isRelayMode
                  ? `L1 ${relaySummary.leg1?.status || '-'} • L2 ${relaySummary.leg2?.status || '-'}`
                  : fmResult
                    ? `MGN ${fmResult.fadeMarginDb >= 0 ? '+' : ''}${fmResult.fadeMarginDb.toFixed(1)} dB • F1 ${Math.max(-99, Math.min(999, fmResult.worstFresnelPct)).toFixed(0)}%`
                    : 'READY'
                : amResult
                  ? `EL ${amResult.takeoffAngleDeg.toFixed(1)}° • ${amResult.waveMode}`
                  : 'READY'}
            </div>
          </div>
        </div>

        {/* Collapse HUD Stats Button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex shrink-0 flex-col items-center justify-center rounded border border-emerald-500/20 bg-black/30 px-1.5 text-emerald-400/80 transition hover:border-emerald-400/60 hover:bg-emerald-500/15 hover:text-emerald-300"
          title="พับเก็บแถบสรุปผล HUD"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
      </div>
    </TacticalHudCard>
  );
}
