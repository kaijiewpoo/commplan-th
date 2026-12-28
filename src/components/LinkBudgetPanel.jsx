import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
} from 'lucide-react';

function StatusBanner({ result }) {
  if (!result) return null;

  const map = {
    clear: {
      wrap: 'border-emerald-400/40 bg-emerald-950/35',
      title: 'text-emerald-400',
      Icon: CheckCircle2,
    },
    weak: {
      wrap: 'border-amber-400/40 bg-amber-950/35',
      title: 'text-amber-400',
      Icon: AlertTriangle,
    },
    blocked: {
      wrap: 'border-red-500/50 bg-red-950/40',
      title: 'text-red-500',
      Icon: XCircle,
    },
  };

  const style = map[result.statusCode] || map.clear;
  const Icon = style.Icon;

  return (
    <div className={`rounded-lg border p-2.5 ${style.wrap}`}>
      <div className="flex items-start gap-2">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.title}`} />
        <div className="space-y-0.5 text-xs">
          <div className={`font-bold ${style.title}`}>
            สถานะประเมิน: {result.status}
          </div>
          <p className="text-[11px] leading-snug text-slate-100">{result.statusReason}</p>
          <p className="flex items-start gap-1 pt-0.5 text-[11px] text-slate-300">
            <Info className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
            <span>{result.recommendation}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LinkBudgetPanel({
  mode,
  fmResult,
  amResult,
  tx,
  rx,
  txAntenna,
  rxAntenna,
  distanceKm,
  onApplyRecommendedFreq,
}) {
  if (mode === 'FM' && fmResult) {
    const barPct = Math.max(4, Math.min(100, ((fmResult.rxPowerDbm + 130) / 80) * 100));
    const barColor =
      fmResult.statusCode === 'blocked'
        ? 'bg-red-500'
        : fmResult.statusCode === 'weak'
          ? 'bg-amber-400'
          : 'bg-emerald-400';

    return (
      <div className="space-y-2.5">
        <StatusBanner result={fmResult} />

        {/* Signal Bar */}
        <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2.5">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-300">ระดับสัญญาณรับ (RX POWER)</span>
            <span className="font-mono font-bold tracking-wider text-slate-100">
              {fmResult.rxPowerDbm.toFixed(1)} dBm{' '}
              <span className="font-normal text-slate-400">(SENS {rx.rxSensitivityDbm} dBm)</span>
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${barPct}%` }}
            />
          </div>
          <div className="font-mono mt-1 flex justify-between text-[10px] tracking-wider text-slate-400">
            <span>-130 dBm</span>
            <span className="text-emerald-400">
              FADE MARGIN: {fmResult.fadeMarginDb >= 0 ? '+' : ''}
              {fmResult.fadeMarginDb.toFixed(1)} dB
            </span>
            <span>-50 dBm</span>
          </div>
        </div>

        {/* Two-column telemetry */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2.5">
            <div className="mb-1.5 text-[11px] font-semibold text-emerald-400">
              TX / RX LINK BUDGET
            </div>
            <div className="font-mono space-y-1 text-[11px] tracking-wider">
              <div className="flex justify-between">
                <span className="text-slate-400">TX ({tx.powerW}W):</span>
                <span className="text-slate-100">+{fmResult.txPowerDbm.toFixed(1)} dBm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">TX ANT ({txAntenna.shortName}):</span>
                <span className="text-emerald-400">+{txAntenna.gainDbi} dBi</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CABLE LOSS (TX/RX):</span>
                <span className="text-red-400">-{tx.cableLossDb} / -{rx.cableLossDb} dB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">EIRP:</span>
                <span className="font-semibold text-emerald-300">+{fmResult.eirpDbm.toFixed(1)} dBm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">RX ANT ({rxAntenna.shortName}):</span>
                <span className="text-emerald-400">+{rxAntenna.gainDbi} dBi</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2.5">
            <div className="mb-1.5 text-[11px] font-semibold text-emerald-400">
              PATH LOSS & RADIO HORIZON (K=4/3)
            </div>
            <div className="font-mono space-y-1 text-[11px] tracking-wider">
              <div className="flex justify-between">
                <span className="text-slate-400">FSPL:</span>
                <span className="text-slate-100">{fmResult.fsplDb.toFixed(1)} dB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">DIFFRACTION LOSS:</span>
                <span className={fmResult.diffractionLossDb > 0 ? 'font-bold text-red-400' : 'text-slate-300'}>
                  {fmResult.diffractionLossDb.toFixed(1)} dB
                </span>
              </div>
              {fmResult.clutterLossDb > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400">CLUTTER / FOLIAGE:</span>
                  <span className="font-semibold text-amber-400">+{fmResult.clutterLossDb.toFixed(1)} dB</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">HORIZON (เสา):</span>
                <span className="text-emerald-300">{fmResult.radioHorizonAntKm.toFixed(1)} km</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">HORIZON (รวมพื้นที่):</span>
                <span className="text-emerald-200">{fmResult.radioHorizonEffectiveKm.toFixed(1)} km</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">MAX r₁ / BULGE:</span>
                <span className="text-slate-200">
                  {fmResult.maxR1M.toFixed(1)} m / {fmResult.maxBulgeM.toFixed(1)} m
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'AM' && amResult) {
    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1">
            <StatusBanner result={amResult} />
          </div>
        </div>

        {/* 4 Frequency Window Cards */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2">
            <div className="text-[10px] text-slate-400">LUF (ต่ำสุด)</div>
            <div className="font-mono text-base font-bold tracking-wider text-slate-100">
              {amResult.lufMHz.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">MHz</span>
            </div>
          </div>
          <div className="rounded-lg border border-emerald-400/45 bg-emerald-950/35 p-2">
            <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-400">
              <span>FOT (แนะนำ)</span>
              <button
                type="button"
                onClick={() => onApplyRecommendedFreq(amResult.fotMHz)}
                className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1 py-0.5 text-[9.5px] text-emerald-300 hover:bg-emerald-500/35"
              >
                <Sparkles className="h-2.5 w-2.5" />
                ใช้ค่านี้
              </button>
            </div>
            <div className="font-mono text-base font-bold tracking-wider text-emerald-400">
              {amResult.fotMHz.toFixed(2)} <span className="text-[10px] font-normal text-emerald-200/70">MHz</span>
            </div>
          </div>
          <div className="rounded-lg border border-red-500/30 bg-red-950/25 p-2">
            <div className="text-[10px] text-red-400">MUF (สูงสุด)</div>
            <div className="font-mono text-base font-bold tracking-wider text-slate-100">
              {amResult.mufMHz.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">MHz</span>
            </div>
          </div>
          <div className="rounded-lg border border-teal-400/30 bg-teal-950/25 p-2">
            <div className="text-[10px] text-teal-300">foF2 (NVIS)</div>
            <div className="font-mono text-base font-bold tracking-wider text-slate-100">
              {amResult.foF2.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">MHz</span>
            </div>
          </div>
        </div>

        {/* Geometry & Skip Zone Table */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2.5 font-mono text-[11px] tracking-wider">
            <div className="mb-1 text-[10.5px] font-semibold text-emerald-400">PROPAGATION GEOMETRY</div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">WAVE MODE:</span>
                <span className="text-emerald-300">{amResult.waveMode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">TAKEOFF ANGLE:</span>
                <span className="text-slate-100">{amResult.takeoffAngleDeg.toFixed(1)}°</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">F2 HEIGHT / HOPS:</span>
                <span className="text-slate-100">{amResult.hvKm} km ({amResult.hops}H)</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2.5 font-mono text-[11px] tracking-wider">
            <div className="mb-1 text-[10.5px] font-semibold text-emerald-400">SKIP ZONE & SIGNAL</div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">GROUND WAVE:</span>
                <span className="text-emerald-400">0–{amResult.groundWaveKm} km</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">SKIP DISTANCE:</span>
                <span className={amResult.hasSkipZone ? 'text-red-400' : 'text-emerald-400'}>
                  {amResult.isPenetratingAll
                    ? 'PENETRATE'
                    : amResult.skipDistanceKm
                      ? `${amResult.skipDistanceKm} km`
                      : '0 km (NONE)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">RX ({distanceKm.toFixed(1)} km):</span>
                <span className={amResult.isRxInSkipZone ? 'font-bold text-red-500' : 'text-emerald-400'}>
                  {amResult.isRxInSkipZone ? 'IN SKIP ZONE!' : 'CLEAR'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
