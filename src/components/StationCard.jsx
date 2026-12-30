import { useState, useEffect } from 'react';
import {
  Zap,
  Antenna,
  Copy,
  Check,
  Crosshair,
  ChevronDown,
  ChevronRight,
  Trash2,
  Sliders,
  Shield,
} from 'lucide-react';
import { latLonToMgrs, mgrsToLatLon, isInThailand } from '../utils/geo';
import { MIL_SYMBOL_TYPES, MIL_ECHELONS, getDefaultSymbolType } from '../utils/milSymbols';
import MilSymbolIcon from './MilSymbolIcon';

export default function StationCard({
  station,
  badgeLabel,
  symbolTheme = 'nato',
  isExpanded,
  isSelectedLink,
  linkStatus,
  onToggleExpand,
  onSelectLink,
  onChange,
  onChangeRole,
  onDelete,
  powerPresetsW = [5, 15, 20, 50, 100],
  antennas,
  mode,
  isPickActive,
  onTogglePick,
  groundElevM,
}) {
  const isTx = station.role === 'tx';
  const isRelay = station.role === 'relay';
  const activeSymbolType = station.symbolType || getDefaultSymbolType(station.role);
  const activeEchelon = station.echelon || 'none';

  const [mgrsInput, setMgrsInput] = useState(() => latLonToMgrs(station.lat, station.lon));
  const [mgrsError, setMgrsError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    setMgrsInput(latLonToMgrs(station.lat, station.lon));
    setMgrsError(false);
  }, [station.lat, station.lon]);

  const handleMgrsChange = (val) => {
    setMgrsInput(val.toUpperCase());
    const parsed = mgrsToLatLon(val);
    if (parsed) {
      setMgrsError(false);
      onChange({ ...station, lat: parsed.lat, lon: parsed.lon });
    } else {
      setMgrsError(val.trim().length > 0);
    }
  };

  const handleCopyMgrs = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(mgrsInput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard error
    }
  };

  const inThailand = isInThailand(station.lat, station.lon);

  const accentBorder = isSelectedLink
    ? 'border-amber-400/75 ring-1 ring-amber-400/35'
    : isTx
      ? 'border-emerald-500/40'
      : isRelay
        ? 'border-cyan-400/45'
        : 'border-emerald-500/25';

  const accentBadge = isTx
    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
    : isRelay
      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
      : 'border-amber-400/50 bg-amber-500/20 text-amber-300';

  const statusPill = linkStatus
    ? linkStatus.statusCode === 'blocked'
      ? 'bg-red-500/20 text-red-400 border-red-500/40'
      : linkStatus.statusCode === 'weak'
        ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
        : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
    : null;

  return (
    <div className={`rounded-lg border ${accentBorder} bg-black/40 transition`}>
      {/* Compact Header Row — Always Clean & Easy to Scan */}
      <div
        onClick={() => {
          onToggleExpand();
          if (station.role === 'rx' && onSelectLink) onSelectLink();
        }}
        className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-2 hover:bg-emerald-950/30"
      >
        <div className="flex min-w-0 items-center gap-2">
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
          <MilSymbolIcon
            symbolType={activeSymbolType}
            echelon={activeEchelon}
            role={station.role}
            theme={symbolTheme}
            badgeText={badgeLabel}
            className="h-8 w-10"
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-100">{station.name}</div>
            <div className="font-mono truncate text-[9.5px] tracking-wider text-slate-400">
              {mgrsInput}
              {linkStatus ? ` • ${linkStatus.distanceKm.toFixed(1)} กม.` : ''}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {statusPill && (
            <span className={`rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${statusPill}`}>
              {linkStatus.status}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded p-1 text-slate-500 transition hover:bg-red-950/60 hover:text-red-400"
            title="ลบสถานีนี้"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expanded Simple Form */}
      {isExpanded && (
        <div className="space-y-2 border-t border-emerald-500/20 px-2.5 pt-2.5 pb-2.5">
          {/* Quick Action Strip: Role + Move on Map */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded border border-emerald-500/25 bg-[#060c08] p-0.5 text-[10px]">
              {[
                { id: 'tx', label: 'แม่ข่าย Tx' },
                { id: 'rx', label: 'ลูกข่าย Rx' },
                ...(mode === 'FM' ? [{ id: 'relay', label: 'รีเลย์ RLY' }] : []),
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onChangeRole(r.id)}
                  className={`rounded px-1.5 py-0.5 font-semibold transition ${
                    station.role === r.id
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onTogglePick}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-medium transition ${
                isPickActive
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : 'border-emerald-500/30 bg-[#0a120d]/70 text-slate-200 hover:border-emerald-400 hover:text-emerald-300'
              }`}
            >
              <Crosshair className="h-3 w-3" />
              {isPickActive ? 'คลิกแผนที่...' : 'ย้ายหมุด'}
            </button>
          </div>

          {/* Station Name */}
          <div>
            <label className="mb-0.5 block text-[10px] text-emerald-400/80">ชื่อเรียกขาน / ชื่อสถานี</label>
            <input
              type="text"
              value={station.name}
              onChange={(e) => onChange({ ...station, name: e.target.value })}
              className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400 sm:py-1"
            />
          </div>

          {/* Military Symbol & Unit Echelon Picker (MIL-STD-2525D) */}
          <div className="grid grid-cols-5 gap-1.5">
            <div className="col-span-3">
              <label className="mb-0.5 flex items-center gap-1 text-[10px] text-emerald-400/80">
                <Shield className="h-3 w-3" />
                สัญลักษณ์ทหาร (APP-6D)
              </label>
              <select
                value={activeSymbolType}
                onChange={(e) => onChange({ ...station, symbolType: e.target.value })}
                className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-[11px] text-slate-100 outline-none focus:border-emerald-400 sm:py-1"
              >
                {MIL_SYMBOL_TYPES.map((sym) => (
                  <option key={sym.id} value={sym.id}>
                    {sym.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-0.5 block text-[10px] text-emerald-400/80">ระดับหน่วย</label>
              <select
                value={activeEchelon}
                onChange={(e) => onChange({ ...station, echelon: e.target.value })}
                className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-1.5 py-1.5 text-[11px] text-slate-100 outline-none focus:border-emerald-400 sm:py-1"
              >
                {MIL_ECHELONS.map((ech) => (
                  <option key={ech.id} value={ech.id}>
                    {ech.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* MGRS Real-time */}
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px]">
              <span className="text-emerald-400/80">
                พิกัด MGRS {Number.isFinite(groundElevM) ? `(สูง ${Math.round(groundElevM)} ม.)` : ''}
              </span>
              {!inThailand && <span className="text-amber-400">นอกกรอบไทย</span>}
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                value={mgrsInput}
                onChange={(e) => handleMgrsChange(e.target.value)}
                placeholder="เช่น 47P PR 62366 21280"
                className={`font-mono flex-1 rounded border px-2 py-1 text-[11px] tracking-wider uppercase outline-none ${
                  mgrsError
                    ? 'border-red-500 bg-red-950/40 text-red-300'
                    : 'border-emerald-500/30 bg-[#060c08] text-emerald-400 focus:border-emerald-400'
                }`}
              />
              <button
                type="button"
                onClick={handleCopyMgrs}
                className="rounded border border-emerald-500/25 bg-[#0a120d] px-2 text-emerald-400 hover:border-emerald-400"
                title="คัดลอกพิกัด MGRS"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Power (Watts Only) + Antenna Pattern + Height */}
          <div className="space-y-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 text-emerald-400/80">
                  <Zap className="h-3 w-3" />
                  กำลังส่งเครื่อง (Watt)
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0.5"
                    max="1000"
                    step="1"
                    value={station.powerW}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v > 0) onChange({ ...station, powerW: v });
                    }}
                    className="font-mono w-16 rounded border border-emerald-500/35 bg-[#060c08] px-1.5 py-0.5 text-right text-[11px] font-bold tracking-wider text-emerald-300 outline-none focus:border-emerald-400"
                  />
                  <span className="font-mono text-[10px] text-slate-400">W</span>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {powerPresetsW.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onChange({ ...station, powerW: w })}
                    className={`font-mono rounded border py-1 text-[10px] font-semibold tracking-wider transition ${
                      Number(station.powerW) === w
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                        : 'border-emerald-500/20 bg-[#060c08] text-slate-300 hover:border-emerald-400/50'
                    }`}
                  >
                    {w}W
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="col-span-2">
                <label className="mb-0.5 flex items-center gap-1 text-[10px] text-emerald-400/80">
                  <Antenna className="h-3 w-3" />
                  รูปแบบสายอากาศ
                </label>
                <select
                  value={station.antennaId}
                  onChange={(e) => onChange({ ...station, antennaId: e.target.value })}
                  className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-[11px] text-slate-100 outline-none focus:border-emerald-400 sm:py-1"
                >
                  {antennas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-emerald-400/80">สูงเสา (ม.)</label>
                <input
                  type="number"
                  min="0.5"
                  max="500"
                  step="0.5"
                  value={station.antHeightM}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v) && v >= 0.5) onChange({ ...station, antHeightM: v });
                  }}
                  className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1.5 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400 sm:py-1"
                />
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Settings (Lat/Lon, Sens, Cable Loss) */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-emerald-300"
            >
              <Sliders className="h-3 w-3" />
              {showAdvanced ? 'ซ่อนค่าละเอียด' : 'ปรับค่าละเอียด (Lat/Lon, ความไวรับ, Cable Loss)'}
            </button>

            {showAdvanced && (
              <div className="mt-1.5 space-y-1.5 rounded border border-emerald-500/15 bg-black/35 p-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="mb-0.5 block text-[9.5px] text-slate-400">Lat (WGS84)</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={station.lat}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          onChange({ ...station, lat: Math.max(-80, Math.min(84, v)) });
                        }
                      }}
                      className="font-mono w-full rounded border border-emerald-500/20 bg-[#060c08] px-1.5 py-0.5 text-[10.5px] text-slate-100 outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[9.5px] text-slate-400">Lon (WGS84)</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={station.lon}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          onChange({ ...station, lon: Math.max(-180, Math.min(180, v)) });
                        }
                      }}
                      className="font-mono w-full rounded border border-emerald-500/20 bg-[#060c08] px-1.5 py-0.5 text-[10.5px] text-slate-100 outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="mb-0.5 block text-[9.5px] text-slate-400">ความไวรับ (dBm)</label>
                    <input
                      type="number"
                      min="-140"
                      max="-70"
                      step="1"
                      value={station.rxSensitivityDbm}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) onChange({ ...station, rxSensitivityDbm: v });
                      }}
                      className="font-mono w-full rounded border border-emerald-500/20 bg-[#060c08] px-1.5 py-0.5 text-[10.5px] text-slate-100 outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[9.5px] text-slate-400">Cable Loss (dB)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.5"
                      value={station.cableLossDb}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v >= 0) onChange({ ...station, cableLossDb: v });
                      }}
                      className="font-mono w-full rounded border border-emerald-500/20 bg-[#060c08] px-1.5 py-0.5 text-[10.5px] text-slate-100 outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
