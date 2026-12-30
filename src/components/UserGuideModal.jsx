import { useEffect, useState } from 'react';
import {
  BookOpen,
  X,
  Compass,
  Mountain,
  Waves,
  MapPin,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Crosshair,
} from 'lucide-react';
import TacticalHudCard from './TacticalHudCard';

const GUIDE_TABS = [
  { id: 'quickstart', label: 'เริ่มต้นใช้งาน', Icon: Compass },
  { id: 'fm', label: 'โหมด FM (VHF/UHF)', Icon: Mountain },
  { id: 'am', label: 'โหมด AM (HF/NVIS)', Icon: Waves },
  { id: 'mgrs_report', label: 'MGRS & รายงาน', Icon: MapPin },
];

export default function UserGuideModal({ isOpen, onClose, currentMode }) {
  const [activeTab, setActiveTab] = useState('quickstart');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="คู่มือการใช้งานระบบ CommPlan TH"
    >
      <div
        className="w-full max-w-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <TacticalHudCard
          className="flex max-h-[86vh] flex-col overflow-hidden bg-[#0a120d]/92"
          bracketSize="h-3.5 w-3.5"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between gap-3 border-b border-emerald-500/25 bg-black/45 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded border border-emerald-400/50 bg-emerald-500/15 text-emerald-400">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold tracking-wide text-slate-100 sm:text-base">
                  คู่มือการใช้งาน CommPlan TH
                </h2>
                <p className="font-mono text-[10px] tracking-wider text-emerald-400/80">
                  TACTICAL RF PLANNING FIELD MANUAL • ACTIVE MODE: {currentMode}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-emerald-500/30 bg-black/40 text-slate-300 transition hover:border-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300"
              title="ปิดคู่มือ (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Guide Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-emerald-500/20 bg-black/30 px-4 py-2">
            {GUIDE_TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition ${
                  activeTab === id
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                    : 'border-emerald-500/15 bg-black/30 text-slate-400 hover:border-emerald-500/40 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-xs leading-relaxed text-slate-200 sm:px-5">
            {activeTab === 'quickstart' && (
              <>
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-3">
                  <div className="mb-1 text-sm font-bold text-emerald-400">
                    4 ขั้นตอนวางแผนการติดต่อสื่อสารอย่างรวดเร็ว
                  </div>
                  <ol className="list-decimal space-y-1.5 pl-4 text-slate-200">
                    <li>
                      <strong className="text-slate-100">เปิดแผนที่โล่งพร้อมวางสถานีเอง</strong>{' '}
                      เมื่อเปิดโปรแกรมทุกอย่างจะโล่งสะอาด เลือกโหมด{' '}
                      <span className="font-mono text-emerald-300">FM (VHF/UHF)</span> หรือ{' '}
                      <span className="font-mono text-emerald-300">AM (HF/NVIS)</span> ที่แถบด้านบน
                    </li>
                    <li>
                      <strong className="text-slate-100">เพิ่มสถานีแม่ข่าย (Tx) และลูกข่าย (Rx) ได้ไม่จำกัด</strong>{' '}
                      กดปุ่ม <span className="font-semibold text-emerald-300">+ แม่ข่าย Tx</span>,{' '}
                      <span className="font-semibold text-amber-300">+ ลูกข่าย Rx</span> หรือ{' '}
                      <span className="font-semibold text-cyan-300">+ รีเลย์ RLY</span> แล้วคลิกจิ้มลงบนแผนที่
                      (หรือค้นหาชื่อสถานที่ในช่องค้นหาด้านขวา)
                    </li>
                    <li>
                      <strong className="text-slate-100">ปรับตั้งค่าเฉพาะสถานีที่ต้องการ</strong>{' '}
                      คลิกที่ชื่อสถานีในรายการด้านซ้ายเพื่อขยายแก้ชื่อ สัญลักษณ์ทหาร พิกัด MGRS{' '}
                      <strong>กำลังส่ง (Watt)</strong>, <strong>รูปแบบสายอากาศ</strong> และความสูงเสา
                      หรือลากหมุดบนแผนที่ได้ทันที
                    </li>
                    <li>
                      <strong className="text-slate-100">ดูสรุปโครงข่ายและพิมพ์รายงานพร้อมแผนที่</strong>{' '}
                      ดูกราฟหน้าตัดภูมิประเทศ / HF 24 ชม. แยกแต่ละลูกข่าย และกด{' '}
                      <span className="font-mono text-emerald-300">พิมพ์ PDF</span> (มีแผนที่จริง + กราฟครบ) หรือเลือกส่งออก{' '}
                      <span className="font-mono text-emerald-300">CSV / KML / แชร์ลิงก์</span> ในเมนู <strong>เพิ่มเติม</strong>
                    </li>
                  </ol>
                </div>

                {/* Status Color Legend */}
                <div>
                  <h3 className="mb-2 text-xs font-bold tracking-wider text-emerald-400 uppercase">
                    ความหมายของสีสถานะการสื่อสาร (Link Status)
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/25 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        ติดต่อได้ชัดเจน
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">
                        แนวสายตาและเขต Fresnel 60% ปลอดโปร่ง มี Fade Margin เพียงพอ หรือความถี่ HF อยู่ในช่วง LUF–MUF
                      </p>
                    </div>
                    <div className="rounded-lg border border-amber-400/35 bg-amber-950/25 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-amber-400">
                        <AlertTriangle className="h-4 w-4" />
                        สัญญาณอ่อน
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">
                        ภูมิประเทศกินเข้าเขต Fresnel 60%, Fade Margin ต่ำ, ความถี่ต่ำกว่า LUF หรือสายอากาศไม่เหมาะกับมุมยิง
                      </p>
                    </div>
                    <div className="rounded-lg border border-red-500/40 bg-red-950/25 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-red-400">
                        <XCircle className="h-4 w-4" />
                        ติดภูเขา / Skip Zone
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">
                        เส้น LOS ตัดผ่านภูเขาหรือความโค้งโลก หรือในโหมด AM ความถี่สูงเกินไปจนเกิดโซนอับสัญญาณ (Skip Zone)
                      </p>
                    </div>
                  </div>
                </div>

                {/* HUD Controls Tips */}
                <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                  <h3 className="mb-1.5 text-xs font-bold text-emerald-400">
                    การควบคุมแผง HUD แบบเต็มหน้าจอ
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-[11.5px] text-slate-300">
                    <li>
                      สามารถเลือก <strong>สัญลักษณ์ทางทหาร (MIL-STD-2525D / APP-6D)</strong> ได้ 6 แบบ (บก.สื่อสาร, หน่วยสื่อสาร, ทวนสัญญาณ, ลาดตระเวน/ทหารราบ, รถสื่อสาร, หอเสาวิทยุ) พร้อม <strong>ระดับหน่วย (หมู่–กองพลน้อย)</strong> และสลับธีมสี <strong>NATO (ฟ้าฝ่ายเรา)</strong> หรือ <strong>HUD (เขียว)</strong> ได้จากปุ่มด้านขวาแผนที่
                    </li>
                    <li>
                      รองรับทุกอุปกรณ์: บน <strong>มือถือ</strong> มีแถบนำทางด้านล่าง 4 ปุ่ม (แผนที่ / สถานี / กราฟ / ปักหมุด) เปิดทีละแผงไม่บังจอ ส่วน <strong>แท็บเล็ต/คอมพิวเตอร์</strong> พับเก็บแผงได้อิสระทุกส่วน
                    </li>
                    <li>
                      สามารถเลือก <strong>สถานการณ์จำลองในไทย 5 เส้นทาง</strong> จากเมนูด้านบนเพื่อดูตัวอย่างเคสชัดเจน, ติดภูเขา, NVIS และ Skip Zone ได้ทันที
                    </li>
                  </ul>
                </div>
              </>
            )}

            {activeTab === 'fm' && (
              <>
                <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                  <h3 className="mb-1.5 text-sm font-bold text-emerald-400">
                    วิธีอ่านกราฟหน้าตัดภูมิประเทศ (Elevation Profile 50 จุด)
                  </h3>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-200">
                    <li>
                      • <strong className="text-amber-300">พื้นที่ภูเขาสีน้ำตาลดิน:</strong>{' '}
                      ความสูงภูมิประเทศจริงรวมกับความโค้งนูนของโลก (ค่าหักเหบรรยากาศมาตรฐาน <span className="font-mono">K = 4/3</span>)
                    </li>
                    <li>
                      • <strong className="text-emerald-400">เส้นประสีเขียวเรืองแสง (LOS):</strong>{' '}
                      แนวสายตาตรงจากปลายเสาอากาศ Tx ไปยังปลายเสาอากาศ Rx
                    </li>
                    <li>
                      • <strong className="text-sky-300">แถบสีฟ้าโปร่ง 1st Fresnel Zone (60%):</strong>{' '}
                      เขตลำคลื่นวิทยุที่ควรปลอดโปร่งอย่างน้อย 60% หากภูเขารุกล้ำเข้าไปในแถบนี้สัญญาณจะเริ่มลดทอนและมีเสียงซ่า
                    </li>
                    <li>
                      • <strong className="text-red-400">จุดสีแดง / สัญลักษณ์ ▲ บนแผนที่:</strong>{' '}
                      ระบุพิกัดสันเขาหรือจุดที่บดบังสัญญาณรุนแรงที่สุด พร้อมคำนวณค่าสูญเสียการเลี้ยวเบน (Knife-Edge Diffraction Loss)
                    </li>
                    <li>
                      • <strong className="text-emerald-300">พื้นที่คลุมสัญญาณ 360° รอบ Tx (RF Viewshed):</strong>{' '}
                      กดปุ่ม <strong>วิเคราะห์รัศมีคลุม Tx</strong> ในแผงซ้ายเพื่อสแกนภูมิประเทศ 24 ทิศทางรอบแม่ข่าย วาดพื้นที่สีเขียว (ชัดเจน) และสีอำพัน (สัญญาณอ่อน) ลงแผนที่และรายงาน PDF
                    </li>
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                    <h4 className="mb-1 text-xs font-bold text-emerald-400">
                      ระบบสำรองข้อมูลความสูงภูมิประเทศ (4 ชั้น)
                    </h4>
                    <p className="text-[11px] text-slate-300">
                      ระบบดึงความสูงจริง 50 จุดจาก <strong>Open-Meteo Copernicus DEM (30m)</strong> เป็นอันดับแรก
                      ตามด้วย <strong>Open-Elevation</strong> และ <strong>OpenTopoData SRTM30m</strong>
                      และหากใช้งานแบบออฟไลน์จะสลับสู่ <strong>โหมดจำลองภูมิประเทศประเทศไทย</strong> อัตโนมัติ
                    </p>
                  </div>

                  <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                    <h4 className="mb-1 text-xs font-bold text-amber-400">
                      แนวทางแก้ไขเมื่อขึ้นสถานะ &quot;ติดภูเขา&quot;
                    </h4>
                    <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                      <li>เพิ่มความสูงเสาอากาศ (AGL) หรือย้ายสถานีขึ้นยอดเนิน/ที่สูง</li>
                      <li>เปิดโหมด <strong>สถานีทวนสัญญาณ (Relay)</strong> แล้วลากหมุด <span className="font-mono text-cyan-300">RLY</span> ไปวางบนยอดเขาเพื่อวิเคราะห์ 2 ช่วง (Tx→RLY และ RLY→Rx)</li>
                      <li>สลับไปใช้โหมด <strong>AM (HF/NVIS)</strong> เพื่อส่งคลื่นสะท้อนชั้นบรรยากาศข้ามภูเขา</li>
                    </ul>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'am' && (
              <>
                <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                  <h3 className="mb-1.5 text-sm font-bold text-emerald-400">
                    การวางแผนความถี่ HF สำหรับละติจูดประเทศไทย (6°N–20°N)
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded border border-emerald-500/20 bg-emerald-950/20 p-2">
                      <span className="font-mono font-bold text-emerald-400">FOT (ความถี่แนะนำ)</span>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        ประมาณ 85% ของ MUF มีความเสถียรสูงสุด 90% สามารถกดปุ่ม{' '}
                        <span className="inline-flex items-center gap-0.5 text-emerald-300">
                          <Sparkles className="h-3 w-3" /> ใช้ FOT แนะนำ
                        </span>{' '}
                        เพื่อปรับความถี่อัตโนมัติได้ทันที
                      </p>
                    </div>
                    <div className="rounded border border-emerald-500/20 bg-black/30 p-2">
                      <span className="font-mono font-bold text-teal-300">foF2 (วิกฤต NVIS)</span>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        หากเลือกความถี่ ≤ foF2 คลื่นที่ยิงขึ้นเกือบแนวดิ่งจะสะท้อนกลับลงมาทั้งหมด ทำให้{' '}
                        <strong>ไม่มี Skip Zone</strong>
                      </p>
                    </div>
                    <div className="rounded border border-red-500/25 bg-red-950/20 p-2">
                      <span className="font-mono font-bold text-red-400">MUF (สูงสุด)</span>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        หากตั้งความถี่สูงกว่า MUF คลื่นจะทะลุชั้นบรรยากาศ F2 ออกสู่อวกาศ ติดต่อไม่ได้
                      </p>
                    </div>
                    <div className="rounded border border-slate-600/35 bg-black/30 p-2">
                      <span className="font-mono font-bold text-slate-200">LUF (ต่ำสุด)</span>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        หากตั้งความถี่ต่ำกว่า LUF (โดยเฉพาะช่วงกลางวัน) คลื่นจะถูกชั้นบรรยากาศ D ดูดกลืนจนสัญญาณอ่อน
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                  <h4 className="mb-1.5 text-xs font-bold text-emerald-400">
                    โหมดคลื่นและวงกลมเตือน Skip Zone บนแผนที่
                  </h4>
                  <ul className="space-y-1 text-[11.5px] text-slate-300">
                    <li>
                      • <strong className="text-emerald-300">Ground Wave (วงกลมสีเขียวประ):</strong>{' '}
                      คลื่นผิวดินระยะใกล้ (~15–60 กม. ขึ้นกับความถี่และกำลังส่ง)
                    </li>
                    <li>
                      • <strong className="text-emerald-300">NVIS (0–400 กม., มุมยิง 55°–90°):</strong>{' '}
                      เหมาะกับพื้นที่ภูเขาในไทย แนะนำใช้สายอากาศ <strong>NVIS Inverted-V (4 dBi ที่มุมสูง)</strong>{' '}
                      กลางวัน ~6–8 MHz / กลางคืน ~3–4.5 MHz
                    </li>
                    <li>
                      • <strong className="text-red-400">Skip Zone (วงแหวนสีแดงบนแผนที่):</strong>{' '}
                      ปรากฏเมื่อความถี่สูงกว่า foF2 ทำให้เกิดโซนอับสัญญาณระหว่างปลาย Ground Wave ถึงจุดตกคลื่นฟ้าจุดแรก
                      หากหมุด Rx ตกอยู่ในวงแหวนสีแดง ให้ลดความถี่ลงมาใกล้ค่า FOT หรือ ≤ foF2
                    </li>
                  </ul>
                </div>
              </>
            )}

            {activeTab === 'mgrs_report' && (
              <>
                <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-3">
                  <h3 className="mb-1.5 text-sm font-bold text-emerald-400">
                    การใช้งานพิกัดกริดทหาร (MGRS) ในประเทศไทย
                  </h3>
                  <p className="mb-2 text-[11.5px] text-slate-300">
                    ประเทศไทยครอบคลุมโซนกริดหลัก <span className="font-mono text-emerald-300">47P, 47Q</span> (ภาคเหนือ-กลาง-ใต้-ตะวันตก) และ{' '}
                    <span className="font-mono text-emerald-300">48P, 48Q</span> (ภาคตะวันออกเฉียงเหนือ-ตะวันออก)
                    สามารถพิมพ์ได้ทั้งแบบมีเว้นวรรคและติดกัน หมุดบนแผนที่จะย้ายตามทันที:
                  </p>
                  <div className="grid grid-cols-1 gap-2 font-mono text-[11px] sm:grid-cols-2">
                    <div className="rounded border border-emerald-500/20 bg-[#060c08] p-2">
                      <div className="text-slate-400">กรุงเทพฯ (อนุสาวรีย์ฯ / สนามหลวง)</div>
                      <div className="tracking-wider text-emerald-400">47P PR 62366 21280</div>
                    </div>
                    <div className="rounded border border-emerald-500/20 bg-[#060c08] p-2">
                      <div className="text-slate-400">เชียงใหม่ (ดอยสุเทพ)</div>
                      <div className="tracking-wider text-emerald-400">47Q MA 91738 79242</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                  <h4 className="mb-1.5 text-xs font-bold text-emerald-400">
                    เครื่องมือภาคสนามเพิ่มเติม (CEOI / คำนวณสายอากาศ-แบต / ดาวเทียม)
                  </h4>
                  <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                    <li>
                      <strong>แผน CEOI / SOI:</strong> กรอกชื่อภารกิจ, หน่วยรับผิดชอบ, ความถี่สำรอง/ฉุกเฉิน, โทน CTCSS/DCS, เวลารายงานตัว และ <strong>นามเรียกขาน (Callsign)</strong> ของแต่ละสถานี เพื่อพิมพ์ลงหัวเอกสาร PDF และ CSV อัตโนมัติ
                    </li>
                    <li>
                      <strong>เครื่องมือ RF ภาคสนาม:</strong> คำนวณความยาวตัดสายอากาศจริง (Dipole, NVIS Inverted-V, 1/4λ Whip), คำนวณ Cable Loss (RG-174 / RG-58 / RG-213 / LMR-400) กดนำไปใช้กับทุกสถานีได้ในคลิกเดียว และวางแผนแบตเตอรี่/จำนวนก้อนตาม Duty Cycle
                    </li>
                    <li>
                      <strong>ภาพถ่ายดาวเทียม &amp; เส้นกริดพิกัด:</strong> สลับแผนที่ <strong>ดาวเทียม (Esri World Imagery)</strong> และเปิด/ปิด <strong>เส้นกริดพิกัด</strong> ได้จากแผงมุมขวาแผนที่ (รองรับการพิมพ์ภาพดาวเทียมลง PDF ด้วย)
                    </li>
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                      <Download className="h-3.5 w-3.5" />
                      ส่งออกรายงาน CSV
                    </div>
                    <p className="text-[11px] text-slate-300">
                      บันทึกข้อมูลสถานี Tx/Rx, พิกัด WGS84 & MGRS, อุปกรณ์วิทยุ/สายอากาศ, และค่าคำนวณทั้งหมดเป็นไฟล์{' '}
                      <span className="font-mono">.csv</span> เข้ารหัส UTF-8 BOM เปิดใน Microsoft Excel ภาษาไทยได้ไม่เพี้ยน
                    </p>
                  </div>

                  <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                      <Printer className="h-3.5 w-3.5" />
                      พิมพ์รายงาน PDF (A4)
                    </div>
                    <p className="text-[11px] text-slate-300">
                      จัดรูปแบบหน้ากระดาษสีขาว-ดำคมชัดอัตโนมัติ (Print-friendly A4) พร้อมตารางเปรียบเทียบสถานี,
                      <strong>กราฟเวกเตอร์หน้าตัดภูมิประเทศ/HF</strong> และข้อเสนอแนะเชิงยุทธวิธี รวมถึงปุ่มส่งออก <strong>KML</strong> สำหรับเปิดใน ATAK / Google Earth และปุ่ม <strong>แชร์ลิงก์</strong>
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-between border-t border-emerald-500/20 bg-black/45 px-4 py-2.5">
            <span className="font-mono text-[10px] tracking-wider text-slate-400">
              กด ESC หรือคลิกพื้นที่ด้านนอกเพื่อปิดหน้าต่างนี้
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-emerald-400/60 bg-emerald-500/20 px-4 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
            >
              เข้าใจแล้ว — เริ่มวางแผน
            </button>
          </div>
        </TacticalHudCard>
      </div>
    </div>
  );
}
