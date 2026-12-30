import { useEffect } from 'react';
import { FileSpreadsheet, X, Radio, Clock, ShieldCheck } from 'lucide-react';
import TacticalHudCard from './TacticalHudCard';

export const DEFAULT_CEOI = {
  missionName: '',
  unitName: '',
  netName: 'ข่ายบังคับบัญชาหลัก (Command Net)',
  altFreqMHz: '',
  emergencyFreqMHz: '',
  toneCode: '',
  checkInSchedule: 'ทุกต้นชั่วโมง (0600, 1200, 1800 น.)',
  authNote: '',
  callsigns: {}, // { [stationId]: 'อินทรี 1' }
};

export default function CeoiModal({
  isOpen,
  onClose,
  ceoi,
  onChange,
  stations,
  freqMHz,
  mode,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateField = (key, val) => onChange({ ...ceoi, [key]: val });
  const updateCallsign = (stationId, val) =>
    onChange({
      ...ceoi,
      callsigns: { ...(ceoi.callsigns || {}), [stationId]: val },
    });

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="แผนความถี่และนามเรียกขาน CEOI"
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
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-100 sm:text-base">
                  แผนความถี่และนามเรียกขาน (CEOI / SOI)
                </h2>
                <p className="font-mono text-[10px] tracking-wider text-emerald-400/80">
                  ข้อมูลนี้จะถูกพิมพ์ลงในเอกสารรายงาน PDF และส่งออก CSV อัตโนมัติ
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

          {/* Body */}
          <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 text-xs sm:px-5">
            {/* Mission & Unit */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-emerald-400/85">
                  ชื่อภารกิจ / แผนปฏิบัติการ
                </label>
                <input
                  type="text"
                  value={ceoi.missionName}
                  onChange={(e) => updateField('missionName', e.target.value)}
                  placeholder="เช่น ภารกิจลาดตระเวนชายแดนตะวันออก"
                  className="w-full rounded border border-emerald-500/30 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-emerald-400/85">
                  หน่วยรับผิดชอบ / ชุดปฏิบัติการ
                </label>
                <input
                  type="text"
                  value={ceoi.unitName}
                  onChange={(e) => updateField('unitName', e.target.value)}
                  placeholder="เช่น ร้อย.ส. / กองพันเฉพาะกิจ..."
                  className="w-full rounded border border-emerald-500/30 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            {/* Frequency Plan */}
            <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Radio className="h-3.5 w-3.5" />
                แผนความถี่ (Frequency Plan • โหมด {mode})
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-0.5 block text-[10.5px] text-slate-400">ชื่อข่ายสื่อสาร (Net Name)</label>
                  <input
                    type="text"
                    value={ceoi.netName}
                    onChange={(e) => updateField('netName', e.target.value)}
                    className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10.5px] text-emerald-300">
                    ความถี่หลัก (Primary — ซิงค์อัตโนมัติ)
                  </label>
                  <div className="font-mono rounded border border-emerald-400/40 bg-emerald-950/35 px-2.5 py-1.5 text-xs font-bold tracking-wider text-emerald-300">
                    {freqMHz.toFixed(3)} MHz ({mode})
                  </div>
                </div>
                <div>
                  <label className="mb-0.5 block text-[10.5px] text-slate-400">
                    ความถี่รอง (Alternate MHz)
                  </label>
                  <input
                    type="text"
                    value={ceoi.altFreqMHz}
                    onChange={(e) => updateField('altFreqMHz', e.target.value)}
                    placeholder={mode === 'FM' ? 'เช่น 155.250 MHz' : 'เช่น 5.350 MHz (กลางคืน)'}
                    className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1.5 text-xs tracking-wider text-slate-100 outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10.5px] text-slate-400">
                    ความถี่ฉุกเฉิน / สำรอง (Emergency MHz)
                  </label>
                  <input
                    type="text"
                    value={ceoi.emergencyFreqMHz}
                    onChange={(e) => updateField('emergencyFreqMHz', e.target.value)}
                    placeholder={mode === 'FM' ? 'เช่น 145.000 MHz' : 'เช่น 3.850 MHz'}
                    className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1.5 text-xs tracking-wider text-slate-100 outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10.5px] text-slate-400">
                    โทน CTCSS / DCS หรือ รหัสช่อง
                  </label>
                  <input
                    type="text"
                    value={ceoi.toneCode}
                    onChange={(e) => updateField('toneCode', e.target.value)}
                    placeholder="เช่น Tone 100.0 Hz / CH-04 / Plain"
                    className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="mb-0.5 flex items-center gap-1 text-[10.5px] text-slate-400">
                    <Clock className="h-3 w-3 text-emerald-400" />
                    ตารางเวลาเรียกขาน (Check-in)
                  </label>
                  <input
                    type="text"
                    value={ceoi.checkInSchedule}
                    onChange={(e) => updateField('checkInSchedule', e.target.value)}
                    className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            </div>

            {/* Station Callsigns Table */}
            <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                ตารางนามเรียกขาน (Callsign Table • {stations.length} สถานี)
              </div>
              {stations.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  ยังไม่มีสถานีบนแผนที่ — เมื่อปักหมุดสถานีแล้วจะสามารถกำหนดนามเรียกขานของแต่ละสถานีได้ที่นี่
                </p>
              ) : (
                <div className="space-y-1.5">
                  {stations.map((st) => (
                    <div key={st.id} className="grid grid-cols-12 items-center gap-2">
                      <div className="col-span-5 truncate text-slate-200">
                        <span className="font-mono mr-1.5 rounded bg-emerald-500/15 px-1 py-0.5 text-[9.5px] font-bold text-emerald-300 uppercase">
                          {st.role}
                        </span>
                        {st.name}
                      </div>
                      <div className="col-span-7">
                        <input
                          type="text"
                          value={ceoi.callsigns?.[st.id] || ''}
                          onChange={(e) => updateCallsign(st.id, e.target.value)}
                          placeholder={
                            st.role === 'tx'
                              ? 'เช่น อินทรี 0 (แม่ข่าย)'
                              : st.role === 'relay'
                                ? 'เช่น อินทรี รีเลย์'
                                : 'เช่น อินทรี 1 / ชุด ลว.1'
                          }
                          className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1 text-xs text-emerald-300 outline-none focus:border-emerald-400"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes / Authentication */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-emerald-400/85">
                คำสั่งปฏิบัติ / การพิสูจน์ฝ่าย / หมายเหตุเพิ่มเติม
              </label>
              <textarea
                rows={2}
                value={ceoi.authNote}
                onChange={(e) => updateField('authNote', e.target.value)}
                placeholder="เช่น หากขาดการติดต่อเกิน 30 นาที ให้สลับไปความถี่รองทันที และรายงานพิกัด MGRS ทุกครั้ง"
                className="w-full rounded border border-emerald-500/30 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-emerald-500/20 bg-black/45 px-4 py-2.5">
            <span className="text-[11px] text-slate-400">
              บันทึกอัตโนมัติ — พร้อมแสดงในรายงาน PDF & CSV
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-emerald-400/60 bg-emerald-500/20 px-4 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
            >
              เรียบร้อย
            </button>
          </div>
        </TacticalHudCard>
      </div>
    </div>
  );
}
