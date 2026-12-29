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
  Share2,
  Check,
  RadioTower,
  BookmarkPlus,
  Trash2,
  Globe,
  FileCode2,
  Loader2,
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
import { fetchNoaaSpaceWeather } from './utils/spaceWeather';
import { exportCommPlanCsv } from './utils/exportReport';
import { exportCommPlanKml } from './utils/exportKml';
import {
  buildShareUrl,
  parseShareUrl,
  loadSavedPlans,
  savePlanToStorage,
  deleteSavedPlan,
} from './utils/planStorage';

import TacticalHudCard from './components/TacticalHudCard';
import SummaryCards from './components/SummaryCards';
import TacticalMap from './components/TacticalMap';
import StationCard from './components/StationCard';
import ElevationProfileChart from './components/ElevationProfileChart';
import AmPropagationChart from './components/AmPropagationChart';
import LinkBudgetPanel from './components/LinkBudgetPanel';
import PrintReport from './components/PrintReport';
import { computePrintMapLayout, preloadPrintMapTiles } from './components/PrintMapView';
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

function getInitialBootState() {
  const shared = typeof window !== 'undefined' ? parseShareUrl(window.location.search) : null;
  if (shared) {
    const relayObj = shared.relay
      ? buildStationState(shared.relay)
      : buildStationState({
          name: 'สถานีทวนสัญญาณ (Relay)',
          lat: Number(((shared.tx.lat + shared.rx.lat) / 2).toFixed(5)),
          lon: Number(((shared.tx.lon + shared.rx.lon) / 2).toFixed(5)),
          radioId: 'base',
          antennaId: 'collinear',
          antHeightM: 20,
        });
    return {
      scenarioId: '',
      mode: shared.mode,
      freqMHz: shared.freqMHz,
      timeSlot: shared.timeSlot,
      solarActivity: shared.solarActivity,
      clutterId: shared.clutterId,
      tx: buildStationState(shared.tx),
      rx: buildStationState(shared.rx),
      relayEnabled: shared.relayEnabled,
      relay: relayObj,
    };
  }

  const sc = presets.thailandScenarios[0];
  return {
    scenarioId: sc.id,
    mode: sc.mode,
    freqMHz: sc.freqMHz,
    timeSlot: sc.timeSlot || 'day',
    solarActivity: 'medium',
    clutterId: 'open',
    tx: buildStationState(sc.tx),
    rx: buildStationState(sc.rx),
    relayEnabled: Boolean(sc.relayEnabled),
    relay: buildStationState(
      sc.relay || {
        name: 'สถานีทวนสัญญาณ (Relay)',
        lat: Number(((sc.tx.lat + sc.rx.lat) / 2).toFixed(5)),
        lon: Number(((sc.tx.lon + sc.rx.lon) / 2).toFixed(5)),
        radioId: 'base',
        antennaId: 'collinear',
        antHeightM: 20,
      }
    ),
  };
}

