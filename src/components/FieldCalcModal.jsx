import { useEffect, useState, useMemo } from 'react';
import { Wrench, X, Antenna, Cable, BatteryCharging, Check } from 'lucide-react';
import TacticalHudCard from './TacticalHudCard';

// Coaxial cable attenuation models (dB per 100m: k1 * sqrt(f_MHz) + k2 * f_MHz)
const COAX_TYPES = [
  { id: 'rg174', name: 'RG-174 (สายเล็กพกพา)', k1: 2.8, k2: 0.015 },
  { id: 'rg58', name: 'RG-58 (สายสนามมาตรฐาน)', k1: 1.55, k2: 0.008 },
  { id: 'rg213', name: 'RG-213 / RG-8 (สายสถานี)', k1: 0.68, k2: 0.0045 },
  { id: 'lmr400', name: 'LMR-400 (Low-Loss แม่ข่าย)', k1: 0.39, k2: 0.0022 },
];

export function computeCoaxLossDb(coaxId, lengthM, freqMHz) {
  const c = COAX_TYPES.find((x) => x.id === coaxId) || COAX_TYPES[1];
  const f = Math.max(1, Number(freqMHz) || 1);
  const len = Math.max(0, Number(lengthM) || 0);
  const dbPer100m = c.k1 * Math.sqrt(f) + c.k2 * f;
  // Add ~0.3 dB connector loss (2 connectors)
  return Number(((dbPer100m * len) / 100 + (len > 0 ? 0.3 : 0)).toFixed(2));
}

export function computeBatteryEndurance({
  voltageV,
  capacityAh,
  txPowerW,
  mode,
  txPct,
  rxPct,
  missionHours,
}) {
  const safeV = Math.max(3, Number(voltageV) || 12);
  const safeAh = Math.max(0.5, Number(capacityAh) || 10);
  const safeW = Math.max(0.5, Number(txPowerW) || 20);
  const safeTx = Math.max(0, Math.min(100, Number(txPct) || 0));
  const safeRx = Math.max(0, Math.min(100 - safeTx, Number(rxPct) || 0));
  const standbyPct = Math.max(0, 100 - safeTx - safeRx);

  // Typical RF PA efficiency: ~50% FM, ~40% AM/SSB peak-avg
  const paEff = mode === 'AM' ? 0.42 : 0.5;
  const txDrawW = safeW / paEff + 4; // PA + logic overhead
  const rxDrawW = 5.5;
  const standbyDrawW = 1.8;

  const avgDrawW =
    (txDrawW * safeTx + rxDrawW * safeRx + standbyDrawW * standbyPct) / 100;
  const avgCurrentA = avgDrawW / safeV;

  // Usable battery capacity ~85% (LiFePO4/Li-Ion tactical pack)
  const usableWh = safeV * safeAh * 0.85;
  const runtimeHours = usableWh / Math.max(0.5, avgDrawW);
  const packsNeeded = Math.max(1, Math.ceil((Number(missionHours) || 24) / runtimeHours));

  return {
    standbyPct,
    txCurrentA: Number((txDrawW / safeV).toFixed(2)),
    avgCurrentA: Number(avgCurrentA.toFixed(2)),
    avgDrawW: Number(avgDrawW.toFixed(1)),
    usableWh: Number(usableWh.toFixed(1)),
    runtimeHours: Number(runtimeHours.toFixed(1)),
    packsNeeded,
  };
}

