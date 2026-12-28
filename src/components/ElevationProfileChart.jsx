import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
} from 'recharts';
import { RefreshCw, WifiOff, Globe, AlertCircle } from 'lucide-react';

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const isBlocked = pt.clearanceM < 0;
  const isFresnelTight = pt.fresnelPct < 60 && !isBlocked;

  return (
    <div className="rounded-lg border border-emerald-500/40 bg-[#070f0a]/92 p-2.5 text-xs shadow-[0_0_20px_rgba(0,0,0,0.8)] backdrop-blur-md">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-emerald-500/25 pb-1">
        <span className="font-mono font-semibold tracking-wider text-slate-100">
          DIST {pt.distanceKm.toFixed(2)} km
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
            isBlocked
              ? 'bg-red-500/20 text-red-400'
              : isFresnelTight
                ? 'bg-amber-400/20 text-amber-400'
                : 'bg-emerald-400/20 text-emerald-400'
          }`}
        >
          {isBlocked
            ? 'ติดภูเขา'
            : isFresnelTight
              ? `Fresnel ${pt.fresnelPct.toFixed(0)}%`
              : 'ปลอดโปร่ง'}
        </span>
      </div>
      <div className="font-mono space-y-0.5 text-[11px] tracking-wider">
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">LOS:</span>
          <span className="font-semibold text-emerald-400">{pt.losM.toFixed(1)} m</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">60% Fresnel:</span>
          <span className="font-semibold text-teal-300">{pt.fresnel60LowerM.toFixed(1)} m</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ดิน + โค้งโลก (K=4/3):</span>
          <span className="font-semibold text-emerald-200">{pt.terrainEffectiveM.toFixed(1)} m</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ความสูงดิน (MSL):</span>
          <span className="text-slate-200">{pt.elevationM.toFixed(0)} m</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">Earth Bulge:</span>
          <span className="text-emerald-300/80">+{pt.earthBulgeM.toFixed(1)} m</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-emerald-500/20 pt-1">
          <span className="text-slate-400">Clearance:</span>
          <span className={pt.clearanceM < 0 ? 'font-bold text-red-500' : 'font-semibold text-emerald-400'}>
            {pt.clearanceM >= 0 ? '+' : ''}
            {pt.clearanceM.toFixed(1)} m (r₁ {pt.r1M.toFixed(1)} m)
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ElevationProfileChart({
  fmResult,
  elevationMeta,
  isLoadingElevation,
  forceSimulated,
  onToggleSimulated,
  onRefreshElevation,
}) {
  const profile = fmResult?.profile || [];

  const sourceBadgeClass =
    elevationMeta?.source === 'open-elevation'
      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-400'
      : elevationMeta?.source === 'opentopodata'
        ? 'border-teal-400/40 bg-teal-500/15 text-teal-300'
        : 'border-amber-400/40 bg-amber-500/15 text-amber-400';

  return (
    <div className="space-y-2 bg-transparent">
      {/* Compact Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-gradient-to-b from-emerald-500/70 to-emerald-950/90 ring-1 ring-emerald-400/60" />
            ภูมิประเทศ (K=4/3)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-emerald-400 shadow-[0_0_6px_#34d399]" />
            LOS (เรืองแสง)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dashed border-teal-300/80" />
            1st Fresnel (60%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dotted border-emerald-300/60" />
            ความโค้งโลก K=4/3
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {elevationMeta?.sourceLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium ${sourceBadgeClass}`}
            >
              {elevationMeta.source === 'simulated' ? (
                <WifiOff className="h-3 w-3" />
              ) : (
                <Globe className="h-3 w-3" />
              )}
              {elevationMeta.sourceLabel}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleSimulated}
            className={`rounded border px-2 py-0.5 text-[10px] font-medium transition ${
              forceSimulated
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                : 'border-emerald-500/25 bg-black/35 text-slate-300 hover:border-emerald-400/60 hover:text-emerald-300'
            }`}
          >
            {forceSimulated ? 'ออฟไลน์: เปิด' : 'โหมดออฟไลน์'}
          </button>

          <button
            type="button"
            onClick={onRefreshElevation}
            disabled={isLoadingElevation}
            className="inline-flex items-center gap-1 rounded border border-emerald-500/25 bg-black/35 px-2 py-0.5 text-[10px] font-medium text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/15 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${isLoadingElevation ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
        </div>
      </div>

      {elevationMeta?.warning && (
        <div className="flex items-center gap-1.5 rounded border border-amber-400/30 bg-amber-950/30 px-2.5 py-1 text-[10.5px] text-amber-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate">{elevationMeta.warning}</span>
        </div>
      )}

      {/* Transparent Recharts Container */}
      <div className="relative h-[185px] w-full bg-transparent sm:h-[205px]">
        {isLoadingElevation && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded bg-[#0a120d]/60 backdrop-blur-[2px]">
            <div className="font-mono flex items-center gap-2 rounded border border-emerald-400/40 bg-[#0a120d]/90 px-3 py-1.5 text-[11px] tracking-wider text-emerald-300">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              FETCHING 50-PT ELEVATION PROFILE...
            </div>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={profile} margin={{ top: 10, right: 16, left: 0, bottom: 2 }}>
            <defs>
              {/* Dark emerald-to-black mountain gradient fill */}
              <linearGradient id="tacticalTerrainGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.55} />
                <stop offset="45%" stopColor="#065f46" stopOpacity={0.42} />
                <stop offset="85%" stopColor="#052e16" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#030906" stopOpacity={0.18} />
              </linearGradient>

              {/* Glowing LOS filter */}
              <filter id="losGlow" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Faint green HUD grid lines */}
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(52, 211, 153, 0.14)"
              vertical={true}
            />

            <XAxis
              dataKey="distanceKm"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => `${Number(v).toFixed(1)} km`}
              stroke="rgba(52, 211, 153, 0.35)"
              tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
            />

            <YAxis
              stroke="rgba(52, 211, 153, 0.35)"
              tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
              width={48}
              tickFormatter={(v) => `${Math.round(v)}m`}
              domain={['auto', 'auto']}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Terrain + Earth Curvature (K=4/3) dark-emerald gradient */}
            <Area
              type="monotone"
              dataKey="terrainEffectiveM"
              name="ภูมิประเทศ + ความโค้งโลก (K=4/3)"
              stroke="#10b981"
              strokeWidth={1.6}
              fill="url(#tacticalTerrainGrad)"
              isAnimationActive={false}
            />

            {/* Raw terrain MSL */}
            <Line
              type="monotone"
              dataKey="elevationM"
              name="ระดับดินจริง (MSL)"
              stroke="#64748b"
              strokeWidth={1}
              strokeOpacity={0.45}
              dot={false}
              isAnimationActive={false}
            />

            {/* Earth Curvature K=4/3 Reference */}
            <Line
              type="monotone"
              dataKey="earthCurveRefM"
              name="เส้นความโค้งโลก (K=4/3)"
              stroke="#6ee7b7"
              strokeWidth={1.2}
              strokeOpacity={0.55}
              strokeDasharray="2 4"
              dot={false}
              isAnimationActive={false}
            />

            {/* 100% 1st Fresnel lower boundary (subtle) */}
            <Line
              type="monotone"
              dataKey="fresnel100LowerM"
              name="100% Fresnel"
              stroke="#2dd4bf"
              strokeWidth={0.9}
              strokeOpacity={0.3}
              strokeDasharray="2 5"
              dot={false}
              isAnimationActive={false}
            />

            {/* 60% 1st Fresnel Zone Upper & Lower boundaries */}
            <Line
              type="monotone"
              dataKey="fresnel60UpperM"
              name="ขอบบน 60% Fresnel"
              stroke="#2dd4bf"
              strokeWidth={1.1}
              strokeOpacity={0.6}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="fresnel60LowerM"
              name="ขอบล่าง 60% Fresnel"
              stroke="#2dd4bf"
              strokeWidth={1.5}
              strokeOpacity={0.85}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />

            {/* Line of Sight (LOS): dashed glowing emerald-400 */}
            <Line
              type="linear"
              dataKey="losM"
              name="Line of Sight (LOS)"
              stroke="#34d399"
              strokeWidth={2.2}
              strokeDasharray="7 4"
              dot={false}
              filter="url(#losGlow)"
              isAnimationActive={false}
            />

            {/* Worst obstruction marker */}
            {fmResult?.worstPoint && (fmResult.isLosBlocked || !fmResult.isFresnel60Clear) && (
              <ReferenceDot
                x={fmResult.worstPoint.distanceKm}
                y={fmResult.worstPoint.terrainEffectiveM}
                r={5}
                fill={fmResult.isLosBlocked ? '#ef4444' : '#fbbf24'}
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
