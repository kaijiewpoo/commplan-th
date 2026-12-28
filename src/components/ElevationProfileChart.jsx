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
import { RefreshCw, Mountain, WifiOff, Globe, AlertCircle } from 'lucide-react';

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const isBlocked = pt.clearanceM < 0;
  const isFresnelTight = pt.fresnelPct < 60 && !isBlocked;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-slate-800 pb-1">
        <span className="font-semibold text-slate-200">
          ระยะทาง {pt.distanceKm.toFixed(2)} กม.
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
            isBlocked
              ? 'bg-rose-500/20 text-rose-300'
              : isFresnelTight
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-emerald-500/20 text-emerald-300'
          }`}
        >
          {isBlocked
            ? 'ติดภูมิประเทศ'
            : isFresnelTight
              ? `Fresnel ${pt.fresnelPct.toFixed(0)}%`
              : 'ปลอดโปร่ง'}
        </span>
      </div>
      <div className="font-mono-tech space-y-1 text-[11px]">
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">เส้น Line of Sight (LOS):</span>
          <span className="font-semibold text-emerald-300">{pt.losM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ขอบล่าง 60% Fresnel Zone:</span>
          <span className="font-semibold text-sky-300">{pt.fresnel60LowerM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">พื้นดิน + ความโค้งโลก (K=4/3):</span>
          <span className="font-semibold text-amber-200">{pt.terrainEffectiveM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ความสูงดินจริง (MSL):</span>
          <span className="text-slate-200">{pt.elevationM.toFixed(0)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ความโค้งนูนของโลก (Bulge):</span>
          <span className="text-cyan-300">+{pt.earthBulgeM.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-800 pt-1">
          <span className="text-slate-400">รัศมี 1st Fresnel (r₁):</span>
          <span className="text-slate-200">{pt.r1M.toFixed(1)} ม.</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">ระยะเคลียร์จาก LOS:</span>
          <span
            className={
              pt.clearanceM < 0 ? 'font-bold text-rose-400' : 'font-semibold text-emerald-300'
            }
          >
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

  const losColor =
    fmResult?.statusCode === 'blocked'
      ? '#f43f5e'
      : fmResult?.statusCode === 'weak'
        ? '#f59e0b'
        : '#10b981';

  const sourceBadgeClass =
    elevationMeta?.source === 'open-elevation'
      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
      : elevationMeta?.source === 'opentopodata'
        ? 'border-sky-500/35 bg-sky-500/10 text-sky-300'
        : 'border-amber-500/35 bg-amber-500/10 text-amber-300';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-900/80 p-4 shadow-lg backdrop-blur">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Mountain className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              กราฟหน้าตัดภูมิประเทศ (Elevation Profile 50 จุด • K = 4/3)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            แสดงเส้นดิน, เส้นความโค้งโลก (K=4/3), แนวสายตา (LOS) และขอบเขต 1st Fresnel Zone (เคลียร์ 60%)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {elevationMeta?.sourceLabel && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${sourceBadgeClass}`}
            >
              {elevationMeta.source === 'simulated' ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : (
                <Globe className="h-3.5 w-3.5" />
              )}
              {elevationMeta.sourceLabel}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleSimulated}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              forceSimulated
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
            title="สลับระหว่าง API จริงกับโหมดจำลองภูมิประเทศออฟไลน์"
          >
            {forceSimulated ? 'โหมดออฟไลน์: เปิด' : 'ทดสอบโหมดออฟไลน์'}
          </button>

          <button
            type="button"
            onClick={onRefreshElevation}
            disabled={isLoadingElevation}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-sky-500 hover:text-sky-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingElevation ? 'animate-spin' : ''}`} />
            {isLoadingElevation ? 'กำลังดึงความสูง...' : 'อัปเดตภูมิประเทศ'}
          </button>
        </div>
      </div>

      {/* Warning banner when fallback or offline simulation is active */}
      {elevationMeta?.warning && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-xs text-amber-200/90">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{elevationMeta.warning}</span>
        </div>
      )}

      {/* Legend pills */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-sm bg-emerald-700/70 ring-1 ring-emerald-400/60" />
          ภูมิประเทศรวมความโค้งโลก (K=4/3)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-slate-400" />
          ระดับดินจริง (MSL)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dotted border-cyan-400" />
          เส้นความโค้งโลกอ้างอิง (K=4/3)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4" style={{ backgroundColor: losColor }} />
          เส้น Line of Sight (LOS)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-sky-400" />
          ขอบเขต 1st Fresnel Zone (60%)
        </span>
      </div>

      {/* Recharts Container */}
      <div className="relative h-[300px] w-full sm:h-[330px]">
        {isLoadingElevation && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-slate-950/55 backdrop-blur-[1px]">
            <div className="flex items-center gap-2 rounded-lg border border-sky-500/40 bg-slate-900 px-4 py-2 text-xs font-medium text-sky-200 shadow-lg">
              <RefreshCw className="h-4 w-4 animate-spin text-sky-400" />
              กำลังดึงข้อมูลความสูงภูมิประเทศ 50 จุด (Open-Elevation / SRTM30m)...
            </div>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={profile}
            margin={{ top: 14, right: 20, left: 4, bottom: 10 }}
          >
            <defs>
              <linearGradient id="terrainGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.42} />
                <stop offset="65%" stopColor="#0f766e" stopOpacity={0.22} />
                <stop offset="98%" stopColor="#0f172a" stopOpacity={0.08} />
              </linearGradient>
              <linearGradient id="fresnelGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.14} />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.04} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

            <XAxis
              dataKey="distanceKm"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => `${Number(v).toFixed(1)}`}
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              label={{
                value: 'ระยะทางจาก Tx → Rx (กม.)',
                position: 'insideBottom',
                offset: -5,
                fill: '#94a3b8',
                fontSize: 11,
              }}
            />

            <YAxis
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              width={54}
              tickFormatter={(v) => `${Math.round(v)} ม.`}
              domain={['auto', 'auto']}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Terrain + Earth Curvature (K=4/3) filled area */}
            <Area
              type="monotone"
              dataKey="terrainEffectiveM"
              name="ภูมิประเทศ + ความโค้งโลก (K=4/3)"
              stroke="#34d399"
              strokeWidth={1.8}
              fill="url(#terrainGrad)"
              isAnimationActive={false}
            />

            {/* Raw terrain MSL */}
            <Line
              type="monotone"
              dataKey="elevationM"
              name="ระดับดินจริง (MSL)"
              stroke="#94a3b8"
              strokeWidth={1.1}
              strokeOpacity={0.6}
              dot={false}
              isAnimationActive={false}
            />

            {/* Earth curvature K=4/3 reference curve */}
            <Line
              type="monotone"
              dataKey="earthCurveRefM"
              name="เส้นความโค้งโลก (K=4/3)"
              stroke="#22d3ee"
              strokeWidth={1.4}
              strokeDasharray="2 4"
              dot={false}
              isAnimationActive={false}
            />

            {/* 1st Fresnel Zone 100% lower limit (subtle) */}
            <Line
              type="monotone"
              dataKey="fresnel100LowerM"
              name="ขอบ 100% Fresnel"
              stroke="#38bdf8"
              strokeWidth={1}
              strokeOpacity={0.35}
              strokeDasharray="3 5"
              dot={false}
              isAnimationActive={false}
            />

            {/* 60% Fresnel Zone Upper & Lower boundaries */}
            <Line
              type="monotone"
              dataKey="fresnel60UpperM"
              name="ขอบบน 60% Fresnel"
              stroke="#38bdf8"
              strokeWidth={1.3}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="fresnel60LowerM"
              name="ขอบล่าง 60% Fresnel"
              stroke="#38bdf8"
              strokeWidth={1.8}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
            />

            {/* Line of Sight */}
            <Line
              type="linear"
              dataKey="losM"
              name="Line of Sight (LOS)"
              stroke={losColor}
              strokeWidth={2.4}
              dot={false}
              isAnimationActive={false}
            />

            {/* Worst obstruction marker */}
            {fmResult?.worstPoint && (fmResult.isLosBlocked || !fmResult.isFresnel60Clear) && (
              <ReferenceDot
                x={fmResult.worstPoint.distanceKm}
                y={fmResult.worstPoint.terrainEffectiveM}
                r={5.5}
                fill={fmResult.isLosBlocked ? '#f43f5e' : '#f59e0b'}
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
