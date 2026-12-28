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
import { RadioTower, AlertTriangle } from 'lucide-react';

function AmTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-lg border border-emerald-500/40 bg-[#070f0a]/92 p-2.5 text-xs shadow-[0_0_20px_rgba(0,0,0,0.8)] backdrop-blur-md">
      <div className="font-mono mb-1 border-b border-emerald-500/25 pb-1 font-semibold tracking-wider text-slate-100">
        ICT {label} น. (UTC+7)
      </div>
      <div className="font-mono space-y-0.5 text-[11px] tracking-wider">
        <div className="flex justify-between gap-4">
          <span className="text-red-400">MUF:</span>
          <span className="font-bold text-red-400">{pt.mufMHz.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-emerald-400">FOT (แนะนำ):</span>
          <span className="font-bold text-emerald-400">{pt.fotMHz.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-teal-300">foF2 (NVIS):</span>
          <span className="text-teal-200">{pt.foF2.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-300">LUF:</span>
          <span className="text-slate-200">{pt.lufMHz.toFixed(2)} MHz</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-emerald-500/20 pt-1">
          <span className="text-slate-400">F2 Layer:</span>
          <span className="text-slate-200">{pt.hvKm} km</span>
        </div>
      </div>
    </div>
  );
}

function TakeoffAngleDiagram({ amResult, distanceKm }) {
  if (!amResult) return null;

  const angle = amResult.takeoffAngleDeg;
  const isNvis = amResult.waveMode === 'NVIS';
  const isGroundWave = amResult.waveMode === 'Ground Wave';

  const txX = 34;
  const rxX = isNvis ? 128 : 226;
  const groundY = 92;
  const ionoY = 22;
  const midX = (txX + rxX) / 2;

  const rayColor = amResult.isRxInSkipZone
    ? '#ef4444'
    : isGroundWave
      ? '#34d399'
      : isNvis
        ? '#34d399'
        : '#2dd4bf';

  return (
    <div className="flex h-full flex-col justify-between rounded-lg border border-emerald-500/20 bg-black/35 p-2.5">
      <div className="flex items-center justify-between gap-1 text-[10.5px]">
        <span className="font-semibold text-emerald-400">มุมยิงคลื่น (TAKEOFF)</span>
        <span className="font-mono rounded border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300">
          {angle.toFixed(1)}° • {amResult.waveMode}
        </span>
      </div>

      <svg viewBox="0 0 260 108" className="my-1 h-[108px] w-full">
        <defs>
          <linearGradient id="hudIonoLayer" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <rect x="0" y="8" width="260" height="20" fill="url(#hudIonoLayer)" />
        <line
          x1="0"
          y1={ionoY}
          x2="260"
          y2={ionoY}
          stroke="#34d399"
          strokeDasharray="4 4"
          strokeOpacity="0.55"
        />
        <text x="6" y="18" fill="#6ee7b7" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
          F2 ~{amResult.hvKm}km | foF2 {amResult.foF2.toFixed(1)} MHz
        </text>

        <path d="M 8 96 Q 130 86 252 96" fill="none" stroke="#334155" strokeWidth="2" />

        <path
          d={`M ${txX} ${groundY} Q ${txX + 18} ${groundY - 5} ${txX + 38} ${groundY}`}
          fill="none"
          stroke="#34d399"
          strokeWidth={isGroundWave ? 2.4 : 1.2}
          strokeDasharray={isGroundWave ? undefined : '3 3'}
        />

        {!isGroundWave && (
          <>
            <line
              x1={txX}
              y1={groundY}
              x2={midX}
              y2={ionoY}
              stroke={rayColor}
              strokeWidth="2"
              strokeDasharray="5 3"
            />
            {amResult.isRxInSkipZone || amResult.isPenetratingAll ? (
              <line
                x1={midX}
                y1={ionoY}
                x2={midX + 26}
                y2={3}
                stroke="#ef4444"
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
                strokeWidth="2"
                strokeDasharray="5 3"
              />
            )}
          </>
        )}

        {amResult.hasSkipZone && (
          <line
            x1={txX + 38}
            y1={groundY + 1}
            x2={Math.min(240, rxX - (amResult.isRxInSkipZone ? -12 : 18))}
            y2={groundY + 1}
            stroke="#ef4444"
            strokeWidth="3.5"
            strokeOpacity="0.7"
          />
        )}

        <circle cx={txX} cy={groundY} r="4" fill="#34d399" stroke="#050a07" strokeWidth="1.5" />
        <text x={txX - 6} y={groundY + 12} fill="#34d399" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          TX
        </text>

        <circle cx={rxX} cy={groundY} r="4" fill="#fbbf24" stroke="#050a07" strokeWidth="1.5" />
        <text x={rxX - 18} y={groundY + 12} fill="#fbbf24" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          RX {distanceKm.toFixed(0)}km
        </text>
      </svg>

      <div className="font-mono flex items-center justify-between text-[10px] tracking-wider text-slate-300">
        <span>GW {amResult.groundWaveKm} km</span>
        <span className={amResult.hasSkipZone ? 'text-red-400' : 'text-emerald-400'}>
          {amResult.isPenetratingAll
            ? 'SKIP: PENETRATE'
            : amResult.skipDistanceKm
              ? `SKIP ${amResult.skipDistanceKm} km`
              : 'NO SKIP ZONE'}
        </span>
      </div>
    </div>
  );
}

export default function AmPropagationChart({ amResult, freqMHz, distanceKm }) {
  if (!amResult) return null;

  return (
    <div className="space-y-2 bg-transparent">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-red-400" />
            MUF
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-emerald-400" />
            FOT (แนะนำ)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 border-t border-dashed border-teal-300" />
            foF2 (NVIS)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-slate-400" />
            LUF
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 border-t-2 border-dashed border-amber-400" />
            <span className="font-mono tracking-wider text-amber-400">{freqMHz.toFixed(2)} MHz</span>
          </span>
        </div>

        <span className="font-mono inline-flex items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-300">
          <RadioTower className="h-3 w-3" />
          LAT {amResult.midLat}°N • {amResult.waveModeThai}
        </span>
      </div>

      {amResult.isRxInSkipZone && (
        <div className="flex items-center gap-1.5 rounded border border-red-500/45 bg-red-950/35 px-2.5 py-1 text-[10.5px] text-red-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-500" />
          <span className="truncate">
            <strong>SKIP ZONE:</strong> {amResult.statusReason}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="h-[180px] w-full bg-transparent lg:col-span-8">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={amResult.hourlyProfile}
              margin={{ top: 8, right: 12, left: 0, bottom: 2 }}
            >
              <defs>
                <linearGradient id="hudFotGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#052e16" stopOpacity={0.05} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="rgba(52, 211, 153, 0.14)" />

              <XAxis
                dataKey="timeLabel"
                stroke="rgba(52, 211, 153, 0.35)"
                tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                interval={3}
              />

              <YAxis
                stroke="rgba(52, 211, 153, 0.35)"
                tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                domain={[0, 30]}
                width={42}
                tickFormatter={(v) => `${v}M`}
              />

              <Tooltip content={<AmTooltip />} />

              <ReferenceLine
                x={amResult.timeLabel}
                stroke="#34d399"
                strokeDasharray="3 3"
                strokeOpacity={0.65}
              />
              <ReferenceLine
                y={freqMHz}
                stroke="#fbbf24"
                strokeWidth={1.8}
                strokeDasharray="6 4"
              />

              <Area
                type="monotone"
                dataKey="fotMHz"
                name="FOT"
                stroke="#34d399"
                strokeWidth={2.2}
                fill="url(#hudFotGrad)"
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="mufMHz"
                name="MUF"
                stroke="#f87171"
                strokeWidth={1.6}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="foF2"
                name="foF2"
                stroke="#2dd4bf"
                strokeWidth={1.4}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="lufMHz"
                name="LUF"
                stroke="#94a3b8"
                strokeWidth={1.4}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-4">
          <TakeoffAngleDiagram amResult={amResult} distanceKm={distanceKm} />
        </div>
      </div>
    </div>
  );
}