export default function FieldCalcModal({
  isOpen,
  onClose,
  freqMHz,
  mode,
  defaultTxPowerW = 50,
  onApplyCableLoss,
}) {
  const [tab, setTab] = useState('antenna'); // 'antenna' | 'battery'
  const [calcFreq, setCalcFreq] = useState(freqMHz);
  const [coaxId, setCoaxId] = useState('rg58');
  const [coaxLengthM, setCoaxLengthM] = useState(15);
  const [appliedLoss, setAppliedLoss] = useState(false);

  // Battery state
  const [voltageV, setVoltageV] = useState(12.8);
  const [capacityAh, setCapacityAh] = useState(12);
  const [txPowerW, setTxPowerW] = useState(defaultTxPowerW);
  const [txPct, setTxPct] = useState(10);
  const [rxPct, setRxPct] = useState(20);
  const [missionHours, setMissionHours] = useState(24);

  useEffect(() => {
    if (isOpen) {
      setCalcFreq(freqMHz);
      setTxPowerW(defaultTxPowerW);
    }
  }, [isOpen, freqMHz, defaultTxPowerW]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const antennaMetrics = useMemo(() => {
    const f = Math.max(1, Number(calcFreq) || 1);
    const wavelengthM = 299.792 / f;
    // Standard 0.95 velocity factor cut formulas
    const dipoleTotalM = 142.5 / f;
    const dipoleLegM = dipoleTotalM / 2;
    const quarterWaveM = 71.25 / f;
    const radialM = quarterWaveM * 1.05;
    const nvisMinH = wavelengthM * 0.15;
    const nvisMaxH = wavelengthM * 0.25;
    return {
      wavelengthM,
      dipoleTotalM,
      dipoleLegM,
      quarterWaveM,
      radialM,
      nvisMinH,
      nvisMaxH,
    };
  }, [calcFreq]);

  const coaxLossDb = useMemo(
    () => computeCoaxLossDb(coaxId, coaxLengthM, calcFreq),
    [coaxId, coaxLengthM, calcFreq]
  );

  const powerRemainingPct = Math.round(Math.pow(10, -coaxLossDb / 10) * 100);

  const battery = useMemo(
    () =>
      computeBatteryEndurance({
        voltageV,
        capacityAh,
        txPowerW,
        mode,
        txPct,
        rxPct,
        missionHours,
      }),
    [voltageV, capacityAh, txPowerW, mode, txPct, rxPct, missionHours]
  );

  if (!isOpen) return null;

  const handleApplyLoss = () => {
    onApplyCableLoss(coaxLossDb);
    setAppliedLoss(true);
    setTimeout(() => setAppliedLoss(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="เครื่องคำนวณสายอากาศ สายนำสัญญาณ และแบตเตอรี่"
    >
      <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <TacticalHudCard
          className="flex max-h-[86dvh] flex-col overflow-hidden bg-[#0a120d]/95"
          bracketSize="h-3.5 w-3.5"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-emerald-500/25 bg-black/45 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded border border-emerald-400/50 bg-emerald-500/15 text-emerald-400">
                <Wrench className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-100 sm:text-base">
                  เครื่องมือคำนวณภาคสนาม (RF Field Toolkit)
                </h2>
                <p className="font-mono text-[10px] tracking-wider text-emerald-400/80">
                  ตัดความยาวสายอากาศ • คำนวณ Cable Loss • วางแผนแบตเตอรี่ภารกิจ
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-emerald-500/30 bg-black/40 text-slate-300 hover:border-emerald-400 hover:text-emerald-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1.5 border-b border-emerald-500/20 bg-black/30 px-4 py-2">
            <button
              type="button"
              onClick={() => setTab('antenna')}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1 text-xs font-semibold transition ${
                tab === 'antenna'
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                  : 'border-emerald-500/15 bg-black/30 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Antenna className="h-3.5 w-3.5" />
              สายอากาศ & สายนำสัญญาณ
            </button>
            <button
              type="button"
              onClick={() => setTab('battery')}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1 text-xs font-semibold transition ${
                tab === 'battery'
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                  : 'border-emerald-500/15 bg-black/30 text-slate-400 hover:text-slate-200'
              }`}
            >
              <BatteryCharging className="h-3.5 w-3.5" />
              แบตเตอรี่ภารกิจ
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-xs sm:px-5">
            {tab === 'antenna' && (
              <>
                {/* Frequency Input */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                  <div>
                    <div className="font-semibold text-emerald-400">ความถี่ที่ต้องการคำนวณ (MHz)</div>
                    <div className="font-mono text-[10.5px] text-slate-400">
                      ความยาวคลื่น λ = {antennaMetrics.wavelengthM.toFixed(2)} ม.
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.05"
                      min="1"
                      max="3000"
                      value={calcFreq}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v > 0) setCalcFreq(v);
                      }}
                      className="font-mono w-28 rounded border border-emerald-400/50 bg-[#060c08] px-2.5 py-1.5 text-right text-sm font-bold tracking-wider text-emerald-300 outline-none"
                    />
                    <span className="font-mono text-xs text-slate-300">MHz</span>
                  </div>
                </div>

                {/* Antenna Cut Dimensions Grid */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                    <div className="mb-1.5 font-bold text-emerald-300">
                      Dipole / NVIS Inverted-V (Half-Wave)
                    </div>
                    <div className="font-mono space-y-1 text-[11px] tracking-wider">
                      <div className="flex justify-between">
                        <span className="text-slate-400">ความยาวแขนแต่ละข้าง (L/2):</span>
                        <span className="font-bold text-emerald-400">
                          {antennaMetrics.dipoleLegM >= 1
                            ? `${antennaMetrics.dipoleLegM.toFixed(2)} ม.`
                            : `${(antennaMetrics.dipoleLegM * 100).toFixed(1)} ซม.`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">ความยาวรวมทั้งหมด:</span>
                        <span className="text-slate-100">
                          {antennaMetrics.dipoleTotalM >= 1
                            ? `${antennaMetrics.dipoleTotalM.toFixed(2)} ม.`
                            : `${(antennaMetrics.dipoleTotalM * 100).toFixed(1)} ซม.`}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-emerald-500/15 pt-1">
                        <span className="text-slate-400">ความสูงเสา NVIS (0.15–0.25λ):</span>
                        <span className="text-teal-300">
                          {antennaMetrics.nvisMinH.toFixed(1)}–{antennaMetrics.nvisMaxH.toFixed(1)} ม.
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                    <div className="mb-1.5 font-bold text-amber-300">
                      1/4λ Whip / Ground Plane (VHF/UHF)
                    </div>
                    <div className="font-mono space-y-1 text-[11px] tracking-wider">
                      <div className="flex justify-between">
                        <span className="text-slate-400">ความยาววิปแนวตั้ง (1/4λ):</span>
                        <span className="font-bold text-amber-300">
                          {antennaMetrics.quarterWaveM >= 1
                            ? `${antennaMetrics.quarterWaveM.toFixed(2)} ม.`
                            : `${(antennaMetrics.quarterWaveM * 100).toFixed(1)} ซม.`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">ความยาวก้านกราวด์ (+5%):</span>
                        <span className="text-slate-100">
                          {antennaMetrics.radialM >= 1
                            ? `${antennaMetrics.radialM.toFixed(2)} ม.`
                            : `${(antennaMetrics.radialM * 100).toFixed(1)} ซม.`}
                        </span>
                      </div>
                      <div className="border-t border-emerald-500/15 pt-1 text-[10px] text-slate-400">
                        กางก้านกราวด์เอียงลง 45° เพื่อให้ได้อิมพีแดนซ์ ~50 Ω
                      </div>
                    </div>
                  </div>
                </div>

                {/* Coax Cable Loss Calculator */}
                <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                  <div className="mb-2 flex items-center gap-1.5 font-bold text-emerald-400">
                    <Cable className="h-4 w-4" />
                    คำนวณความสูญเสียสายนำสัญญาณ (Coax Cable Loss)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-0.5 block text-[10px] text-slate-400">ชนิดสายนำสัญญาณ</label>
                      <select
                        value={coaxId}
                        onChange={(e) => setCoaxId(e.target.value)}
                        className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                      >
                        {COAX_TYPES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-400">ความยาวสาย (เมตร)</label>
                      <input
                        type="number"
                        min="0"
                        max="300"
                        step="1"
                        value={coaxLengthM}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v) && v >= 0) setCoaxLengthM(v);
                        }}
                        className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/20 bg-[#060c08] px-3 py-2">
                    <div className="font-mono text-xs tracking-wider">
                      <span className="text-slate-400">ค่าสูญเสียรวมหัวต่อ: </span>
                      <span className="text-base font-bold text-amber-300">{coaxLossDb.toFixed(2)} dB</span>
                      <span className="ml-2 text-[11px] text-slate-400">
                        (กำลังส่งออกถึงสายอากาศ ~{powerRemainingPct}%)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyLoss}
                      className="inline-flex items-center gap-1 rounded border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      {appliedLoss ? <Check className="h-3.5 w-3.5" /> : null}
                      {appliedLoss ? 'นำไปใช้กับทุกสถานีแล้ว' : 'ใช้ค่า Loss นี้กับทุกสถานี'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {tab === 'battery' && (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[10.5px] text-emerald-400/85">แรงดันแบต (Volt)</label>
                    <select
                      value={voltageV}
                      onChange={(e) => setVoltageV(parseFloat(e.target.value))}
                      className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none"
                    >
                      <option value={7.4}>7.4V (Handheld 2S)</option>
                      <option value={12.8}>12.8V (LiFePO4 / 12V)</option>
                      <option value={14.8}>14.8V (Li-Ion 4S)</option>
                      <option value={24}>24V (Manpack / รถทหาร)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-emerald-400/85">ความจุแบต (Ah)</label>
                    <input
                      type="number"
                      min="1"
                      max="300"
                      step="1"
                      value={capacityAh}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v > 0) setCapacityAh(v);
                      }}
                      className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-emerald-400/85">กำลังส่ง (Watt)</label>
                    <input
                      type="number"
                      min="1"
                      max="500"
                      step="1"
                      value={txPowerW}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v > 0) setTxPowerW(v);
                      }}
                      className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-emerald-300 outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-slate-400">สัดส่วนกดส่ง Tx (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={txPct}
                      onChange={(e) => setTxPct(Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))}
                      className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-slate-400">สัดส่วนรับเสียง Rx (%)</label>
                    <input
                      type="number"
                      min="0"
                      max={100 - txPct}
                      value={rxPct}
                      onChange={(e) =>
                        setRxPct(Math.max(0, Math.min(100 - txPct, parseInt(e.target.value, 10) || 0)))
                      }
                      className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-emerald-400/85">ระยะเวลาภารกิจ (ชม.)</label>
                    <select
                      value={missionHours}
                      onChange={(e) => setMissionHours(parseInt(e.target.value, 10))}
                      className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-xs text-slate-100 outline-none"
                    >
                      <option value={12}>12 ชม.</option>
                      <option value={24}>24 ชม. (1 วัน)</option>
                      <option value={48}>48 ชม. (2 วัน)</option>
                      <option value={72}>72 ชม. (3 วัน)</option>
                      <option value={168}>168 ชม. (7 วัน)</option>
                    </select>
                  </div>
                </div>

                {/* Result Cards */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-emerald-400/45 bg-emerald-950/30 p-3 text-center">
                    <div className="text-[10.5px] text-emerald-300">ใช้งานได้ต่อ 1 ก้อน</div>
                    <div className="font-mono mt-1 text-2xl font-bold text-emerald-400">
                      {battery.runtimeHours} <span className="text-xs font-normal">ชม.</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      พลังงานใช้ได้ ~{battery.usableWh} Wh
                    </div>
                  </div>

                  <div className="rounded-lg border border-amber-400/45 bg-amber-950/25 p-3 text-center">
                    <div className="text-[10.5px] text-amber-300">ต้องเตรียมแบต ({missionHours} ชม.)</div>
                    <div className="font-mono mt-1 text-2xl font-bold text-amber-300">
                      {battery.packsNeeded} <span className="text-xs font-normal">ก้อน</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      Duty {txPct}% Tx / {rxPct}% Rx / {battery.standbyPct}% Stby
                    </div>
                  </div>

                  <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3 text-center">
                    <div className="text-[10.5px] text-slate-300">กระแสกินไฟเฉลี่ย / ตอนส่ง</div>
                    <div className="font-mono mt-1 text-xl font-bold text-slate-100">
                      {battery.avgCurrentA} A
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      ตอนกดส่ง Tx: {battery.txCurrentA} A ({battery.avgDrawW} W เฉลี่ย)
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end border-t border-emerald-500/20 bg-black/45 px-4 py-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-emerald-400/60 bg-emerald-500/20 px-4 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
            >
              ปิดเครื่องมือ
            </button>
          </div>
        </TacticalHudCard>
      </div>
    </div>
  );
}
