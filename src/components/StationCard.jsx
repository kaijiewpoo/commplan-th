import { useState, useEffect } from 'react';
import { Radio, Antenna, MapPin, Copy, Check, Crosshair } from 'lucide-react';
import { latLonToMgrs, mgrsToLatLon, isInThailand } from '../utils/geo';

export default function StationCard({
  role, // 'tx' | 'rx' | 'relay'
  station,
  onChange,
  radios,
  antennas,
  mode,
  isPickActive,
  onTogglePick,
  groundElevM,
}) {
  const isTx = role === 'tx';
  const isRelay = role === 'relay';
  const [mgrsInput, setMgrsInput] = useState(() => latLonToMgrs(station.lat, station.lon));
  const [mgrsError, setMgrsError] = useState(false);
  const [copied, setCopied] = useState(false);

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

  const handleRadioSelect = (radioId) => {
    const r = radios.find((item) => item.id === radioId);
    if (!r) return;
    onChange({
      ...station,
      radioId: r.id,
      powerW: r.powerW,
      rxSensitivityDbm: r.rxSensitivityDbm,
      cableLossDb: r.cableLossDb,
      antHeightM: r.defaultAntHeightM,
    });
  };

  const handleCopyMgrs = async () => {
    try {
      await navigator.clipboard.writeText(mgrsInput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const inThailand = isInThailand(station.lat, station.lon);
  const accentBorder = isTx
    ? 'border-emerald-500/35'
    : isRelay
      ? 'border-cyan-400/45'
      : 'border-amber-400/35';
  const accentBadge = isTx
    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-400'
    : isRelay
      ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
      : 'border-amber-400/45 bg-amber-500/15 text-amber-400';

  return (
    <div className={`rounded-lg border ${accentBorder} bg-black/35 p-3`}>
      {/* Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-mono inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-bold tracking-wider ${accentBadge}`}
          >
            <MapPin className="h-3 w-3" />
            {isTx ? 'TX แม่ข่าย' : isRelay ? 'RLY ทวนสัญญาณ' : 'RX ลูกข่าย'}
          </span>
          {Number.isFinite(groundElevM) && (
            <span className="font-mono rounded border border-emerald-500/20 bg-emerald-950/40 px-1.5 py-0.5 text-[10px] tracking-wider text-emerald-300">
              ASL {Math.round(groundElevM)}m
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePick}
          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
            isPickActive
              ? isTx
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                : 'border-amber-400 bg-amber-500/25 text-amber-200'
              : 'border-emerald-500/25 bg-[#0a120d]/70 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300'
          }`}
          title="คลิกบนแผนที่เพื่อกำหนดตำแหน่งสถานีนี้"
        >
          <Crosshair className="h-3 w-3" />
          {isPickActive ? 'คลิกแผนที่...' : 'ปักหมุด'}
        </button>
      </div>

      {/* Station Name */}
      <div className="mb-2">
        <label className="mb-0.5 block text-[10px] font-medium text-emerald-400/75">
          ชื่อเรียกขาน / ชื่อสถานี
        </label>
        <input
          type="text"
          value={station.name}
          onChange={(e) => onChange({ ...station, name: e.target.value })}
          className="w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-2.5 py-1 text-xs text-slate-100 outline-none transition focus:border-emerald-400"
        />
      </div>

      {/* Coordinates Lat / Lon */}
      <div className="mb-2 grid grid-cols-2 gap-1.5">
        <div>
          <label className="mb-0.5 block text-[10px] font-medium text-emerald-400/75">
            LAT (WGS84)
          </label>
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
            className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-2 py-1 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400"
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[10px] font-medium text-emerald-400/75">
            LON (WGS84)
          </label>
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
            className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-2 py-1 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      {/* Real-time MGRS */}
      <div className="mb-2">
        <div className="mb-0.5 flex items-center justify-between">
          <label className="text-[10px] font-medium text-emerald-400/75">
            MGRS (Real-time Grid)
          </label>
          {!inThailand && (
            <span className="text-[10px] font-medium text-amber-400">นอกกรอบไทย</span>
          )}
        </div>
        <div className="flex gap-1">
          <input
            type="text"
            value={mgrsInput}
            onChange={(e) => handleMgrsChange(e.target.value)}
            placeholder="47P PR 62366 21280"
            className={`font-mono flex-1 rounded border px-2 py-1 text-[11px] tracking-wider uppercase outline-none transition ${
              mgrsError
                ? 'border-red-500 bg-red-950/40 text-red-300'
                : 'border-emerald-500/30 bg-[#060c08]/90 text-emerald-400 focus:border-emerald-400'
            }`}
          />
          <button
            type="button"
            onClick={handleCopyMgrs}
            className="rounded border border-emerald-500/25 bg-[#0a120d]/80 px-2 text-emerald-400/80 transition hover:border-emerald-400 hover:text-emerald-300"
            title="คัดลอกพิกัด MGRS"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
        {mgrsError && (
          <p className="mt-0.5 text-[10px] text-red-400">รูปแบบ MGRS ไม่ถูกต้อง</p>
        )}
      </div>

      {/* Radio & Antenna Presets */}
      <div className="mb-2 grid grid-cols-1 gap-1.5">
        <div>
          <label className="mb-0.5 flex items-center gap-1 text-[10px] font-medium text-emerald-400/75">
            <Radio className="h-3 w-3" />
            ประเภทวิทยุ
          </label>
          <select
            value={station.radioId}
            onChange={(e) => handleRadioSelect(e.target.value)}
            className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-emerald-400"
          >
            {radios.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {r.powerLabel}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-0.5 flex items-center gap-1 text-[10px] font-medium text-emerald-400/75">
            <Antenna className="h-3 w-3" />
            ประเภทสายอากาศ
          </label>
          <select
            value={station.antennaId}
            onChange={(e) => onChange({ ...station, antennaId: e.target.value })}
            className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-emerald-400"
          >
            {antennas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.gainDbi} dBi{a.id === 'nvis_inv_v' ? ' มุมสูง' : ''})
              </option>
            ))}
          </select>
          {mode === 'AM' && station.antennaId !== 'nvis_inv_v' && station.antennaId !== 'dipole' && (
            <p className="mt-0.5 text-[10px] text-amber-400/90">
              แนะนำสายอากาศ NVIS Inverted-V หรือ Dipole สำหรับ HF
            </p>
          )}
        </div>
      </div>

      {/* Fine-tune parameters */}
      <div className="grid grid-cols-3 gap-1.5">
        {isTx || isRelay ? (
          <div>
            <label className="mb-0.5 block text-[9.5px] font-medium text-emerald-400/75">
              กำลัง (W)
            </label>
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
              className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-1.5 py-1 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400"
            />
          </div>
        ) : (
          <div>
            <label className="mb-0.5 block text-[9.5px] font-medium text-emerald-400/75">
              ไวรับ (dBm)
            </label>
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
              className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-1.5 py-1 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400"
            />
          </div>
        )}

        <div>
          <label className="mb-0.5 block text-[9.5px] font-medium text-emerald-400/75">
            สูงเสา (m)
          </label>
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
            className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-1.5 py-1 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400"
          />
        </div>

        <div>
          <label className="mb-0.5 block text-[9.5px] font-medium text-emerald-400/75">
            Cable (dB)
          </label>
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
            className="font-mono w-full rounded border border-emerald-500/25 bg-[#060c08]/90 px-1.5 py-1 text-[11px] tracking-wider text-slate-100 outline-none focus:border-emerald-400"
          />
        </div>
      </div>
    </div>
  );
}
