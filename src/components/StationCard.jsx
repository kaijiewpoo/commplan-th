import { useState, useEffect } from 'react';
import { Radio, Antenna, MapPin, Copy, Check, Crosshair } from 'lucide-react';
import { latLonToMgrs, mgrsToLatLon, isInThailand } from '../utils/geo';

export default function StationCard({
  role, // 'tx' | 'rx'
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
  const [mgrsInput, setMgrsInput] = useState(() => latLonToMgrs(station.lat, station.lon));
  const [mgrsError, setMgrsError] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync displayed MGRS whenever station lat/lon changes externally (e.g., map drag or preset)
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
      // Clipboard API fallback ignored silently
    }
  };

  const inThailand = isInThailand(station.lat, station.lon);
  const accentBorder = isTx ? 'border-emerald-500/35' : 'border-amber-500/35';
  const accentBadge = isTx
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
    : 'bg-amber-500/15 text-amber-300 border-amber-500/35';

  return (
    <div
      className={`rounded-xl border ${accentBorder} bg-slate-900/80 p-4 shadow-md backdrop-blur`}
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono-tech text-xs font-bold ${accentBadge}`}
          >
            <MapPin className="h-3.5 w-3.5" />
            {isTx ? 'Tx แม่ข่าย' : 'Rx ลูกข่าย'}
          </span>
          {Number.isFinite(groundElevM) && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[11px] text-slate-300">
              พื้น {Math.round(groundElevM)} ม.
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePick}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
            isPickActive
              ? isTx
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                : 'border-amber-400 bg-amber-500/25 text-amber-200'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-white'
          }`}
          title="คลิกบนแผนที่เพื่อกำหนดตำแหน่งสถานีนี้"
        >
          <Crosshair className="h-3.5 w-3.5" />
          {isPickActive ? 'กำลังเลือกบนแผนที่...' : 'ปักหมุด'}
        </button>
      </div>

      {/* Station Name */}
      <div className="mb-3">
        <label className="mb-1 block text-[11px] font-medium text-slate-400">
          ชื่อเรียกขาน / ชื่อสถานี
        </label>
        <input
          type="text"
          value={station.name}
          onChange={(e) => onChange({ ...station, name: e.target.value })}
          className="w-full rounded-lg border border-slate-700/90 bg-slate-950/75 px-3 py-1.5 text-sm text-slate-100 outline-none transition focus:border-sky-500"
        />
      </div>

      {/* Coordinates Lat / Lon */}
      <div className="mb-2.5 grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-400">
            ละติจูด (Lat WGS84)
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
            className="font-mono-tech w-full rounded-lg border border-slate-700/90 bg-slate-950/75 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-400">
            ลองจิจูด (Lon WGS84)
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
            className="font-mono-tech w-full rounded-lg border border-slate-700/90 bg-slate-950/75 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Real-time MGRS */}
      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <label className="text-[11px] font-medium text-slate-400">
            พิกัดกริดทหาร (MGRS Real-time)
          </label>
          {!inThailand && (
            <span className="text-[10px] font-medium text-amber-400">นอกกรอบพื้นที่ไทย</span>
          )}
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={mgrsInput}
            onChange={(e) => handleMgrsChange(e.target.value)}
            placeholder="เช่น 47P QR 05421 21893"
            className={`font-mono-tech flex-1 rounded-lg border px-2.5 py-1.5 text-xs uppercase tracking-wider outline-none transition ${
              mgrsError
                ? 'border-rose-500 bg-rose-950/30 text-rose-200'
                : 'border-slate-700/90 bg-slate-950/75 text-cyan-300 focus:border-cyan-400'
            }`}
          />
          <button
            type="button"
            onClick={handleCopyMgrs}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="คัดลอกพิกัด MGRS"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
        {mgrsError && (
          <p className="mt-1 text-[10px] text-rose-400">
            รูปแบบ MGRS ไม่ถูกต้อง (ตัวอย่าง: 47P QR 05421 21893)
          </p>
        )}
      </div>

      {/* Radio Preset */}
      <div className="mb-2.5">
        <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-400">
          <Radio className="h-3 w-3 text-slate-400" />
          ประเภทวิทยุ (Preset)
        </label>
        <select
          value={station.radioId}
          onChange={(e) => handleRadioSelect(e.target.value)}
          className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
        >
          {radios.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} — {r.powerLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Antenna Preset */}
      <div className="mb-3">
        <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-400">
          <Antenna className="h-3 w-3 text-slate-400" />
          ประเภทสายอากาศ
        </label>
        <select
          value={station.antennaId}
          onChange={(e) => onChange({ ...station, antennaId: e.target.value })}
          className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
        >
          {antennas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.gainDbi} dBi{a.id === 'nvis_inv_v' ? ' มุมสูง' : ''})
            </option>
          ))}
        </select>
        {mode === 'AM' && station.antennaId !== 'nvis_inv_v' && station.antennaId !== 'dipole' && (
          <p className="mt-1 text-[10px] text-amber-300/90">
            หมายเหตุ: สำหรับ HF/NVIS แนะนำสายอากาศ NVIS Inverted-V หรือ Dipole แนวนอน
          </p>
        )}
      </div>

      {/* Fine-tune parameters */}
      <div className="grid grid-cols-3 gap-2">
        {isTx ? (
          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              กำลังส่ง (W)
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
              className="font-mono-tech w-full rounded-lg border border-slate-700/80 bg-slate-950/75 px-2 py-1 text-xs text-slate-100 outline-none focus:border-sky-500"
            />
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              ความไว (dBm)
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
              className="font-mono-tech w-full rounded-lg border border-slate-700/80 bg-slate-950/75 px-2 py-1 text-xs text-slate-100 outline-none focus:border-sky-500"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-[10px] font-medium text-slate-400">
            ความสูงเสา (ม.)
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
            className="font-mono-tech w-full rounded-lg border border-slate-700/80 bg-slate-950/75 px-2 py-1 text-xs text-slate-100 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-medium text-slate-400">
            Cable Loss (dB)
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
            className="font-mono-tech w-full rounded-lg border border-slate-700/80 bg-slate-950/75 px-2 py-1 text-xs text-slate-100 outline-none focus:border-sky-500"
          />
        </div>
      </div>
    </div>
  );
}
