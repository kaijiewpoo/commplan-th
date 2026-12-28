import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { RadioTower, Waves, AlertTriangle } from 'lucide-react';

function AmTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 border-b border-slate-800 pb-1 font-semibold text-slate-200">
        เวลาประเทศไทย {label} น. (ICT)
      </div>
      <div className="font-mono-tech space-y-1 text-[11px]">
        <div className="flex justify-between gap-4">
          <span className="text-rose-300">MUF (ความถี่สูงสุด):</span>
          <span className="font-bold text-rose-300">{pt.mufMHz.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-emerald-300">FOT (ความถี่แนะนำ 85%):</span>
          <span className="font-bold text-emerald-300">{pt.fotMHz.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-violet-300">foF2 (วิกฤต NVIS):</span>
          <span className="text-violet-200">{pt.foF2.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-sky-300">LUF (ความถี่ต่ำสุด):</span>
          <span className="text-sky-200">{pt.lufMHz.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-800 pt-1">
          <span className="text-slate-400">ความสูงชั้น F2 เสมือน:</span>
          <span className="text-slate-200">{pt.hvKm} กม.</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Clean tactical SVG schematic visualizing HF Ionosphere reflection & Takeoff Angle
 */
function TakeoffAngleDiagram({ amResult, distanceKm }) {
  if (!amResult) return null;

  const angle = amResult.takeoffAngleDeg;
  const isNvis = amResult.waveMode === 'NVIS';
  const isGroundWave = amResult.waveMode === 'Ground Wave';

  // Apex x/y in SVG space (viewBox 0 0 360 120)
  const txX = 46;
  const rxX = isNvis ? 175 : 314;
  const groundY = 100;
  const ionoY = 26;
  const midX = (txX + rxX) / 2;

  const rayColor = amResult.isRxInSkipZone
    ? '#f43f5e'
    : isGroundWave
      ? '#34d399'
      : isNvis
        ? '#38bdf8'
        : '#a78bfa';

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">
          แผนภาพมุมยิงคลื่น (Takeoff Angle) และการสะท้อนชั้นไอโอโนสเฟียร์
        </span>
        <span className="font-mono-tech rounded bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
          θ = {angle.toFixed(1)}° • {amResult.waveMode}
        </span>
      </div>

      <svg viewBox="0 0 360 116" className="h-[110px] w-full">
        <defs>
          <linearGradient id="ionoLayer" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Ionosphere F2 band */}
        <rect x="0" y="10" width="360" height="24" fill="url(#ionoLayer)" />
        <line x1="0" y1={ionoY} x2="360" y2={ionoY} stroke="#38bdf8" strokeDasharray="4 4" strokeOpacity="0.55" />
        <text x="10" y="21" fill="#7dd3fc" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          F2 Layer ~{amResult.hvKm} km (foF2 = {amResult.foF2.toFixed(1)} MHz)
        </text>

        {/* Curved Earth Surface */}
        <path
          d="M 10 104 Q 180 92 350 104"
          fill="none"
          stroke="#475569"
          strokeWidth="2.2"
        />

        {/* Ground wave arc */}
        <path
          d={`M ${txX} ${groundY} Q ${txX + 26} ${groundY - 6} ${txX + 52} ${groundY}`}
          fill="none"
          stroke="#10b981"
          strokeWidth={isGroundWave ? 2.6 : 1.4}
          strokeDasharray={isGroundWave ? undefined : '3 3'}
        />

        {/* Skywave / NVIS ray */}
        {!isGroundWave && (
          <>
            <line
              x1={txX}
              y1={groundY}
              x2={midX}
              y2={ionoY}
              stroke={rayColor}
              strokeWidth="2.2"
            />
            {amResult.isRxInSkipZone || amResult.isPenetratingAll ? (
              /* Penetrating ray escaping to space */
              <line
                x1={midX}
                y1={ionoY}
                x2={midX + 35}
                y2={4}
                stroke="#f43f5e"
                strokeWidth="2"
                strokeDasharray="3 3"
              />
            ) : (
              <line
                x1={midX}
                y1={ionoY}
                x2={rxX}
                y2={groundY}
                stroke={rayColor}
                strokeWidth="2.2"
              />
            )}
          </>
        )}

        {/* Skip Zone highlight along ground if present */}
        {amResult.hasSkipZone && (
          <line
            x1={txX + 52}
            y1={groundY + 1}
            x2={Math.min(330, rxX - (amResult.isRxInSkipZone ? -18 : 24))}
            y2={groundY + 1}
            stroke="#f43f5e"
            strokeWidth="4"
            strokeOpacity="0.65"
          />
        )}

        {/* Tx Marker */}
        <circle cx={txX} cy={groundY} r="4.5" fill="#10b981" stroke="#090d16" strokeWidth="1.5" />
        <text x={txX - 6} y={groundY + 13} fill="#34d399" fontSize="10" fontWeight="700">
          Tx
        </text>

        {/* Rx Marker */}
        <circle cx={rxX} cy={groundY} r="4.5" fill="#f59e0b" stroke="#090d16" strokeWidth="1.5" />
        <text x={rxX - 7} y={groundY + 13} fill="#fbbf24" fontSize="10" fontWeight="700">
          Rx ({distanceKm.toFixed(0)} กม.)
        </text>
      </svg>
    </div>
  );
}

export default function AmPropagationChart({ amResult, freqMHz, distanceKm }) {
  if (!amResult) return null;

  return (
    <div className="space-y-3 rounded-xl border border-slate-800/90 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Waves className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              กราฟพยากรณ์ความถี่ HF ราย 24 ชม. (แบบจำลองละติจูดประเทศไทย 6°N–20°N)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            ละติจูดกลางเส้นทาง {amResult.midLat}°N • แสดง MUF / FOT (แนะนำ) / foF2 / LUF เทียบกับความถี่ที่เลือก ({freqMHz.toFixed(2)} MHz)
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 font-medium text-sky-300">
            <RadioTower className="h-3.5 w-3.5" />
            {amResult.waveModeThai}
          </span>
        </div>
      </div>

      {/* Skip Zone Alert Banner */}
      {amResult.isRxInSkipZone && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/45 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div>
            <span className="font-bold">คำเตือน Skip Zone! </span>
            {amResult.statusReason}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-rose-400" />
          MUF (สูงสุด)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-emerald-400" />
          FOT (แนะนำใช้งาน)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-violet-400" />
          foF2 (วิกฤต NVIS)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-sky-400" />
          LUF (ต่ำสุด)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-400" />
          ความถี่ที่เลือก ({freqMHz.toFixed(2)} MHz)
        </span>
      </div>

      {/* 24h Propagation Chart */}
      <div className="h-[250px] w-full sm:h-[270px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={amResult.hourlyProfile}
            margin={{ top: 10, right: 18, left: 0, bottom: 8 }}
          >
            <defs>
              <linearGradient id="fotWindowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.05} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

            <XAxis
              dataKey="timeLabel"
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              interval={2}
              label={{
                value: 'เวลาท้องถิ่นประเทศไทย (UTC+7)',
                position: 'insideBottom',
                offset: -4,
                fill: '#94a3b8',
                fontSize: 11,
              }}
            />

            <YAxis
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              domain={[0, 30]}
              width={48}
              tickFormatter={(v) => `${v} MHz`}
            />

            <Tooltip content={<AmTooltip />} />

            {/* Selected Time Slot vertical marker */}
            <ReferenceLine
              x={amResult.timeLabel}
              stroke="#38bdf8"
              strokeDasharray="3 3"
              strokeOpacity={0.7}
            />

            {/* Selected Operating Frequency horizontal marker */}
            <ReferenceLine
              y={freqMHz}
              stroke="#f59e0b"
              strokeWidth={2}
              strokeDasharray="6 4"
            />

            <Area
              type="monotone"
              dataKey="fotMHz"
              name="FOT (แนะนำ)"
              stroke="#10b981"
              strokeWidth={2.4}
              fill="url(#fotWindowGrad)"
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="mufMHz"
              name="MUF"
              stroke="#fb7185"
              strokeWidth={1.8}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="foF2"
              name="foF2"
              stroke="#a78bfa"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="lufMHz"
              name="LUF"
              stroke="#38bdf8"
              strokeWidth={1.8}
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Takeoff Angle Visual */}
      <TakeoffAngleDiagram amResult={amResult} distanceKm={distanceKm} />
    </div>
  );
}
