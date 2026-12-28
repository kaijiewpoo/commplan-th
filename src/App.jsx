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

import SummaryCards from './components/SummaryCards';
import TacticalMap from './components/TacticalMap';
import StationCard from './components/StationCard';
import ElevationProfileChart from './components/ElevationProfileChart';
import AmPropagationChart from './components/AmPropagationChart';
import LinkBudgetPanel from './components/LinkBudgetPanel';
import PrintReport from './components/PrintReport';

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

  // Separate coordinates state that triggers elevation fetch (debounced on dragend / input)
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

  // Fetch 50-point Elevation Profile whenever committed coords or simulated toggle changes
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

  // Keep elevation synced when user edits lat/lon inputs directly (debounced 550ms)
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

  // Mode switching adjusts default frequency cleanly into valid band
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

  // Load Thai quick scenario
  const handleSelectScenario = (scenario) => {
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

  // Swap Tx and Rx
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

  // Real-time marker drag handler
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

  return (
    <div className="tactical-bg min-h-screen text-slate-100">
      {/* Main Interactive Screen Dashboard */}
      <div className="no-print mx-auto max-w-[1600px] space-y-4 px-3 py-4 sm:px-5 lg:px-6">
        {/* Top Tactical Navigation Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-4 py-3 shadow-lg backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-inner">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  CommPlan TH
                </h1>
                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-300">
                  TACTICAL RF PLANNER
                </span>
              </div>
              <p className="text-xs text-slate-400">
                ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF) พื้นที่ประเทศไทย
              </p>
            </div>
          </div>

          {/* Mode Toggle + Export Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl border border-slate-700/80 bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => handleSwitchMode('FM')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'FM'
                    ? 'bg-emerald-500/20 text-emerald-300 shadow-sm ring-1 ring-emerald-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                โหมด FM (VHF / UHF)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('AM')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'AM'
                    ? 'bg-sky-500/20 text-sky-300 shadow-sm ring-1 ring-sky-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                โหมด AM (HF / NVIS)
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออก CSV
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              <Printer className="h-3.5 w-3.5" />
              พิมพ์รายงาน (PDF)
            </button>
          </div>
        </header>

        {/* Quick Thailand Scenarios Strip */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <MapPinned className="h-3.5 w-3.5 text-sky-400" />
            สถานการณ์จำลองในไทย:
          </span>
          {presets.thailandScenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleSelectScenario(sc)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                activeScenarioId === sc.id
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              {sc.name}
            </button>
          ))}
        </div>

        {/* 5 Key Summary KPI Cards */}
        <SummaryCards
          mode={mode}
          distanceKm={distanceKm}
          bearing={bearing}
          freqMHz={freqMHz}
          fmResult={fmResult}
          amResult={amResult}
        />

        {/* Main Tactical Grid: Left Control Column + Right Map & Analytics */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Left Column: RF Settings + Tx/Rx Stations */}
          <aside className="space-y-4 xl:col-span-4">
            {/* Frequency & Propagation Controls */}
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/80 p-4 shadow-md backdrop-blur">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                  <h2 className="text-sm font-semibold text-slate-100">
                    {mode === 'FM'
                      ? 'ตั้งค่าความถี่ FM (VHF 30–300 / UHF 300–3000 MHz)'
                      : 'ตั้งค่าความถี่ AM (HF 2–30 MHz / NVIS / Skywave)'}
                  </h2>
                </div>
              </div>

              {/* Frequency numeric & slider */}
              <div className="mb-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label className="text-slate-400">ความถี่ปฏิบัติการ (MHz)</label>
                  <span className="font-mono-tech font-bold text-emerald-300">
                    {freqMHz.toFixed(mode === 'AM' ? 3 : 2)} MHz
                  </span>
                </div>
                <div className="flex items-center gap-2">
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
                    className="font-mono-tech w-24 rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-right text-xs font-semibold text-emerald-300 outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* Quick Frequency Presets */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {freqPresets.map((fp) => (
                  <button
                    key={fp.freqMHz}
                    type="button"
                    onClick={() => setFreqMHz(fp.freqMHz)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      Math.abs(freqMHz - fp.freqMHz) < 0.01
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {fp.label}
                  </button>
                ))}
              </div>

              {/* AM Mode Time Slot & Solar Activity */}
              {mode === 'AM' && (
                <div className="space-y-3 border-t border-slate-800 pt-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      ช่วงเวลาปฏิบัติการ (ผลต่อชั้นไอโอโนสเฟียร์ไทย 6°N–20°N)
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TIME_SLOTS.map((slot) => {
                        const Icon =
                          slot.id === 'day' ? Sun : slot.id === 'dawn_dusk' ? Sunset : Moon;
                        const active = timeSlot === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => setTimeSlot(slot.id)}
                            className={`flex flex-col items-center rounded-lg border p-2 text-center transition ${
                              active
                                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                                : 'border-slate-700/80 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                            }`}
                          >
                            <Icon className="mb-1 h-4 w-4" />
                            <span className="text-[11px] font-semibold">{slot.label}</span>
                            <span className="text-[9.5px] opacity-80">{slot.sublabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-slate-400">ระดับกิจกรรมดวงอาทิตย์ (SSN):</label>
                    <select
                      value={solarActivity}
                      onChange={(e) => setSolarActivity(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-sky-500"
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
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      ปรับเป็นความถี่แนะนำ FOT ({amResult.fotMHz.toFixed(2)} MHz)
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Station Tx Card */}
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

            {/* Swap Tx <-> Rx Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleSwapStations}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/90 bg-slate-900 px-3.5 py-1 text-xs font-medium text-slate-300 transition hover:border-sky-500 hover:text-sky-300"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                สลับตำแหน่งสถานี Tx ↔ Rx
              </button>
            </div>

            {/* Station Rx Card */}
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
          </aside>

          {/* Right Column: Interactive Map + Charts + Detailed Link Budget */}
          <main className="space-y-4 xl:col-span-8">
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

            {mode === 'FM' ? (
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
            )}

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
          </main>
        </div>

        {/* Footer */}
        <footer className="border-t border-slate-800/80 pt-3 pb-4 text-center text-[11px] text-slate-500">
          CommPlan TH • ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF) พื้นที่ประเทศไทย • พิกัด WGS84 & MGRS • ข้อมูลภูมิประเทศ Open-Elevation / SRTM30m
        </footer>
      </div>

      {/* Print-Friendly A4 PDF Layout */}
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
    </div>
  );
}
