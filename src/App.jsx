import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Radio,
  Download,
  Printer,
  SlidersHorizontal,
  Sun,
  Sunset,
  Moon,
  MapPinned,
  ArrowLeftRight,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronUp,
  Mountain,
  Waves,
  Gauge,
  BookOpen,
} from 'lucide-react';
import presets from './data/presets.json';
import {
  haversineDistanceKm,
  calculateBearing,
  latLonToMgrs,
} from './utils/geo';
import { fetchElevationProfile } from './utils/elevation';
import { analyzeFmLink } from './utils/fmPropagation';
import { analyzeAmLink, TIME_SLOTS, SOLAR_LEVELS } from './utils/amPropagation';
import { exportCommPlanCsv } from './utils/exportReport';

import TacticalHudCard from './components/TacticalHudCard';
import SummaryCards from './components/SummaryCards';
import TacticalMap from './components/TacticalMap';
import StationCard from './components/StationCard';
import ElevationProfileChart from './components/ElevationProfileChart';
import AmPropagationChart from './components/AmPropagationChart';
import LinkBudgetPanel from './components/LinkBudgetPanel';
import PrintReport from './components/PrintReport';
import UserGuideModal from './components/UserGuideModal';

function buildStationState(presetStation) {
  const radio =
    presets.radios.find((r) => r.id === presetStation.radioId) || presets.radios[0];
  return {
    name: presetStation.name,
    lat: presetStation.lat,
    lon: presetStation.lon,
    radioId: radio.id,
    antennaId: presetStation.antennaId || radio.defaultAntennaId,
    powerW: radio.powerW,
    rxSensitivityDbm: radio.rxSensitivityDbm,
    cableLossDb: radio.cableLossDb,
    antHeightM: presetStation.antHeightM ?? radio.defaultAntHeightM,
  };
}

