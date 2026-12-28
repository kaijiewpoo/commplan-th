import {
  Gauge,
  Radio,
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
      wrap: 'border-emerald-500/40 bg-emerald-950/30',
      title: 'text-emerald-300',
      Icon: CheckCircle2,
    },
    weak: {
      wrap: 'border-amber-500/40 bg-amber-950/30',
      title: 'text-amber-300',
      Icon: AlertTriangle,
    },
    blocked: {
      wrap: 'border-rose-500/45 bg-rose-950/35',
      title: 'text-rose-300',
      Icon: XCircle,
    },
  };

  const style = map[result.statusCode] || map.clear;
  const Icon = style.Icon;

  return (
    <div className={`rounded-xl border p-3.5 ${style.wrap}`}>
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.title}`} />
        <div className="space-y-1">
          <div className={`text-sm font-bold ${style.title}`}>
            สรุปผลการประเมิน: {result.status}
          </div>
          <p className="text-xs leading-relaxed text-slate-200">{result.statusReason}</p>
          <p className="flex items-start gap-1.5 pt-1 text-xs text-slate-300/90">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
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
    // Normalize signal bar from -130 dBm to -50 dBm
    const barPct = Math.max(4, Math.min(100, ((fmResult.rxPowerDbm + 130) / 80) * 100));
    const barColor =
      fmResult.statusCode === 'blocked'
        ? 'bg-rose-500'
        : fmResult.statusCode === 'weak'
          ? 'bg-amber-400'
          : 'bg-emerald-400';

    return (
      <div className="space-y-4 rounded-xl border border-slate-800/90 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              การคำนวณ Link Budget & Radio Horizon (FM VHF/UHF)
            </h3>
          </div>
          <span className="font-mono-tech text-[11px] text-slate-400">K = 4/3 (1.333)</span>
        </div>

        <StatusBanner result={fmResult} />

        {/* Signal Strength Gauge */}
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">ระดับสัญญาณรับ (Rx Power)</span>
            <span className="font-mono-tech font-bold text-slate-100">
              {fmResult.rxPowerDbm.toFixed(1)} dBm{' '}
              <span className="text-slate-400">
                (Sensitivity {rx.rxSensitivityDbm} dBm)
              </span>
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${barPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between font-mono-tech text-[10px] text-slate-500">
            <span>-130 dBm (อ่อนมาก)</span>
            <span>Fade Margin: {fmResult.fadeMarginDb >= 0 ? '+' : ''}{fmResult.fadeMarginDb.toFixed(1)} dB</span>
            <span>-50 dBm (แรงมาก)</span>
          </div>
        </div>

        {/* Detailed Metrics Grid */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
            <div className="mb-2 font-semibold text-emerald-300">ด้านส่ง & สายอากาศ (Tx / Rx)</div>
            <div className="font-mono-tech space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">กำลังส่ง Tx ({tx.powerW} W):</span>
                <span className="text-slate-100">+{fmResult.txPowerDbm.toFixed(1)} dBm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">เกนสายอากาศ Tx ({txAntenna.shortName}):</span>
                <span className="text-emerald-300">+{txAntenna.gainDbi} dBi</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">สายนำสัญญาณ Tx / Rx:</span>
                <span className="text-rose-300">
                  -{tx.cableLossDb} / -{rx.cableLossDb} dB
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">กำลังออกอากาศ (EIRP):</span>
                <span className="font-semibold text-cyan-300">+{fmResult.eirpDbm.toFixed(1)} dBm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">เกนสายอากาศ Rx ({rxAntenna.shortName}):</span>
                <span className="text-emerald-300">+{rxAntenna.gainDbi} dBi</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
            <div className="mb-2 font-semibold text-sky-300">เส้นทางคลื่น & ขอบฟ้าวิทยุ</div>
            <div className="font-mono-tech space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Free Space Path Loss (FSPL):</span>
                <span className="text-slate-100">{fmResult.fsplDb.toFixed(1)} dB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Knife-Edge Diffraction Loss:</span>
                <span
                  className={
                    fmResult.diffractionLossDb > 0 ? 'font-semibold text-rose-300' : 'text-slate-300'
                  }
                >
                  {fmResult.diffractionLossDb.toFixed(1)} dB
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Radio Horizon (ความสูงเสา):</span>
                <span className="text-cyan-300">{fmResult.radioHorizonAntKm.toFixed(1)} กม.</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Radio Horizon (รวมภูมิประเทศ):</span>
                <span className="text-cyan-200">{fmResult.radioHorizonEffectiveKm.toFixed(1)} กม.</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">รัศมี 1st Fresnel สูงสุด / Bulge:</span>
                <span className="text-slate-200">
                  {fmResult.maxR1M.toFixed(1)} ม. / {fmResult.maxBulgeM.toFixed(1)} ม.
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
      <div className="space-y-4 rounded-xl border border-slate-800/90 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              ผลวิเคราะห์คลื่นวิทยุ AM (HF / NVIS / Skywave ประเทศไทย)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onApplyRecommendedFreq(amResult.fotMHz)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            ใช้ความถี่ FOT แนะนำ ({amResult.fotMHz.toFixed(2)} MHz)
          </button>
        </div>

        <StatusBanner result={amResult} />

        {/* Key HF Frequency Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-sky-500/30 bg-sky-950/20 p-2.5">
            <div className="text-[11px] text-sky-300">LUF (ต่ำสุด)</div>
            <div className="font-mono-tech mt-0.5 text-lg font-bold text-slate-100">
              {amResult.lufMHz.toFixed(2)} <span className="text-xs font-normal text-slate-400">MHz</span>
            </div>
            <div className="text-[10px] text-slate-400">ขีดจำกัดการดูดกลืนชั้น D</div>
          </div>

          <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/30 p-2.5">
            <div className="text-[11px] font-semibold text-emerald-300">FOT (แนะนำใช้งาน)</div>
            <div className="font-mono-tech mt-0.5 text-lg font-bold text-emerald-300">
              {amResult.fotMHz.toFixed(2)} <span className="text-xs font-normal text-emerald-200/70">MHz</span>
            </div>
            <div className="text-[10px] text-emerald-200/75">ความเสถียร 90% (85% MUF)</div>
          </div>

          <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-2.5">
            <div className="text-[11px] text-rose-300">MUF (สูงสุด)</div>
            <div className="font-mono-tech mt-0.5 text-lg font-bold text-slate-100">
              {amResult.mufMHz.toFixed(2)} <span className="text-xs font-normal text-slate-400">MHz</span>
            </div>
            <div className="text-[10px] text-slate-400">เกินนี้คลื่นทะลุอวกาศ</div>
          </div>

          <div className="rounded-lg border border-violet-500/30 bg-violet-950/20 p-2.5">
            <div className="text-[11px] text-violet-300">foF2 (วิกฤต NVIS)</div>
            <div className="font-mono-tech mt-0.5 text-lg font-bold text-slate-100">
              {amResult.foF2.toFixed(2)} <span className="text-xs font-normal text-slate-400">MHz</span>
            </div>
            <div className="text-[10px] text-slate-400">ยิงแนวดิ่งไม่มี Skip Zone</div>
          </div>
        </div>

        {/* Geometry & Skip Zone Details */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
            <div className="mb-2 font-semibold text-cyan-300">เรขาคณิตคลื่น & โหมดการแพร่กระจาย</div>
            <div className="font-mono-tech space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">โหมดคลื่นที่ประเมิน:</span>
                <span className="font-semibold text-sky-300">{amResult.waveModeThai}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">มุมยิง / ตกกระทบ (Takeoff):</span>
                <span className="text-slate-100">{amResult.takeoffAngleDeg.toFixed(1)}°</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ความสูงชั้น F2 เสมือน:</span>
                <span className="text-slate-100">{amResult.hvKm} กม. ({amResult.hops} Hop)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ระยะทางตามแนวคลื่น (Slant):</span>
                <span className="text-slate-200">{amResult.slantPathKm.toFixed(1)} กม.</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
            <div className="mb-2 font-semibold text-amber-300">การประเมิน Skip Zone & กำลังสัญญาณ</div>
            <div className="font-mono-tech space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">รัศมีคลื่นผิวดิน (Ground Wave):</span>
                <span className="text-emerald-300">0 – {amResult.groundWaveKm} กม.</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ระยะ Skip Distance:</span>
                <span className={amResult.hasSkipZone ? 'font-semibold text-rose-300' : 'text-emerald-300'}>
                  {amResult.isPenetratingAll
                    ? 'ทะลุชั้นบรรยากาศทั้งหมด'
                    : amResult.skipDistanceKm
                      ? `${amResult.skipDistanceKm} กม.`
                      : 'ไม่มี Skip Zone (0 กม.)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">สถานะ Rx ({distanceKm.toFixed(1)} กม.):</span>
                <span className={amResult.isRxInSkipZone ? 'font-bold text-rose-400' : 'text-emerald-300'}>
                  {amResult.isRxInSkipZone ? 'อยู่ในเขต Skip Zone!' : 'พ้นเขต Skip Zone'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">เกนสายอากาศตามมุมยิง (Tx/Rx):</span>
                <span className="text-slate-200">
                  {amResult.txEffGain >= 0 ? '+' : ''}{amResult.txEffGain} / {amResult.rxEffGain >= 0 ? '+' : ''}{amResult.rxEffGain} dBi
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