export default function App() {
  const boot = useMemo(() => getInitialBootState(), []);

  const [mode, setMode] = useState(boot.mode); // 'FM' | 'AM'
  const [freqMHz, setFreqMHz] = useState(boot.freqMHz);
  const [timeSlot, setTimeSlot] = useState(boot.timeSlot);
  const [solarActivity, setSolarActivity] = useState(boot.solarActivity);
  const [clutterId, setClutterId] = useState(boot.clutterId);
  const [activeScenarioId, setActiveScenarioId] = useState(boot.scenarioId);

  const [tx, setTx] = useState(boot.tx);
  const [rx, setRx] = useState(boot.rx);
  const [relayEnabled, setRelayEnabled] = useState(boot.relayEnabled);
  const [relay, setRelay] = useState(boot.relay);
  const [activeRelayLeg, setActiveRelayLeg] = useState('leg1'); // 'leg1' | 'leg2'

  const [elevCoords, setElevCoords] = useState({
    txLat: boot.tx.lat,
    txLon: boot.tx.lon,
    rxLat: boot.rx.lat,
    rxLon: boot.rx.lon,
    relayLat: boot.relay.lat,
    relayLon: boot.relay.lon,
    relayEnabled: boot.relayEnabled,
  });

  const [pickMode, setPickMode] = useState(null); // null | 'tx' | 'rx' | 'relay'
  const [forceSimulated, setForceSimulated] = useState(false);

  // Elevation state: direct & 2-leg relay
  const [elevationData, setElevationData] = useState(null);
  const [leg1Elevation, setLeg1Elevation] = useState(null);
  const [leg2Elevation, setLeg2Elevation] = useState(null);
  const [isLoadingElevation, setIsLoadingElevation] = useState(false);

  // Real-time NOAA Space Weather for AM mode
  const [spaceWeather, setSpaceWeather] = useState(null);
  const [useLiveSpaceWeather, setUseLiveSpaceWeather] = useState(true);

  // Saved Plans, Map Base Layer & Share/Print state
  const [savedPlans, setSavedPlans] = useState(() => loadSavedPlans());
  const [shareCopied, setShareCopied] = useState(false);
  const [baseLayerKey, setBaseLayerKey] = useState('osm_tactical');
  const [isPreparingPdf, setIsPreparingPdf] = useState(false);

  // Floating HUD Panel States
  const [isControlOpen, setIsControlOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isHudStatsCollapsed, setIsHudStatsCollapsed] = useState(false);
  const [isBottomOpen, setIsBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState('chart'); // 'chart' | 'budget'
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const fetchIdRef = useRef(0);

  // Fetch NOAA Live Space Weather once on startup
  useEffect(() => {
    let alive = true;
    fetchNoaaSpaceWeather().then((data) => {
      if (alive) setSpaceWeather(data);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Resolve presets
  const txRadio = useMemo(
    () => presets.radios.find((r) => r.id === tx.radioId) || presets.radios[0],
    [tx.radioId]
  );
  const rxRadio = useMemo(
    () => presets.radios.find((r) => r.id === rx.radioId) || presets.radios[0],
    [rx.radioId]
  );
  const relayRadio = useMemo(
    () => presets.radios.find((r) => r.id === relay.radioId) || presets.radios[0],
    [relay.radioId]
  );
  const txAntenna = useMemo(
    () => presets.antennas.find((a) => a.id === tx.antennaId) || presets.antennas[0],
    [tx.antennaId]
  );
  const rxAntenna = useMemo(
    () => presets.antennas.find((a) => a.id === rx.antennaId) || presets.antennas[0],
    [rx.antennaId]
  );
  const relayAntenna = useMemo(
    () => presets.antennas.find((a) => a.id === relay.antennaId) || presets.antennas[0],
    [relay.antennaId]
  );
  const clutterProfile = useMemo(
    () => presets.clutterProfiles.find((c) => c.id === clutterId) || presets.clutterProfiles[0],
    [clutterId]
  );

  // Geospatial calculations
  const distanceKm = useMemo(
    () => haversineDistanceKm(tx.lat, tx.lon, rx.lat, rx.lon),
    [tx.lat, tx.lon, rx.lat, rx.lon]
  );
  const leg1DistKm = useMemo(
    () => haversineDistanceKm(tx.lat, tx.lon, relay.lat, relay.lon),
    [tx.lat, tx.lon, relay.lat, relay.lon]
  );
  const leg2DistKm = useMemo(
    () => haversineDistanceKm(relay.lat, relay.lon, rx.lat, rx.lon),
    [relay.lat, relay.lon, rx.lat, rx.lon]
  );
  const bearing = useMemo(
    () => calculateBearing(tx.lat, tx.lon, rx.lat, rx.lon),
    [tx.lat, tx.lon, rx.lat, rx.lon]
  );
  const txMgrs = useMemo(() => latLonToMgrs(tx.lat, tx.lon), [tx.lat, tx.lon]);
  const rxMgrs = useMemo(() => latLonToMgrs(rx.lat, rx.lon), [rx.lat, rx.lon]);
  const relayMgrs = useMemo(() => latLonToMgrs(relay.lat, relay.lon), [relay.lat, relay.lon]);

  // Fetch Elevation Profiles (direct or 2-leg relay)
  const loadElevation = useCallback(async (coords, simulatedFlag) => {
    const reqId = ++fetchIdRef.current;
    setIsLoadingElevation(true);
    try {
      if (coords.relayEnabled) {
        const [r1, r2] = await Promise.all([
          fetchElevationProfile(
            { lat: coords.txLat, lon: coords.txLon },
            { lat: coords.relayLat, lon: coords.relayLon },
            { numPoints: 50, forceSimulated: simulatedFlag }
          ),
          fetchElevationProfile(
            { lat: coords.relayLat, lon: coords.relayLon },
            { lat: coords.rxLat, lon: coords.rxLon },
            { numPoints: 50, forceSimulated: simulatedFlag }
          ),
        ]);
        if (reqId === fetchIdRef.current) {
          setLeg1Elevation(r1);
          setLeg2Elevation(r2);
          setElevationData(r1);
        }
      } else {
        const result = await fetchElevationProfile(
          { lat: coords.txLat, lon: coords.txLon },
          { lat: coords.rxLat, lon: coords.rxLon },
          { numPoints: 50, forceSimulated: simulatedFlag }
        );
        if (reqId === fetchIdRef.current) {
          setElevationData(result);
        }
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

  // Debounced sync when typing coordinates
  useEffect(() => {
    const timer = setTimeout(() => {
      setElevCoords((prev) => {
        if (
          prev.txLat === tx.lat &&
          prev.txLon === tx.lon &&
          prev.rxLat === rx.lat &&
          prev.rxLon === rx.lon &&
          prev.relayLat === relay.lat &&
          prev.relayLon === relay.lon &&
          prev.relayEnabled === relayEnabled
        ) {
          return prev;
        }
        return {
          txLat: tx.lat,
          txLon: tx.lon,
          rxLat: rx.lat,
          rxLon: rx.lon,
          relayLat: relay.lat,
          relayLon: relay.lon,
          relayEnabled,
        };
      });
    }, 550);
    return () => clearTimeout(timer);
  }, [tx.lat, tx.lon, rx.lat, rx.lon, relay.lat, relay.lon, relayEnabled]);

  // Direct FM Propagation Analysis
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
      clutterLossDb: clutterProfile.lossDb,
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
    clutterProfile.lossDb,
  ]);

  // 2-Leg FM Relay Analysis
  const relaySummary = useMemo(() => {
    if (!relayEnabled || mode !== 'FM' || !leg1Elevation?.points || !leg2Elevation?.points) {
      return null;
    }

    const leg1 = analyzeFmLink({
      elevationPoints: leg1Elevation.points,
      totalDistanceKm: leg1DistKm,
      freqMHz,
      txAntHeightM: tx.antHeightM,
      rxAntHeightM: relay.antHeightM,
      txPowerW: tx.powerW,
      txGainDbi: txAntenna.gainDbi,
      rxGainDbi: relayAntenna.gainDbi,
      txCableLossDb: tx.cableLossDb,
      rxCableLossDb: relay.cableLossDb,
      rxSensitivityDbm: relay.rxSensitivityDbm,
      clutterLossDb: clutterProfile.lossDb,
    });

    const leg2 = analyzeFmLink({
      elevationPoints: leg2Elevation.points,
      totalDistanceKm: leg2DistKm,
      freqMHz,
      txAntHeightM: relay.antHeightM,
      rxAntHeightM: rx.antHeightM,
      txPowerW: relay.powerW,
      txGainDbi: relayAntenna.gainDbi,
      rxGainDbi: rxAntenna.gainDbi,
      txCableLossDb: relay.cableLossDb,
      rxCableLossDb: rx.cableLossDb,
      rxSensitivityDbm: rx.rxSensitivityDbm,
      clutterLossDb: clutterProfile.lossDb,
    });

    const codes = [leg1?.statusCode, leg2?.statusCode];
    let statusCode = 'clear';
    let status = 'ติดต่อได้ผ่านรีเลย์';
    let statusReason = `ทั้งสองช่วงเชื่อมโยงผ่าน ${relay.name} ปลอดโปร่ง (ช่วง 1: ${leg1DistKm.toFixed(1)} กม., ช่วง 2: ${leg2DistKm.toFixed(1)} กม.)`;
    let recommendation = 'จุดตั้งสถานีทวนสัญญาณเหมาะสม สามารถถ่ายทอดสัญญาณข้ามแนวภูเขาได้ชัดเจน';

    if (codes.includes('blocked')) {
      statusCode = 'blocked';
      status = 'ติดภูเขา (บางช่วง)';
      const blockedLegs = [
        leg1?.statusCode === 'blocked' ? 'ช่วงที่ 1 (Tx→RLY)' : null,
        leg2?.statusCode === 'blocked' ? 'ช่วงที่ 2 (RLY→Rx)' : null,
      ]
        .filter(Boolean)
        .join(' และ ');
      statusReason = `พบภูเขาบดบังใน${blockedLegs}`;
      recommendation = 'ลองลากหมุด RLY (สีฟ้า) บนแผนที่ขึ้นสู่ยอดเขาที่สูงกว่าหรือเพิ่มความสูงเสา Relay';
    } else if (codes.includes('weak')) {
      statusCode = 'weak';
      status = 'สัญญาณอ่อน (รีเลย์)';
      statusReason = `ช่วง 1: ${leg1?.status} (${leg1?.rxPowerDbm?.toFixed(1)} dBm) • ช่วง 2: ${leg2?.status} (${leg2?.rxPowerDbm?.toFixed(1)} dBm)`;
      recommendation = 'แนะนำเพิ่มความสูงเสา Relay หรือเปลี่ยนสายอากาศเป็น Collinear/Yagi เพื่อเพิ่ม Fade Margin';
    }

    return {
      leg1,
      leg2,
      leg1DistKm,
      leg2DistKm,
      totalDistKm: leg1DistKm + leg2DistKm,
      status,
      statusCode,
      statusReason,
      recommendation,
    };
  }, [
    relayEnabled,
    mode,
    leg1Elevation,
    leg2Elevation,
    leg1DistKm,
    leg2DistKm,
    freqMHz,
    tx,
    rx,
    relay,
    txAntenna,
    rxAntenna,
    relayAntenna,
    clutterProfile.lossDb,
  ]);

  // AM Propagation Analysis (with NOAA Live Space Weather support)
  const amResult = useMemo(() => {
    const hfFreq = mode === 'AM' ? Math.max(2, Math.min(30, freqMHz)) : 7.1;
    return analyzeAmLink({
      distanceKm,
      txLat: tx.lat,
      rxLat: rx.lat,
      freqMHz: hfFreq,
      timeSlot,
      solarActivity,
      liveSpaceWeather: spaceWeather,
      useLiveSpaceWeather,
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
    spaceWeather,
    useLiveSpaceWeather,
    tx.powerW,
    txAntenna,
    rxAntenna,
    tx.cableLossDb,
    rx.cableLossDb,
  ]);

  // Handlers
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

  const handleToggleRelay = () => {
    setRelayEnabled((prev) => {
      const next = !prev;
      if (next) {
        // Place relay at obstruction peak if obstructed, else midpoint
        const targetLat = fmResult?.isLosBlocked && fmResult.worstPoint
          ? fmResult.worstPoint.lat
          : Number(((tx.lat + rx.lat) / 2).toFixed(5));
        const targetLon = fmResult?.isLosBlocked && fmResult.worstPoint
          ? fmResult.worstPoint.lon
          : Number(((tx.lon + rx.lon) / 2).toFixed(5));
        const nextRelay = { ...relay, lat: targetLat, lon: targetLon };
        setRelay(nextRelay);
        setElevCoords((c) => ({
          ...c,
          relayLat: targetLat,
          relayLon: targetLon,
          relayEnabled: true,
        }));
      } else {
        setElevCoords((c) => ({ ...c, relayEnabled: false }));
      }
      return next;
    });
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
    const nextRelayEnabled = Boolean(scenario.relayEnabled && scenario.relay);
    const nextRelay = scenario.relay
      ? buildStationState(scenario.relay)
      : {
          ...relay,
          lat: Number(((nextTx.lat + nextRx.lat) / 2).toFixed(5)),
          lon: Number(((nextTx.lon + nextRx.lon) / 2).toFixed(5)),
        };

    setTx(nextTx);
    setRx(nextRx);
    setRelayEnabled(nextRelayEnabled);
    setRelay(nextRelay);
    setElevCoords({
      txLat: nextTx.lat,
      txLon: nextTx.lon,
      rxLat: nextRx.lat,
      rxLon: nextRx.lon,
      relayLat: nextRelay.lat,
      relayLon: nextRelay.lon,
      relayEnabled: nextRelayEnabled,
    });
  };

  const handleSwapStations = () => {
    const oldTx = { ...tx };
    const oldRx = { ...rx };
    setTx(oldRx);
    setRx(oldTx);
    setElevCoords((c) => ({
      ...c,
      txLat: oldRx.lat,
      txLon: oldRx.lon,
      rxLat: oldTx.lat,
      rxLon: oldTx.lon,
    }));
  };

  const handleMoveStation = useCallback((role, lat, lon) => {
    setActiveScenarioId('');
    if (role === 'tx') setTx((prev) => ({ ...prev, lat, lon }));
    else if (role === 'relay') setRelay((prev) => ({ ...prev, lat, lon }));
    else setRx((prev) => ({ ...prev, lat, lon }));
  }, []);

  const handleMoveStationEnd = useCallback((role, lat, lon) => {
    setActiveScenarioId('');
    if (role === 'tx') {
      setTx((prev) => ({ ...prev, lat, lon }));
      setElevCoords((prev) => ({ ...prev, txLat: lat, txLon: lon }));
    } else if (role === 'relay') {
      setRelay((prev) => ({ ...prev, lat, lon }));
      setElevCoords((prev) => ({ ...prev, relayLat: lat, relayLon: lon }));
    } else {
      setRx((prev) => ({ ...prev, lat, lon }));
      setElevCoords((prev) => ({ ...prev, rxLat: lat, rxLon: lon }));
    }
  }, []);

  const handlePlaceSearchSelect = (role, item) => {
    setActiveScenarioId('');
    if (role === 'tx') {
      setTx((prev) => ({ ...prev, name: item.name, lat: item.lat, lon: item.lon }));
      setElevCoords((prev) => ({ ...prev, txLat: item.lat, txLon: item.lon }));
    } else if (role === 'relay') {
      setRelay((prev) => ({ ...prev, name: `Relay ${item.name}`, lat: item.lat, lon: item.lon }));
      setElevCoords((prev) => ({ ...prev, relayLat: item.lat, relayLon: item.lon }));
    } else {
      setRx((prev) => ({ ...prev, name: item.name, lat: item.lat, lon: item.lon }));
      setElevCoords((prev) => ({ ...prev, rxLat: item.lat, rxLon: item.lon }));
    }
  };

  const handleSharePlan = async () => {
    const url = buildShareUrl({
      mode,
      freqMHz,
      timeSlot,
      solarActivity,
      clutterId,
      tx,
      rx,
      relayEnabled,
      relay,
    });
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      window.prompt('คัดลอกลิงก์แผนการสื่อสาร:', url);
    }
  };

  const handleSaveCurrentPlan = () => {
    const title = `${mode} ${freqMHz.toFixed(1)}MHz: ${tx.name.slice(0, 14)} → ${rx.name.slice(0, 14)}`;
    const updated = savePlanToStorage({
      title,
      mode,
      freqMHz,
      timeSlot,
      solarActivity,
      clutterId,
      tx,
      rx,
      relayEnabled,
      relay,
    });
    setSavedPlans(updated);
  };

  const handleLoadSavedPlan = (plan) => {
    setActiveScenarioId('');
    setMode(plan.mode);
    setFreqMHz(plan.freqMHz);
    setTimeSlot(plan.timeSlot || 'day');
    setSolarActivity(plan.solarActivity || 'medium');
    setClutterId(plan.clutterId || 'open');
    setTx(plan.tx);
    setRx(plan.rx);
    setRelayEnabled(Boolean(plan.relayEnabled));
    if (plan.relay) setRelay(plan.relay);
    setElevCoords({
      txLat: plan.tx.lat,
      txLon: plan.tx.lon,
      rxLat: plan.rx.lat,
      rxLon: plan.rx.lon,
      relayLat: plan.relay?.lat ?? relay.lat,
      relayLon: plan.relay?.lon ?? relay.lon,
      relayEnabled: Boolean(plan.relayEnabled),
    });
  };

  const handleExportCsv = () => {
    exportCommPlanCsv({
      mode,
      freqMHz,
      tx,
      rx,
      relay,
      relayEnabled,
      txMgrs,
      rxMgrs,
      relayMgrs,
      txRadio,
      rxRadio,
      txAntenna,
      rxAntenna,
      distanceKm,
      bearing,
      fmResult,
      relaySummary,
      clutterProfile,
      amResult,
    });
  };

  const handleExportKml = () => {
    exportCommPlanKml({
      mode,
      freqMHz,
      tx,
      rx,
      relay,
      relayEnabled,
      txMgrs,
      rxMgrs,
      relayMgrs,
      distanceKm,
      bearing,
      amResult,
    });
  };

  const printTileStyle = baseLayerKey === 'topo_tactical' ? 'topo' : 'osm';

  const handlePrintPdf = async () => {
    setIsPreparingPdf(true);
    try {
      const layout = computePrintMapLayout({
        tx,
        rx,
        relay,
        relayEnabled,
        mode,
        amResult,
        tileStyle: printTileStyle,
      });
      await preloadPrintMapTiles(layout, 2600);
    } finally {
      setIsPreparingPdf(false);
      // Allow React to settle before opening print dialog
      requestAnimationFrame(() => window.print());
    }
  };

  const freqPresets = mode === 'FM' ? presets.fmFrequencyPresets : presets.amFrequencyPresets;
  const minFreq = mode === 'FM' ? 30 : 2;
  const maxFreq = mode === 'FM' ? 3000 : 30;
  const freqStep = mode === 'FM' ? 0.25 : 0.05;

  const isRelayMode = mode === 'FM' && relayEnabled && relaySummary;
  const displayedFmResult = isRelayMode
    ? activeRelayLeg === 'leg1'
      ? relaySummary.leg1
      : relaySummary.leg2
    : fmResult;
  const displayedElevationMeta = isRelayMode
    ? activeRelayLeg === 'leg1'
      ? leg1Elevation
      : leg2Elevation
    : elevationData;

  const activeResult = mode === 'FM' ? (isRelayMode ? relaySummary : fmResult) : amResult;
  const statusBadgeColor =
    activeResult?.statusCode === 'blocked'
      ? 'border-red-500/50 bg-red-950/50 text-red-400'
      : activeResult?.statusCode === 'weak'
        ? 'border-amber-400/50 bg-amber-950/50 text-amber-400'
        : 'border-emerald-400/50 bg-emerald-950/50 text-emerald-400';

  return (
    <>
      <div className="no-print relative h-screen w-screen overflow-hidden bg-[#050a07] text-slate-100">
        {/* Layer 0: 100% Full-Screen Tactical Map */}
        <TacticalMap
          tx={tx}
          rx={rx}
          relay={relay}
          relayEnabled={relayEnabled}
          mode={mode}
          distanceKm={distanceKm}
          bearing={bearing}
          fmResult={fmResult}
          relaySummary={relaySummary}
          amResult={amResult}
          landmarks={presets.thailandLandmarks}
          pickMode={pickMode}
          baseLayerKey={baseLayerKey}
          onChangeBaseLayer={setBaseLayerKey}
          onMoveStation={handleMoveStation}
          onMoveStationEnd={handleMoveStationEnd}
          onClearPickMode={() => setPickMode(null)}
          onPlaceSearchSelect={handlePlaceSearchSelect}
        />

        {/* Subtle HUD Vignette */}
        <div
          aria-hidden="true"
          className="hud-scanlines pointer-events-none absolute inset-0 z-[500] shadow-[inset_0_0_90px_rgba(0,0,0,0.55)]"
        />

        {/* RESPONSIVE FULL-SCREEN FLOATING HUD GRID (zero overlap on any screen size) */}
        <div className="pointer-events-none fixed inset-0 z-[1100] flex flex-col gap-2 p-2.5">
          {/* Row 1: Top Floating Command Header */}
          <header className="pointer-events-none shrink-0">
            <TacticalHudCard className="pointer-events-auto px-3 py-1.5" bracketSize="h-2.5 w-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Brand + Control Drawer Toggle */}
                <div className="flex items-center gap-2">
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
                    <span className="hidden sm:inline">ควบคุม</span>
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
                        <span className="hidden rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-widest text-emerald-400 xl:inline">
                          ATAK HUD v2
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Center: Mode Switcher + Scenario Selector */}
                <div className="flex flex-wrap items-center gap-1.5">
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
                  <div className="hidden items-center gap-1 rounded border border-emerald-500/25 bg-black/45 px-2 py-1 lg:flex">
                    <MapPinned className="h-3.5 w-3.5 text-emerald-400" />
                    <select
                      aria-label="เลือกสถานการณ์จำลองในไทย"
                      value={activeScenarioId}
                      onChange={(e) => handleSelectScenario(e.target.value)}
                      className="max-w-[230px] bg-transparent text-[11px] font-medium text-slate-100 outline-none"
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

                {/* Right: Guide + Share + KML + CSV + Print PDF */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsGuideOpen(true)}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-950/40 px-2 py-1 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/20"
                    title="เปิดคู่มือแนะนำการใช้งาน"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="hidden md:inline">คู่มือ</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSharePlan}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300"
                    title="คัดลอกลิงก์แชร์แผนการสื่อสาร"
                  >
                    {shareCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    <span className="hidden md:inline">{shareCopied ? 'คัดลอกแล้ว' : 'แชร์ลิงก์'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportKml}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300"
                    title="ส่งออกไฟล์ KML สำหรับ ATAK / Google Earth"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">KML</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300"
                    title="ส่งออกรายงานแผนการสื่อสารเป็นไฟล์ CSV"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    disabled={isPreparingPdf}
                    className="inline-flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-60"
                    title="พิมพ์รายงานแบบ Print-friendly PDF (A4 พร้อมแผนที่และกราฟ)"
                  >
                    {isPreparingPdf ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Printer className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">{isPreparingPdf ? 'เตรียมแผนที่...' : 'PDF'}</span>
                  </button>
                </div>
              </div>
            </TacticalHudCard>
          </header>

          {/* Row 2: Main Split Area (Left Control Drawer + Right HUD Stats / Open Map / Bottom Dock) */}
          <div className="pointer-events-none flex min-h-0 flex-1 gap-2.5">
            {/* LEFT FLOATING CONTROL PANEL */}
            {isControlOpen && (
              <aside className="pointer-events-auto flex h-full w-[328px] max-w-[85vw] shrink-0 flex-col">
                <TacticalHudCard className="flex h-full flex-col overflow-hidden" bracketSize="h-3 w-3">
              {/* Drawer Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-emerald-500/25 bg-black/35 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-mono text-xs font-bold tracking-wider text-emerald-400">
                    CONTROL PANEL
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSaveCurrentPlan}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/20"
                    title="บันทึกแผนปัจจุบันไว้ในเครื่อง"
                  >
                    <BookmarkPlus className="h-3 w-3" />
                    บันทึก
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsControlOpen(false)}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/25 bg-black/40 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:border-emerald-400 hover:text-emerald-300"
                    title="พับเก็บแผงควบคุม"
                  >
                    <PanelLeftClose className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Scrollable Controls Body */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                {/* Mobile Scenario Selector */}
                <div className="lg:hidden">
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

                  {/* FM Clutter Loss & Relay Toggle */}
                  {mode === 'FM' && (
                    <div className="mt-2.5 space-y-2 border-t border-emerald-500/20 pt-2">
                      <div>
                        <label className="mb-0.5 block text-[10px] text-emerald-400/80">
                          สภาพแวดล้อม / สิ่งกีดขวาง (Clutter Loss)
                        </label>
                        <select
                          value={clutterId}
                          onChange={(e) => setClutterId(e.target.value)}
                          className="w-full rounded border border-emerald-500/25 bg-[#060c08] px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-emerald-400"
                        >
                          {presets.clutterProfiles.map((cp) => (
                            <option key={cp.id} value={cp.id}>
                              {cp.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleRelay}
                        className={`flex w-full items-center justify-center gap-1.5 rounded border py-1.5 text-[11px] font-semibold transition ${
                          relayEnabled
                            ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                            : 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300 hover:border-cyan-400/60 hover:text-cyan-200'
                        }`}
                      >
                        <RadioTower className="h-3.5 w-3.5" />
                        {relayEnabled
                          ? 'ปิดสถานีทวนสัญญาณ (Relay ON)'
                          : '+ เพิ่มสถานีทวนสัญญาณ (Repeater / Relay)'}
                      </button>
                    </div>
                  )}

                  {/* AM Mode Time Slot + NOAA Live Space Weather */}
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

                      {/* NOAA Live Space Weather Badge */}
                      <div className="rounded border border-emerald-500/25 bg-[#060c08]/90 p-2">
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                            <Globe className="h-3 w-3" />
                            NOAA Space Weather
                          </span>
                          {spaceWeather?.isLive && (
                            <button
                              type="button"
                              onClick={() => setUseLiveSpaceWeather((v) => !v)}
                              className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                                useLiveSpaceWeather
                                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                  : 'border-slate-600 bg-slate-900 text-slate-400'
                              }`}
                            >
                              {useLiveSpaceWeather ? 'LIVE: เปิด' : 'กำหนดเอง'}
                            </button>
                          )}
                        </div>
                        {spaceWeather?.isLive && useLiveSpaceWeather ? (
                          <div className="font-mono mt-1 flex items-center justify-between text-[10.5px] tracking-wider">
                            <span className="text-emerald-300">SFI {spaceWeather.sfi}</span>
                            <span
                              className={
                                spaceWeather.kp >= 5
                                  ? 'font-bold text-red-400'
                                  : spaceWeather.kp >= 4
                                    ? 'text-amber-400'
                                    : 'text-slate-200'
                              }
                            >
                              Kp {spaceWeather.kp} ({spaceWeather.geomagStatus.split(' ')[0]})
                            </span>
                          </div>
                        ) : (
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="text-[10px] text-slate-400">SSN (ออฟไลน์):</span>
                            <select
                              value={solarActivity}
                              onChange={(e) => setSolarActivity(e.target.value)}
                              className="rounded border border-emerald-500/25 bg-[#0a120d] px-2 py-0.5 text-[10px] text-slate-200 outline-none focus:border-emerald-400"
                            >
                              {SOLAR_LEVELS.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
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
                  groundElevM={isRelayMode ? relaySummary?.leg1?.txGroundM : fmResult?.txGroundM}
                />

                {/* Optional Station Relay (FM only) */}
                {mode === 'FM' && relayEnabled && (
                  <StationCard
                    role="relay"
                    station={relay}
                    onChange={(next) => {
                      setActiveScenarioId('');
                      setRelay(next);
                    }}
                    radios={presets.radios}
                    antennas={presets.antennas}
                    mode={mode}
                    isPickActive={pickMode === 'relay'}
                    onTogglePick={() => setPickMode((p) => (p === 'relay' ? null : 'relay'))}
                    groundElevM={relaySummary?.leg1?.rxGroundM}
                  />
                )}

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
                  groundElevM={isRelayMode ? relaySummary?.leg2?.rxGroundM : fmResult?.rxGroundM}
                />

                {/* Saved Plans in LocalStorage */}
                {savedPlans.length > 0 && (
                  <div className="rounded-lg border border-emerald-500/20 bg-black/35 p-2.5">
                    <div className="mb-1.5 text-[10px] font-bold tracking-wider text-emerald-400/85 uppercase">
                      แผนที่บันทึกไว้ ({savedPlans.length})
                    </div>
                    <div className="space-y-1">
                      {savedPlans.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-1.5 rounded border border-emerald-500/15 bg-[#060c08]/80 px-2 py-1 text-[10.5px]"
                        >
                          <button
                            type="button"
                            onClick={() => handleLoadSavedPlan(p)}
                            className="min-w-0 flex-1 truncate text-left text-slate-200 hover:text-emerald-300"
                            title={p.title}
                          >
                            {p.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSavedPlans(deleteSavedPlan(p.id))}
                            className="text-slate-500 hover:text-red-400"
                            title="ลบแผนนี้"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </TacticalHudCard>
          </aside>
        )}

            {/* RIGHT COLUMN: Top HUD Stats + Open Map Window + Bottom Analytics Dock */}
            <div className="pointer-events-none flex min-w-0 flex-1 flex-col justify-between gap-2">
              {/* Top Floating HUD Stats Strip */}
              <div className="pointer-events-auto shrink-0">
                <SummaryCards
                  mode={mode}
                  distanceKm={distanceKm}
                  bearing={bearing}
                  freqMHz={freqMHz}
                  fmResult={fmResult}
                  relayEnabled={relayEnabled}
                  relaySummary={relaySummary}
                  amResult={amResult}
                  collapsed={isHudStatsCollapsed}
                  onToggleCollapse={() => setIsHudStatsCollapsed((v) => !v)}
                />
              </div>

              {/* Middle Spacer (pass clicks through to Leaflet map) */}
              <div className="pointer-events-none flex-1" />

              {/* Bottom Floating Analytics Dock */}
              <section
                aria-label="กราฟวิเคราะห์การแพร่กระจายคลื่นและ Link Budget"
                className="pointer-events-auto shrink-0"
              >
                <TacticalHudCard className="overflow-hidden" bracketSize="h-3 w-3">
            {/* Dock Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/20 bg-black/35 px-3 py-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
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
                      กราฟหน้าตัดภูมิประเทศ
                    </>
                  ) : (
                    <>
                      <Waves className="h-3.5 w-3.5 text-emerald-400" />
                      พยากรณ์ความถี่ HF 24 ชม.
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
                  {mode === 'FM' ? 'Link Budget' : 'สรุปคลื่น HF & Skip Zone'}
                </button>

                {/* Relay Leg Switcher when Relay Mode active */}
                {isRelayMode && (
                  <div className="inline-flex rounded border border-cyan-500/35 bg-black/50 p-0.5 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRelayLeg('leg1');
                        setIsBottomOpen(true);
                      }}
                      className={`rounded px-2 py-0.5 font-semibold transition ${
                        activeRelayLeg === 'leg1'
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ช่วง 1 (Tx→RLY • {relaySummary.leg1?.status})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRelayLeg('leg2');
                        setIsBottomOpen(true);
                      }}
                      className={`rounded px-2 py-0.5 font-semibold transition ${
                        activeRelayLeg === 'leg2'
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ช่วง 2 (RLY→Rx • {relaySummary.leg2?.status})
                    </button>
                  </div>
                )}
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

            {/* Collapsible Dock Body */}
            {isBottomOpen && (
              <div className="max-h-[34vh] overflow-y-auto px-3 py-2.5 sm:max-h-[38vh]">
                {bottomTab === 'chart' ? (
                  mode === 'FM' ? (
                    <ElevationProfileChart
                      fmResult={displayedFmResult}
                      elevationMeta={displayedElevationMeta}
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
                    fmResult={displayedFmResult}
                    amResult={amResult}
                    tx={isRelayMode && activeRelayLeg === 'leg2' ? relay : tx}
                    rx={isRelayMode && activeRelayLeg === 'leg1' ? relay : rx}
                    txAntenna={isRelayMode && activeRelayLeg === 'leg2' ? relayAntenna : txAntenna}
                    rxAntenna={isRelayMode && activeRelayLeg === 'leg1' ? relayAntenna : rxAntenna}
                    distanceKm={isRelayMode ? (activeRelayLeg === 'leg1' ? leg1DistKm : leg2DistKm) : distanceKm}
                    onApplyRecommendedFreq={(f) => setFreqMHz(f)}
                  />
                )}
              </div>
            )}
                </TacticalHudCard>
              </section>
            </div>
          </div>
        </div>

        {/* Built-in Tactical User Guide Modal */}
        <UserGuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          currentMode={mode}
        />
      </div>

      {/* Print-Friendly A4 PDF Report with Tactical Map + Embedded Vector SVG Chart */}
      <PrintReport
        mode={mode}
        freqMHz={freqMHz}
        tx={tx}
        rx={rx}
        relay={relay}
        relayEnabled={relayEnabled}
        txMgrs={txMgrs}
        rxMgrs={rxMgrs}
        relayMgrs={relayMgrs}
        txRadio={txRadio}
        rxRadio={rxRadio}
        relayRadio={relayRadio}
        txAntenna={txAntenna}
        rxAntenna={rxAntenna}
        relayAntenna={relayAntenna}
        distanceKm={distanceKm}
        bearing={bearing}
        fmResult={fmResult}
        relaySummary={relaySummary}
        clutterProfile={clutterProfile}
        amResult={amResult}
        elevationMeta={elevationData}
        printTileStyle={printTileStyle}
      />
    </>
  );
}
