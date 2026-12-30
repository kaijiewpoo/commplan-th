import { useMemo } from 'react';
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
  ReferenceLine,
} from 'recharts';
import { RefreshCw, WifiOff, Globe, AlertCircle } from 'lucide-react';

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const isBlocked = pt.clearanceM < 0;
  const isFresnelTight = pt.fresnelPct < 60 && !isBlocked;

  return (
    <div className="rounded-lg border border-emerald-500/40 bg-[#070f0a]/95 p-2.5 text-xs shadow-[0_0_20px_rgba(0,0,0,0.85)] backdrop-blur-md">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-emerald-500/25 pb-1">
        <span className="font-mono font-semibold tracking-wider text-slate-100">
          ระยะ {pt.distanceKm.toFixed(2)} km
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
          <span className="text-emerald-300">แนวคลื่นวิทยุ (LOS):</span>
          <span className="font-semibold text-emerald-400">{pt.losM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-sky-300">ขอบล่างลำคลื่น 60% Fresnel:</span>
          <span className="font-semibold text-sky-300">{pt.fresnel60LowerM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-amber-300">ภูมิประเทศ + โค้งโลก (K=4/3):</span>
          <span className="font-semibold text-amber-200">{pt.terrainEffectiveM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ความสูงดินจริง (MSL):</span>
          <span className="text-slate-200">{pt.elevationM.toFixed(0)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ความโค้งนูนของโลก:</span>
          <span className="text-slate-300">+{pt.earthBulgeM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-emerald-500/20 pt-1">
          <span className="text-slate-400">ระยะพ้นยอดเขา (Clearance):</span>
          <span className={pt.clearanceM < 0 ? 'font-bold text-red-500' : 'font-semibold text-emerald-400'}>
            {pt.clearanceM >= 0 ? '+' : ''}
            {pt.clearanceM.toFixed(1)} ม.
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

  // Smart Y-axis domain focused on actual terrain & antenna tips (never squashed by deep underground low-VHF Fresnel lobes)
  const { yDomain, chartData } = useMemo(() => {
    if (!profile.length) return { yDomain: [0, 100], chartData: [] };
    const terrainVals = profile.map((p) => p.terrainEffectiveM);
    const losVals = profile.map((p) => p.losM);
    const minGround = Math.min(...terrainVals);
    const maxFeature = Math.max(...terrainVals, ...losVals);
    const span = Math.max(25, maxFeature - minGround);

    const yMin = Math.floor((minGround - Math.max(8, span * 0.14)) / 5) * 5;
    const maxUpper = Math.max(
      maxFeature + Math.max(12, span * 0.25),
      Math.min(maxFeature + span * 0.65, Math.max(...profile.map((p) => p.fresnel60UpperM)))
    );
    const yMax = Math.ceil(maxUpper / 5) * 5;

    // Clamp visual RF wave band cleanly to yMin..yMax so hills remain prominent
    const mapped = profile.map((p) => ({
      ...p,
      fresnel60Clamped: [
        Math.max(yMin, p.fresnel60LowerM),
        Math.min(yMax, p.fresnel60UpperM),
      ],
    }));

    return { yDomain: [yMin, yMax], chartData: mapped };
  }, [profile]);

  const sourceBadgeClass =
    elevationMeta?.source === 'open-meteo' || elevationMeta?.source === 'open-elevation'
      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
      : elevationMeta?.source === 'opentopodata'
        ? 'border-sky-400/40 bg-sky-500/15 text-sky-300'
        : 'border-amber-400/40 bg-amber-500/15 text-amber-300';

  const maxDist = profile.length ? profile[profile.length - 1].distanceKm : 0;

  return (
    <div className="space-y-2 bg-transparent">
      {/* Clear Separated Legend: EARTH vs RADIO WAVE */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-200">
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-200">
            <span className="h-2.5 w-3.5 rounded-sm border border-amber-500/80 bg-gradient-to-b from-amber-700/80 to-stone-900" />
            ภูมิประเทศ/ภูเขา (ดิน K=4/3)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-sky-300">
            <span className="h-2.5 w-3.5 rounded-sm border border-dashed border-sky-400 bg-sky-500/25" />
            ลำคลื่นวิทยุ (60% Fresnel)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-emerald-400 shadow-[0_0_6px_#34d399]" />
            เส้นแนวคลื่น (LOS)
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

      {/* Recharts Canvas */}
      <div className="relative h-[195px] w-full bg-transparent sm:h-[215px]">
        {isLoadingElevation && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded bg-[#0a120d]/60 backdrop-blur-[2px]">
            <div className="font-mono flex items-center gap-2 rounded border border-emerald-400/40 bg-[#0a120d]/90 px-3 py-1.5 text-[11px] tracking-wider text-emerald-300">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              กำลังดึงข้อมูลความสูงภูมิประเทศจริง 50 จุด...
            </div>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 14, right: 20, left: 2, bottom: 2 }}>
            <defs>
              {/* Warm Earthy Mountain Terrain Gradient (clearly EARTH, not radio waves!) */}
              <linearGradient id="earthMountainGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d97706" stopOpacity={0.62} />
                <stop offset="40%" stopColor="#785225" stopOpacity={0.55} />
                <stop offset="85%" stopColor="#3b2814" stopOpacity={0.48} />
                <stop offset="100%" stopColor="#140e07" stopOpacity={0.3} />
              </linearGradient>

              {/* Translucent Sky-Blue RF Wave Beam (60% Fresnel Zone Lens) */}
              <linearGradient id="rfWaveBeamGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.28} />
                <stop offset="50%" stopColor="#0ea5e9" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.26} />
              </linearGradient>

              <filter id="losGlow" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(52, 211, 153, 0.14)" />

            <XAxis
              dataKey="distanceKm"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => `${Number(v).toFixed(1)} km`}
              stroke="rgba(52, 211, 153, 0.35)"
              tick={{ fill: '#cbd5e1', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
            />

            <YAxis
              stroke="rgba(52, 211, 153, 0.35)"
              tick={{ fill: '#cbd5e1', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
              width={48}
              tickFormatter={(v) => `${Math.round(v)}m`}
              domain={yDomain}
              allowDataOverflow={true}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* 1. RF Wave Beam Envelope (60% Fresnel Zone Shaded Lens in Sky Blue) */}
            <Area
              type="monotone"
              dataKey="fresnel60Clamped"
              name="ลำคลื่นวิทยุ (60% Fresnel)"
              stroke="#38bdf8"
              strokeWidth={1.3}
              strokeDasharray="4 3"
              fill="url(#rfWaveBeamGrad)"
              isAnimationActive={false}
            />

            {/* 2. Mountain / Earth Terrain (Warm Brown-Olive Fill on top of ground) */}
            <Area
              type="monotone"
              dataKey="terrainEffectiveM"
              name="ภูมิประเทศ/ภูเขา (K=4/3)"
              stroke="#f59e0b"
              strokeWidth={2}
              fill="url(#earthMountainGrad)"
              isAnimationActive={false}
            />

            {/* 3. Center Radio Beam (LOS — Glowing Emerald Dashed or Red when blocked) */}
            <Line
              type="linear"
              dataKey="losM"
              name="เส้นแนวคลื่น (LOS)"
              stroke={fmResult?.isLosBlocked ? '#ef4444' : '#34d399'}
              strokeWidth={2.4}
              strokeDasharray="7 4"
              dot={false}
              filter="url(#losGlow)"
              isAnimationActive={false}
            />

            {/* Antenna Mast Indicators at Tx (left) and Rx (right) */}
            {fmResult && profile.length >= 2 && (
              <>
                <ReferenceLine
                  segment={[
                    { x: 0, y: fmResult.txGroundM },
                    { x: 0, y: fmResult.txTipM },
                  ]}
                  stroke="#34d399"
                  strokeWidth={3.5}
                />
                <ReferenceDot
                  x={0}
                  y={fmResult.txTipM}
                  r={4}
                  fill="#34d399"
                  stroke="#050a07"
                  strokeWidth={1.5}
                />
                <ReferenceLine
                  segment={[
                    { x: maxDist, y: fmResult.rxGroundM },
                    { x: maxDist, y: fmResult.rxTipM },
                  ]}
                  stroke="#fbbf24"
                  strokeWidth={3.5}
                />
                <ReferenceDot
                  x={maxDist}
                  y={fmResult.rxTipM}
                  r={4}
                  fill="#fbbf24"
                  stroke="#050a07"
                  strokeWidth={1.5}
                />
              </>
            )}

            {/* Obstruction Dot ONLY when there is a real significant obstruction */}
            {fmResult?.worstPoint && fmResult.hasSignificantObstruction && (
              <ReferenceDot
                x={fmResult.worstPoint.distanceKm}
                y={fmResult.worstPoint.terrainEffectiveM}
                r={5.5}
                fill={fmResult.isLosBlocked ? '#ef4444' : '#f59e0b'}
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