export default function App() {
  const initialScenario = presets.thailandScenarios[0];

  const [mode, setMode] = useState(initialScenario.mode); // 'FM' | 'AM'
  const [freqMHz, setFreqMHz] = useState(initialScenario.freqMHz);
  const [timeSlot, setTimeSlot] = useState(initialScenario.timeSlot || 'day');
  const [solarActivity, setSolarActivity] = useState('medium');
  const [activeScenarioId, setActiveScenarioId] = useState(initialScenario.id);

  const [tx, setTx] = useState(() => buildStationState(initialScenario.tx));
  const [rx, setRx] = useState(() => buildStationState(initialScenario.rx));

  const [elevCoords, setElevCoords] = useState({
    txLat: initialScenario.tx.lat,
    txLon: initialScenario.tx.lon,
    rxLat: initialScenario.rx.lat,
    rxLon: initialScenario.rx.lon,
  });

  const [pickMode, setPickMode] = useState(null); // null | 'tx' | 'rx'
  const [forceSimulated, setForceSimulated] = useState(false);
  const [elevationData, setElevationData] = useState(null);
  const [isLoadingElevation, setIsLoadingElevation] = useState(false);

  // Floating HUD Panel Collapse/Expand States
  const [isControlOpen, setIsControlOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isHudStatsCollapsed, setIsHudStatsCollapsed] = useState(false);
  const [isBottomOpen, setIsBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState('chart'); // 'chart' | 'budget'
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const fetchIdRef = useRef(0);

  // Resolve selected radio & antenna objects
  const txRadio = useMemo(
    () => presets.radios.find((r) => r.id === tx.radioId) || presets.radios[0],
    [tx.radioId]
  );
  const rxRadio = useMemo(
    () => presets.radios.find((r) => r.id === rx.radioId) || presets.radios[0],
    [rx.radioId]
  );
  const txAntenna = useMemo(
    () => presets.antennas.find((a) => a.id === tx.antennaId) || presets.antennas[0],
    [tx.antennaId]
  );
  const rxAntenna = useMemo(
    () => presets.antennas.find((a) => a.id === rx.antennaId) || presets.antennas[0],
    [rx.antennaId]
  );

  // Real-time Geospatial Calculations
  const distanceKm = useMemo(
    () => haversineDistanceKm(tx.lat, tx.lon, rx.lat, rx.lon),
    [tx.lat, tx.lon, rx.lat, rx.lon]
  );
  const bearing = useMemo(
    () => calculateBearing(tx.lat, tx.lon, rx.lat, rx.lon),
    [tx.lat, tx.lon, rx.lat, rx.lon]
  );
  const txMgrs = useMemo(() => latLonToMgrs(tx.lat, tx.lon), [tx.lat, tx.lon]);
  const rxMgrs = useMemo(() => latLonToMgrs(rx.lat, rx.lon), [rx.lat, rx.lon]);

  // Fetch 50-point Elevation Profile
  const loadElevation = useCallback(async (coords, simulatedFlag) => {
    const reqId = ++fetchIdRef.current;
    setIsLoadingElevation(true);
    try {
      const result = await fetchElevationProfile(
        { lat: coords.txLat, lon: coords.txLon },
        { lat: coords.rxLat, lon: coords.rxLon },
        { numPoints: 50, forceSimulated: simulatedFlag }
      );
      if (reqId === fetchIdRef.current) {
        setElevationData(result);
      }
    } finally {
      if (reqId === fetchIdRef.current) {
        setIsLoadingElevation(false);
      }
    }
  }, []);

  useEffect(() => {
    loadElevation(elevCoords, forceSimulated);
  }, [elevCoords, forceSimulated, loadElevation]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setElevCoords((prev) => {
        if (
          prev.txLat === tx.lat &&
          prev.txLon === tx.lon &&
          prev.rxLat === rx.lat &&
          prev.rxLon === rx.lon
        ) {
          return prev;
        }
        return {
          txLat: tx.lat,
          txLon: tx.lon,
          rxLat: rx.lat,
          rxLon: rx.lon,
        };
      });
    }, 550);
    return () => clearTimeout(timer);
  }, [tx.lat, tx.lon, rx.lat, rx.lon]);

  // FM Propagation & Link Budget Analysis
  const fmResult = useMemo(() => {
    if (!elevationData?.points) return null;
    return analyzeFmLink({
      elevationPoints: elevationData.points,
      totalDistanceKm: distanceKm,
      freqMHz: mode === 'FM' ? freqMHz : Math.max(30, freqMHz),
      txAntHeightM: tx.antHeightM,
      rxAntHeightM: rx.antHeightM,
      txPowerW: tx.powerW,
      txGainDbi: txAntenna.gainDbi,
      rxGainDbi: rxAntenna.gainDbi,
      txCableLossDb: tx.cableLossDb,
      rxCableLossDb: rx.cableLossDb,
      rxSensitivityDbm: rx.rxSensitivityDbm,
    });
  }, [
    elevationData,
    distanceKm,
    mode,
    freqMHz,
    tx.antHeightM,
    rx.antHeightM,
    tx.powerW,
    txAntenna.gainDbi,
    rxAntenna.gainDbi,
    tx.cableLossDb,
    rx.cableLossDb,
    rx.rxSensitivityDbm,
  ]);

  // AM (HF/NVIS/Skywave) Propagation Analysis
  const amResult = useMemo(() => {
    const hfFreq = mode === 'AM' ? Math.max(2, Math.min(30, freqMHz)) : 7.1;
    return analyzeAmLink({
      distanceKm,
      txLat: tx.lat,
      rxLat: rx.lat,
      freqMHz: hfFreq,
      timeSlot,
      solarActivity,
      txPowerW: tx.powerW,
      txAntenna,
      rxAntenna,
      txCableLossDb: tx.cableLossDb,
      rxCableLossDb: rx.cableLossDb,
    });
  }, [
    distanceKm,
    tx.lat,
    rx.lat,
    mode,
    freqMHz,
    timeSlot,
    solarActivity,
    tx.powerW,
    txAntenna,
    rxAntenna,
    tx.cableLossDb,
    rx.cableLossDb,
  ]);

  const handleSwitchMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setActiveScenarioId('');
    if (nextMode === 'FM') {
      if (freqMHz < 30 || freqMHz > 3000) setFreqMHz(145.0);
    } else {
      if (freqMHz < 2 || freqMHz > 30) setFreqMHz(7.1);
    }
  };

  const handleSelectScenario = (scenarioId) => {
    const scenario = presets.thailandScenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;
    setActiveScenarioId(scenario.id);
    setMode(scenario.mode);
    setFreqMHz(scenario.freqMHz);
    if (scenario.timeSlot) setTimeSlot(scenario.timeSlot);
    const nextTx = buildStationState(scenario.tx);
    const nextRx = buildStationState(scenario.rx);
    setTx(nextTx);
    setRx(nextRx);
    setElevCoords({
      txLat: nextTx.lat,
      txLon: nextTx.lon,
      rxLat: nextRx.lat,
      rxLon: nextRx.lon,
    });
  };

  const handleSwapStations = () => {
    const oldTx = { ...tx };
    const oldRx = { ...rx };
    setTx(oldRx);
    setRx(oldTx);
    setElevCoords({
      txLat: oldRx.lat,
      txLon: oldRx.lon,
      rxLat: oldTx.lat,
      rxLon: oldTx.lon,
    });
  };

  const handleMoveStation = useCallback((role, lat, lon) => {
    setActiveScenarioId('');
    if (role === 'tx') {
      setTx((prev) => ({ ...prev, lat, lon }));
    } else {
      setRx((prev) => ({ ...prev, lat, lon }));
    }
  }, []);

  const handleMoveStationEnd = useCallback((role, lat, lon) => {
    setActiveScenarioId('');
    if (role === 'tx') {
      setTx((prev) => ({ ...prev, lat, lon }));
      setElevCoords((prev) => ({ ...prev, txLat: lat, txLon: lon }));
    } else {
      setRx((prev) => ({ ...prev, lat, lon }));
      setElevCoords((prev) => ({ ...prev, rxLat: lat, rxLon: lon }));
    }
  }, []);

  const handleExportCsv = () => {
    exportCommPlanCsv({
      mode,
      freqMHz,
      tx,
      rx,
      txMgrs,
      rxMgrs,
      txRadio,
      rxRadio,
      txAntenna,
      rxAntenna,
      distanceKm,
      bearing,
      fmResult,
      amResult,
    });
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const freqPresets = mode === 'FM' ? presets.fmFrequencyPresets : presets.amFrequencyPresets;
  const minFreq = mode === 'FM' ? 30 : 2;
  const maxFreq = mode === 'FM' ? 3000 : 30;
  const freqStep = mode === 'FM' ? 0.25 : 0.05;

  const activeResult = mode === 'FM' ? fmResult : amResult;
  const statusBadgeColor =
    activeResult?.statusCode === 'blocked'
      ? 'border-red-500/50 bg-red-950/50 text-red-400'
      : activeResult?.statusCode === 'weak'
        ? 'border-amber-400/50 bg-amber-950/50 text-amber-400'
        : 'border-emerald-400/50 bg-emerald-950/50 text-emerald-400';

  // Left inset for floating top-stats and bottom-dock when desktop drawer is open
  const rightPanelsLeftClass = isControlOpen ? 'left-3 lg:left-[356px]' : 'left-3';

  return (
    <>
      {/* Full-Screen Military HUD Viewport (100% h-screen w-screen overflow-hidden) */}
      <div className="no-print relative h-screen w-screen overflow-hidden bg-[#050a07] text-slate-100">
        {/* Layer 0: 100% Full-Screen Leaflet Map */}
        <TacticalMap
          tx={tx}
          rx={rx}
          mode={mode}
          distanceKm={distanceKm}
          bearing={bearing}
          fmResult={fmResult}
          amResult={amResult}
          pickMode={pickMode}
          onMoveStation={handleMoveStation}
          onMoveStationEnd={handleMoveStationEnd}
          onClearPickMode={() => setPickMode(null)}
        />

        {/* Subtle non-interactive HUD Vignette */}
        <div
          aria-hidden="true"
          className="hud-scanlines pointer-events-none absolute inset-0 z-[500] shadow-[inset_0_0_90px_rgba(0,0,0,0.55)]"
        />

        {/* TOP FLOATING COMMAND HEADER */}
        <header className="pointer-events-none fixed top-2.5 right-3 left-3 z-[1120]">
          <TacticalHudCard className="pointer-events-auto px-3 py-1.5" bracketSize="h-2.5 w-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Brand + Control Drawer Toggle */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsControlOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-xs font-semibold text-emerald-400 transition hover:border-emerald-400 hover:bg-emerald-500/25"
                  title={isControlOpen ? 'พับเก็บแผงควบคุมสถานี' : 'เปิดแผงควบคุมสถานี'}
                >
                  {isControlOpen ? (
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">แผงควบคุม</span>
                </button>

                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded border border-emerald-400/50 bg-emerald-500/15 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.3)]">
                    <Radio className="h-4 w-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-sm font-bold tracking-wider text-slate-100">
                        COMMPLAN TH
                      </span>
                      <span className="hidden rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-widest text-emerald-400 md:inline">
                        ATAK HUD
                      </span>
                    </div>
                    <p className="hidden text-[10px] text-slate-400 xl:block">
                      ศูนย์วางแผนสื่อสารวิทยุ AM (HF/NVIS) & FM (VHF/UHF) ประเทศไทย
                    </p>
                  </div>
                </div>
              </div>

              {/* Center: Mode Switcher + Scenario Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded border border-emerald-500/30 bg-black/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('FM')}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                      mode === 'FM'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)] ring-1 ring-emerald-400/60'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    FM (VHF/UHF)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('AM')}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                      mode === 'AM'
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)] ring-1 ring-emerald-400/60'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    AM (HF/NVIS)
                  </button>
                </div>

                {/* Quick Thailand Scenario Dropdown */}
                <div className="hidden items-center gap-1 rounded border border-emerald-500/25 bg-black/45 px-2 py-1 md:flex">
                  <MapPinned className="h-3.5 w-3.5 text-emerald-400" />
                  <select
                    aria-label="เลือกสถานการณ์จำลองในไทย"
                    value={activeScenarioId}
                    onChange={(e) => handleSelectScenario(e.target.value)}
                    className="bg-transparent text-[11px] font-medium text-slate-100 outline-none"
                  >
                    <option value="" className="bg-[#0a120d] text-slate-400">
                      — พิกัดกำหนดเอง —
                    </option>
                    {presets.thailandScenarios.map((sc) => (
                      <option key={sc.id} value={sc.id} className="bg-[#0a120d] text-slate-100">
                        {sc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right: Guide + Export CSV & Print PDF */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsGuideOpen(true)}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/20"
                  title="เปิดคู่มือแนะนำการใช้งาน"
                >
                  <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">คู่มือใช้งาน</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300"
                  title="ส่งออกรายงานแผนการสื่อสารเป็นไฟล์ CSV"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                  title="พิมพ์รายงานแบบ Print-friendly PDF"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">พิมพ์ PDF</span>
                </button>
              </div>
            </div>
          </TacticalHudCard>
        </header>

        {/* FLOATING HUD STATS STRIP (Top-Center / Top-Right below Header) */}
        <div
          className={`pointer-events-none fixed top-[60px] right-3 z-[1080] transition-all duration-200 ${rightPanelsLeftClass}`}
        >
          <div className="pointer-events-auto">
            <SummaryCards
              mode={mode}
              distanceKm={distanceKm}
              bearing={bearing}
              freqMHz={freqMHz}
              fmResult={fmResult}
              amResult={amResult}
              collapsed={isHudStatsCollapsed}
              onToggleCollapse={() => setIsHudStatsCollapsed((v) => !v)}
            />
          </div>
        </div>

        {/* LEFT FLOATING CONTROL PANEL (Collapsible Glass Drawer) */}
        {isControlOpen && (
          <aside className="fixed top-[60px] bottom-3 left-3 z-[1110] flex w-[332px] max-w-[calc(100vw-24px)] flex-col">
            <TacticalHudCard className="flex h-full flex-col overflow-hidden" bracketSize="h-3 w-3">
              {/* Drawer Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-emerald-500/25 bg-black/35 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-mono text-xs font-bold tracking-wider text-emerald-400">
                    CONTROL PANEL
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsControlOpen(false)}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/25 bg-black/40 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:border-emerald-400 hover:text-emerald-300"
                  title="พับเก็บแผงควบคุม"
                >
                  พับเก็บ
                  <PanelLeftClose className="h-3 w-3" />
                </button>
              </div>

              {/* Scrollable Controls Body */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                {/* Mobile Scenario Selector */}
                <div className="md:hidden">
                  <label className="mb-1 block text-[10px] font-medium text-emerald-400/80">
                    สถานการณ์จำลองในไทย
                  </label>
                  <select
                    value={activeScenarioId}
                    onChange={(e) => handleSelectScenario(e.target.value)}
                    className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1 text-xs text-slate-100 outline-none focus:border-emerald-400"
                  >
                    <option value="">— พิกัดกำหนดเอง —</option>
                    {presets.thailandScenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Frequency & Propagation Box */}
                <div className="rounded-lg border border-emerald-500/25 bg-black/35 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-emerald-400">
                      {mode === 'FM' ? 'ความถี่ FM (VHF/UHF)' : 'ความถี่ AM (HF 2–30 MHz)'}
                    </span>
                    <span className="font-mono font-bold tracking-wider text-emerald-400">
                      {freqMHz.toFixed(mode === 'AM' ? 3 : 2)} MHz
                    </span>
                  </div>

                  <div className="mb-2 flex items-center gap-2">
                    <input
                      type="range"
                      min={minFreq}
                      max={mode === 'FM' ? 1000 : maxFreq}
                      step={freqStep}
                      value={Math.min(mode === 'FM' ? 1000 : maxFreq, freqMHz)}
                      onChange={(e) => setFreqMHz(parseFloat(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
                    />
                    <input
                      type="number"
                      min={minFreq}
                      max={maxFreq}
                      step={freqStep}
                      value={freqMHz}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          setFreqMHz(Math.max(minFreq, Math.min(maxFreq, v)));
                        }
                      }}
                      className="font-mono w-20 rounded border border-emerald-500/30 bg-[#060c08] px-1.5 py-0.5 text-right text-[11px] font-bold tracking-wider text-emerald-400 outline-none focus:border-emerald-400"
                    />
                  </div>

                  {/* Quick Frequency Presets */}
                  <div className="flex flex-wrap gap-1">
                    {freqPresets.map((fp) => (
                      <button
                        key={fp.freqMHz}
                        type="button"
                        onClick={() => setFreqMHz(fp.freqMHz)}
                        className={`font-mono rounded border px-1.5 py-0.5 text-[10px] tracking-wider transition ${
                          Math.abs(freqMHz - fp.freqMHz) < 0.01
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-300'
                            : 'border-emerald-500/20 bg-black/40 text-slate-300 hover:border-emerald-400/50'
                        }`}
                        title={fp.label}
                      >
                        {fp.freqMHz} MHz
                      </button>
                    ))}
                  </div>

                  {/* AM Mode Time Slot & Solar Activity */}
                  {mode === 'AM' && (
                    <div className="mt-2.5 space-y-2 border-t border-emerald-500/20 pt-2">
                      <div className="grid grid-cols-3 gap-1">
                        {TIME_SLOTS.map((slot) => {
                          const Icon =
                            slot.id === 'day' ? Sun : slot.id === 'dawn_dusk' ? Sunset : Moon;
                          const active = timeSlot === slot.id;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => setTimeSlot(slot.id)}
                              className={`flex flex-col items-center rounded border p-1.5 text-center transition ${
                                active
                                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                  : 'border-emerald-500/20 bg-black/40 text-slate-400 hover:border-emerald-500/45 hover:text-slate-200'
                              }`}
                            >
                              <Icon className="mb-0.5 h-3.5 w-3.5" />
                              <span className="text-[10px] font-semibold">{slot.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">กิจกรรมดวงอาทิตย์:</span>
                        <select
                          value={solarActivity}
                          onChange={(e) => setSolarActivity(e.target.value)}
                          className="rounded border border-emerald-500/25 bg-[#060c08] px-2 py-0.5 text-[10.5px] text-slate-200 outline-none focus:border-emerald-400"
                        >
                          {SOLAR_LEVELS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {amResult && (
                        <button
                          type="button"
                          onClick={() => setFreqMHz(amResult.fotMHz)}
                          className="flex w-full items-center justify-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/15 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                        >
                          <Sparkles className="h-3 w-3" />
                          ใช้ FOT แนะนำ ({amResult.fotMHz.toFixed(2)} MHz)
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Station Tx */}
                <StationCard
                  role="tx"
                  station={tx}
                  onChange={(next) => {
                    setActiveScenarioId('');
                    setTx(next);
                  }}
                  radios={presets.radios}
                  antennas={presets.antennas}
                  mode={mode}
                  isPickActive={pickMode === 'tx'}
                  onTogglePick={() => setPickMode((p) => (p === 'tx' ? null : 'tx'))}
                  groundElevM={fmResult?.txGroundM}
                />

                {/* Swap Stations */}
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleSwapStations}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-black/50 px-3 py-0.5 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/15"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    สลับ Tx ↔ Rx
                  </button>
                </div>

                {/* Station Rx */}
                <StationCard
                  role="rx"
                  station={rx}
                  onChange={(next) => {
                    setActiveScenarioId('');
                    setRx(next);
                  }}
                  radios={presets.radios}
                  antennas={presets.antennas}
                  mode={mode}
                  isPickActive={pickMode === 'rx'}
                  onTogglePick={() => setPickMode((p) => (p === 'rx' ? null : 'rx'))}
                  groundElevM={fmResult?.rxGroundM}
                />
              </div>
            </TacticalHudCard>
          </aside>
        )}

        {/* BOTTOM FLOATING ELEVATION PROFILE / AM CHART & LINK BUDGET DOCK */}
        <section
          aria-label="กราฟวิเคราะห์การแพร่กระจายคลื่นและ Link Budget"
          className={`pointer-events-none fixed right-3 bottom-3 z-[1090] transition-all duration-200 ${rightPanelsLeftClass}`}
        >
          <TacticalHudCard
            className="pointer-events-auto overflow-hidden"
            bracketSize="h-3 w-3"
          >
            {/* Dock Header with Tabs & Collapse/Expand */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/20 bg-black/35 px-3 py-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBottomTab('chart');
                    setIsBottomOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                    bottomTab === 'chart' && isBottomOpen
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-transparent text-slate-400 hover:border-emerald-500/25 hover:text-slate-200'
                  }`}
                >
                  {mode === 'FM' ? (
                    <>
                      <Mountain className="h-3.5 w-3.5 text-emerald-400" />
                      กราฟหน้าตัดภูมิประเทศ (Elevation Profile)
                    </>
                  ) : (
                    <>
                      <Waves className="h-3.5 w-3.5 text-emerald-400" />
                      พยากรณ์ความถี่ HF 24 ชม. & มุมยิง
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBottomTab('budget');
                    setIsBottomOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                    bottomTab === 'budget' && isBottomOpen
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-transparent text-slate-400 hover:border-emerald-500/25 hover:text-slate-200'
                  }`}
                >
                  <Gauge className="h-3.5 w-3.5 text-emerald-400" />
                  {mode === 'FM' ? 'Link Budget & Radio Horizon' : 'สรุปคลื่น HF & Skip Zone'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {activeResult && (
                  <span
                    className={`hidden rounded border px-2 py-0.5 text-[10.5px] font-bold sm:inline-block ${statusBadgeColor}`}
                  >
                    {activeResult.status}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setIsBottomOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 py-0.5 text-[11px] font-medium text-emerald-400 transition hover:border-emerald-400 hover:bg-emerald-500/15"
                  title={isBottomOpen ? 'พับเก็บแผงกราฟ' : 'ขยายแผงกราฟ'}
                >
                  {isBottomOpen ? (
                    <>
                      พับเก็บ
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      ขยายกราฟ
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Dock Content */}
            {isBottomOpen && (
              <div className="max-h-[34vh] overflow-y-auto px-3 py-2.5 sm:max-h-[38vh]">
                {bottomTab === 'chart' ? (
                  mode === 'FM' ? (
                    <ElevationProfileChart
                      fmResult={fmResult}
                      elevationMeta={elevationData}
                      isLoadingElevation={isLoadingElevation}
                      forceSimulated={forceSimulated}
                      onToggleSimulated={() => setForceSimulated((v) => !v)}
                      onRefreshElevation={() => loadElevation(elevCoords, forceSimulated)}
                    />
                  ) : (
                    <AmPropagationChart
                      amResult={amResult}
                      freqMHz={freqMHz}
                      distanceKm={distanceKm}
                    />
                  )
                ) : (
                  <LinkBudgetPanel
                    mode={mode}
                    fmResult={fmResult}
                    amResult={amResult}
                    tx={tx}
                    rx={rx}
                    txAntenna={txAntenna}
                    rxAntenna={rxAntenna}
                    distanceKm={distanceKm}
                    onApplyRecommendedFreq={(f) => setFreqMHz(f)}
                  />
                )}
              </div>
            )}
          </TacticalHudCard>
        </section>
        {/* Built-in Tactical User Guide Modal */}
        <UserGuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          currentMode={mode}
        />
      </div>

      {/* Print-Friendly A4 PDF Report */}
      <PrintReport
        mode={mode}
        freqMHz={freqMHz}
        tx={tx}
        rx={rx}
        txMgrs={txMgrs}
        rxMgrs={rxMgrs}
        txRadio={txRadio}
        rxRadio={rxRadio}
        txAntenna={txAntenna}
        rxAntenna={rxAntenna}
        distanceKm={distanceKm}
        bearing={bearing}
        fmResult={fmResult}
        amResult={amResult}
        elevationMeta={elevationData}
      />
    </>
  );
}
