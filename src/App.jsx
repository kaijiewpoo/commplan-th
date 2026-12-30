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
  Plus,
  Network,
  RotateCcw,
  MoreHorizontal,
  Crosshair,
  Map as MapIcon,
  Activity,
  FileSpreadsheet,
  Wrench,
  Radar,
} from 'lucide-react';
import presets from './data/presets.json';
import { getDefaultSymbolType } from './utils/milSymbols';
import {
  haversineDistanceKm,
  calculateBearing,
  latLonToMgrs,
  mgrsToLatLon,
} from './utils/geo';
import { fetchElevationProfile } from './utils/elevation';
import { analyzeFmLink } from './utils/fmPropagation';
import { analyzeAmLink, TIME_SLOTS, SOLAR_LEVELS } from './utils/amPropagation';
import { fetchNoaaSpaceWeather } from './utils/spaceWeather';
import { computeTxCoverage } from './utils/coverage';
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
import CeoiModal, { DEFAULT_CEOI } from './components/CeoiModal';
import FieldCalcModal from './components/FieldCalcModal';

let stationSeq = 1;
function createStationObject({
  role = 'rx',
  name,
  lat,
  lon,
  powerW,
  antennaId,
  antHeightM,
  rxSensitivityDbm,
  cableLossDb,
  symbolType,
  echelon = 'none',
  mode = 'FM',
}) {
  const isBaseRole = role === 'tx' || role === 'relay';
  const defaultPowerW = isBaseRole ? 50 : 20;
  const defaultAntHeightM = isBaseRole ? 15 : 3;
  const defaultAntId =
    antennaId && presets.antennas.some((a) => a.id === antennaId)
      ? antennaId
      : mode === 'AM'
        ? 'nvis_inv_v'
        : isBaseRole
          ? 'collinear'
          : 'whip';

  return {
    id: `st_${Date.now()}_${stationSeq++}`,
    role,
    name:
      name ||
      (role === 'tx'
        ? 'สถานีแม่ข่าย (Tx)'
        : role === 'relay'
          ? 'สถานีทวนสัญญาณ (RLY)'
          : 'สถานีลูกข่าย (Rx)'),
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    powerW: Number.isFinite(powerW) && powerW > 0 ? powerW : defaultPowerW,
    antennaId: defaultAntId,
    rxSensitivityDbm: Number.isFinite(rxSensitivityDbm) ? rxSensitivityDbm : -118,
    cableLossDb: Number.isFinite(cableLossDb) ? cableLossDb : isBaseRole ? 1.5 : 1.0,
    antHeightM: Number.isFinite(antHeightM) && antHeightM >= 0.5 ? antHeightM : defaultAntHeightM,
    symbolType: symbolType || getDefaultSymbolType(role),
    echelon: echelon || 'none',
  };
}

function makePairKey(a, b, simulated) {
  return `${a.lat.toFixed(4)},${a.lon.toFixed(4)}->${b.lat.toFixed(4)},${b.lon.toFixed(4)}|${simulated ? 'sim' : 'live'}`;
}

function getInitialBootState() {
  // Load shared plan ONLY if URL parameters are present; otherwise start completely clean!
  const shared = typeof window !== 'undefined' ? parseShareUrl(window.location.search) : null;
  if (shared) {
    return {
      mode: shared.mode,
      freqMHz: shared.freqMHz,
      timeSlot: shared.timeSlot,
      solarActivity: shared.solarActivity,
      clutterId: shared.clutterId,
      symbolTheme: shared.symbolTheme || 'nato',
      stations: shared.stations.map((s) =>
        createStationObject({ ...s, mode: shared.mode })
      ),
    };
  }

  return {
    mode: 'FM',
    freqMHz: 145.0,
    timeSlot: 'day',
    solarActivity: 'medium',
    clutterId: 'open',
    symbolTheme: 'nato',
    stations: [],
  };
}

export default function App() {
  const boot = useMemo(() => getInitialBootState(), []);

  const [mode, setMode] = useState(boot.mode);
  const [freqMHz, setFreqMHz] = useState(boot.freqMHz);
  const [timeSlot, setTimeSlot] = useState(boot.timeSlot);
  const [solarActivity, setSolarActivity] = useState(boot.solarActivity);
  const [clutterId, setClutterId] = useState(boot.clutterId);

  // Dynamic User-Added Stations List (Starts Empty!)
  const [stations, setStations] = useState(boot.stations);
  const [expandedStationId, setExpandedStationId] = useState(null);
  const [activeRxId, setActiveRxId] = useState(
    () => boot.stations.find((s) => s.role === 'rx')?.id || null
  );
  const [activeRelayLeg, setActiveRelayLeg] = useState('leg1'); // 'leg1' | 'leg2'

  // Map Placement Action: null | { type: 'add', role } | { type: 'move', stationId }
  const [mapAction, setMapAction] = useState(null);

  // Elevation Cache per coordinate pair
  const [forceSimulated, setForceSimulated] = useState(false);
  const [elevationCache, setElevationCache] = useState({});
  const [isLoadingElevation, setIsLoadingElevation] = useState(false);
  const inFlightKeysRef = useRef(new Set());

  // NOAA Live Space Weather
  const [spaceWeather, setSpaceWeather] = useState(null);
  const [useLiveSpaceWeather, setUseLiveSpaceWeather] = useState(true);

  // Saved Plans, Map Style, Military Symbol Theme & Modals
  const [savedPlans, setSavedPlans] = useState(() => loadSavedPlans());
  const [shareCopied, setShareCopied] = useState(false);
  const [baseLayerKey, setBaseLayerKey] = useState('osm_tactical');
  const [symbolTheme, setSymbolTheme] = useState(boot.symbolTheme || 'nato');
  const [fitTrigger, setFitTrigger] = useState(() => (boot.stations.length > 0 ? 1 : 0));
  const [isPreparingPdf, setIsPreparingPdf] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef(null);

  // Quick Add Station by MGRS / Lat-Lon Form
  const [showCoordAdd, setShowCoordAdd] = useState(false);
  const [coordInput, setCoordInput] = useState('');
  const [coordRole, setCoordRole] = useState('tx');
  const [coordError, setCoordError] = useState('');

  // Adaptive Cross-Device Panel States (Desktop side-by-side vs Mobile single-sheet)
  const [isControlOpen, setIsControlOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [mobileView, setMobileView] = useState('map'); // 'map' | 'stations' | 'analytics'
  const [isHudStatsCollapsed, setIsHudStatsCollapsed] = useState(false);
  const [isBottomOpen, setIsBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState('chart'); // 'chart' | 'budget' | 'net'
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // CEOI Comm Plan, Field RF Toolkit, and FM RF Coverage Viewshed
  const [ceoi, setCeoi] = useState(DEFAULT_CEOI);
  const [isCeoiOpen, setIsCeoiOpen] = useState(false);
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const [coverageData, setCoverageData] = useState(null);
  const [coverageRadiusKm, setCoverageRadiusKm] = useState(25);
  const [isComputingCoverage, setIsComputingCoverage] = useState(false);

  // Close More Menu on outside click + Esc cancels placement mode
  useEffect(() => {
    const onDocClick = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setIsMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMapAction(null);
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Fetch NOAA Live Space Weather once
  useEffect(() => {
    let alive = true;
    fetchNoaaSpaceWeather().then((data) => {
      if (alive) setSpaceWeather(data);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Derived Roles
  const txStation = useMemo(() => stations.find((s) => s.role === 'tx') || null, [stations]);
  const relayStation = useMemo(
    () => (mode === 'FM' ? stations.find((s) => s.role === 'relay') || null : null),
    [stations, mode]
  );
  const rxStations = useMemo(() => stations.filter((s) => s.role === 'rx'), [stations]);

  // Keep activeRxId valid
  useEffect(() => {
    if (rxStations.length === 0) {
      if (activeRxId !== null) setActiveRxId(null);
    } else if (!rxStations.some((r) => r.id === activeRxId)) {
      setActiveRxId(rxStations[0].id);
    }
  }, [rxStations, activeRxId]);

  // Clear FM RF Coverage Viewshed if switching out of FM or Tx removed/replaced
  useEffect(() => {
    if (mode !== 'FM' || !txStation) {
      setCoverageData(null);
    } else if (coverageData && coverageData.txId !== txStation.id) {
      setCoverageData(null);
    }
  }, [mode, txStation, coverageData]);

  const handleComputeCoverage = async () => {
    if (!txStation || mode !== 'FM') return;
    const txAnt = presets.antennas.find((a) => a.id === txStation.antennaId) || presets.antennas[0];
    setIsComputingCoverage(true);
    try {
      const result = await computeTxCoverage({
        tx: txStation,
        txGainDbi: txAnt.gainDbi,
        freqMHz,
        maxRadiusKm: coverageRadiusKm,
        clutterLossDb: clutterProfile.lossDb,
        forceSimulated,
      });
      setCoverageData(result);
      setMobileView('map');
    } finally {
      setIsComputingCoverage(false);
    }
  };

  const hasCeoiContent = Boolean(
    ceoi.missionName?.trim() ||
      ceoi.unitName?.trim() ||
      ceoi.altFreqMHz?.trim() ||
      ceoi.emergencyFreqMHz?.trim() ||
      ceoi.toneCode?.trim() ||
      ceoi.authNote?.trim() ||
      Object.values(ceoi.callsigns || {}).some((v) => v?.trim())
  );

  const clutterProfile = useMemo(
    () => presets.clutterProfiles.find((c) => c.id === clutterId) || presets.clutterProfiles[0],
    [clutterId]
  );

  // MGRS map for all stations
  const stationMgrsMap = useMemo(() => {
    const m = {};
    for (const st of stations) {
      m[st.id] = latLonToMgrs(st.lat, st.lon);
    }
    return m;
  }, [stations]);

  // Identify required elevation coordinate pairs for all links
  const requiredPairs = useMemo(() => {
    if (!txStation || rxStations.length === 0) return [];
    const pairs = [];
    const seen = new Set();

    const addPair = (a, b) => {
      const key = makePairKey(a, b, forceSimulated);
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push({ key, a, b });
      }
    };

    if (mode === 'FM' && relayStation) {
      addPair(txStation, relayStation);
      for (const rx of rxStations) {
        addPair(relayStation, rx);
      }
    } else {
      for (const rx of rxStations) {
        addPair(txStation, rx);
      }
    }
    return pairs;
  }, [txStation, relayStation, rxStations, mode, forceSimulated]);

  // Fetch any missing elevation profiles (debounced slightly for smooth dragging)
  useEffect(() => {
    if (requiredPairs.length === 0) return;

    const missing = requiredPairs.filter(
      (p) => !elevationCache[p.key] && !inFlightKeysRef.current.has(p.key)
    );
    if (missing.length === 0) return;

    const timer = setTimeout(async () => {
      setIsLoadingElevation(true);
      for (const p of missing) inFlightKeysRef.current.add(p.key);
      try {
        const results = await Promise.all(
          missing.map(async (p) => {
            const data = await fetchElevationProfile(
              { lat: p.a.lat, lon: p.a.lon },
              { lat: p.b.lat, lon: p.b.lon },
              { numPoints: 50, forceSimulated }
            );
            return [p.key, data];
          })
        );
        setElevationCache((prev) => {
          const next = { ...prev };
          for (const [k, v] of results) next[k] = v;
          // Cap cache size to 60 entries to keep memory lean during long sessions
          const keys = Object.keys(next);
          if (keys.length > 60) {
            for (const oldKey of keys.slice(0, keys.length - 60)) {
              delete next[oldKey];
            }
          }
          return next;
        });
      } finally {
        for (const p of missing) inFlightKeysRef.current.delete(p.key);
        setIsLoadingElevation(inFlightKeysRef.current.size > 0);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [requiredPairs, elevationCache, forceSimulated]);

  const handleForceRefreshElevation = async () => {
    if (requiredPairs.length === 0) return;
    setIsLoadingElevation(true);
    try {
      const results = await Promise.all(
        requiredPairs.map(async (p) => {
          const data = await fetchElevationProfile(
            { lat: p.a.lat, lon: p.a.lon },
            { lat: p.b.lat, lon: p.b.lon },
            { numPoints: 50, forceSimulated }
          );
          return [p.key, data];
        })
      );
      setElevationCache((prev) => {
        const next = { ...prev };
        for (const [k, v] of results) next[k] = v;
        return next;
      });
    } finally {
      setIsLoadingElevation(false);
    }
  };

  // Compute RF Analysis for EVERY Tx -> Rx link in the network
  const netLinks = useMemo(() => {
    if (!txStation || rxStations.length === 0) return [];

    const txAnt = presets.antennas.find((a) => a.id === txStation.antennaId) || presets.antennas[0];
    const rlyAnt = relayStation
      ? presets.antennas.find((a) => a.id === relayStation.antennaId) || presets.antennas[0]
      : null;

    return rxStations.map((rx) => {
      const rxAnt = presets.antennas.find((a) => a.id === rx.antennaId) || presets.antennas[0];
      const distanceKm = haversineDistanceKm(txStation.lat, txStation.lon, rx.lat, rx.lon);
      const bearing = calculateBearing(txStation.lat, txStation.lon, rx.lat, rx.lon);

      const directKey = makePairKey(txStation, rx, forceSimulated);
      const directElev = elevationCache[directKey] || null;

      const fmResult = directElev?.points
        ? analyzeFmLink({
            elevationPoints: directElev.points,
            totalDistanceKm: distanceKm,
            freqMHz: mode === 'FM' ? freqMHz : Math.max(30, freqMHz),
            txAntHeightM: txStation.antHeightM,
            rxAntHeightM: rx.antHeightM,
            txPowerW: txStation.powerW,
            txGainDbi: txAnt.gainDbi,
            rxGainDbi: rxAnt.gainDbi,
            txCableLossDb: txStation.cableLossDb,
            rxCableLossDb: rx.cableLossDb,
            rxSensitivityDbm: rx.rxSensitivityDbm,
            clutterLossDb: clutterProfile.lossDb,
          })
        : null;

      let relaySummary = null;
      let leg1Elev = null;
      let leg2Elev = null;

      if (mode === 'FM' && relayStation && rlyAnt) {
        const k1 = makePairKey(txStation, relayStation, forceSimulated);
        const k2 = makePairKey(relayStation, rx, forceSimulated);
        leg1Elev = elevationCache[k1] || null;
        leg2Elev = elevationCache[k2] || null;

        if (leg1Elev?.points && leg2Elev?.points) {
          const leg1DistKm = haversineDistanceKm(
            txStation.lat,
            txStation.lon,
            relayStation.lat,
            relayStation.lon
          );
          const leg2DistKm = haversineDistanceKm(
            relayStation.lat,
            relayStation.lon,
            rx.lat,
            rx.lon
          );

          const leg1 = analyzeFmLink({
            elevationPoints: leg1Elev.points,
            totalDistanceKm: leg1DistKm,
            freqMHz,
            txAntHeightM: txStation.antHeightM,
            rxAntHeightM: relayStation.antHeightM,
            txPowerW: txStation.powerW,
            txGainDbi: txAnt.gainDbi,
            rxGainDbi: rlyAnt.gainDbi,
            txCableLossDb: txStation.cableLossDb,
            rxCableLossDb: relayStation.cableLossDb,
            rxSensitivityDbm: relayStation.rxSensitivityDbm,
            clutterLossDb: clutterProfile.lossDb,
          });

          const leg2 = analyzeFmLink({
            elevationPoints: leg2Elev.points,
            totalDistanceKm: leg2DistKm,
            freqMHz,
            txAntHeightM: relayStation.antHeightM,
            rxAntHeightM: rx.antHeightM,
            txPowerW: relayStation.powerW,
            txGainDbi: rlyAnt.gainDbi,
            rxGainDbi: rxAnt.gainDbi,
            txCableLossDb: relayStation.cableLossDb,
            rxCableLossDb: rx.cableLossDb,
            rxSensitivityDbm: rx.rxSensitivityDbm,
            clutterLossDb: clutterProfile.lossDb,
          });

          const codes = [leg1?.statusCode, leg2?.statusCode];
          let statusCode = 'clear';
          let status = 'ติดต่อได้ผ่านรีเลย์';
          let statusReason = `ทั้งสองช่วงเชื่อมโยงผ่าน ${relayStation.name} ปลอดโปร่ง`;
          let recommendation = 'จุดตั้งสถานีทวนสัญญาณเหมาะสม สามารถถ่ายทอดสัญญาณได้ชัดเจน';

          if (codes.includes('blocked')) {
            statusCode = 'blocked';
            status = 'ติดภูเขา (รีเลย์)';
            statusReason = `พบภูเขาบดบังใน ${
              [
                leg1?.statusCode === 'blocked' ? 'ช่วง 1 (Tx→RLY)' : null,
                leg2?.statusCode === 'blocked' ? 'ช่วง 2 (RLY→Rx)' : null,
              ]
                .filter(Boolean)
                .join(' และ ')
            }`;
            recommendation = 'ลากหมุด RLY (สีฟ้า) ขึ้นยอดเขาที่สูงกว่าหรือเพิ่มความสูงเสา Relay';
          } else if (codes.includes('weak')) {
            statusCode = 'weak';
            status = 'สัญญาณอ่อน (รีเลย์)';
            statusReason = `ช่วง 1: ${leg1?.status} (${leg1?.rxPowerDbm?.toFixed(1)} dBm) • ช่วง 2: ${leg2?.status} (${leg2?.rxPowerDbm?.toFixed(1)} dBm)`;
            recommendation = 'แนะนำเพิ่มความสูงเสาหรือเปลี่ยนสายอากาศเกนสูง (Collinear/Yagi)';
          }

          relaySummary = {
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
        }
      }

      const amResult = analyzeAmLink({
        distanceKm,
        txLat: txStation.lat,
        rxLat: rx.lat,
        freqMHz: mode === 'AM' ? Math.max(2, Math.min(30, freqMHz)) : 7.1,
        timeSlot,
        solarActivity,
        liveSpaceWeather: spaceWeather,
        useLiveSpaceWeather,
        txPowerW: txStation.powerW,
        txAntenna: txAnt,
        rxAntenna: rxAnt,
        txCableLossDb: txStation.cableLossDb,
        rxCableLossDb: rx.cableLossDb,
      });

      return {
        tx: txStation,
        rx,
        txAnt,
        rxAnt,
        rlyAnt,
        distanceKm,
        bearing,
        directElev,
        leg1Elev,
        leg2Elev,
        fmResult,
        relaySummary,
        amResult,
      };
    });
  }, [
    txStation,
    relayStation,
    rxStations,
    elevationCache,
    forceSimulated,
    mode,
    freqMHz,
    clutterProfile.lossDb,
    timeSlot,
    solarActivity,
    spaceWeather,
    useLiveSpaceWeather,
  ]);

  const activeLink = useMemo(
    () => netLinks.find((l) => l.rx.id === activeRxId) || netLinks[0] || null,
    [netLinks, activeRxId]
  );

  // Helper to add a station cleanly (enforcing 1 primary Tx and max 1 Relay)
  const addStationAt = useCallback(
    (role, lat, lon, customName = null) => {
      setStations((prev) => {
        const nextList = prev.map((s) => {
          if (role === 'tx' && s.role === 'tx') return { ...s, role: 'rx' };
          if (role === 'relay' && s.role === 'relay') return { ...s, role: 'rx' };
          return s;
        });

        const rxNum = nextList.filter((s) => s.role === 'rx').length + 1;
        const autoName =
          customName ||
          (role === 'tx'
            ? 'สถานีแม่ข่าย (Tx)'
            : role === 'relay'
              ? 'สถานีทวนสัญญาณ (RLY)'
              : `สถานีลูกข่าย ${rxNum}`);

        const created = createStationObject({
          role,
          name: autoName,
          lat,
          lon,
          mode,
        });

        setExpandedStationId(created.id);
        if (role === 'rx') setActiveRxId(created.id);
        return [...nextList, created];
      });
    },
    [mode]
  );

  const handleMapPlaceAction = useCallback(
    (action, lat, lon) => {
      if (action.type === 'add') {
        addStationAt(action.role, lat, lon);
      } else if (action.type === 'move') {
        setStations((prev) =>
          prev.map((s) => (s.id === action.stationId ? { ...s, lat, lon } : s))
        );
      }
      setMapAction(null);
    },
    [addStationAt]
  );

  const handleAddStationFromSearch = (role, item) => {
    addStationAt(role, item.lat, item.lon, item.name);
  };

  const handleDragStation = useCallback((stationId, lat, lon) => {
    setStations((prev) => prev.map((s) => (s.id === stationId ? { ...s, lat, lon } : s)));
  }, []);

  const handleDragStationEnd = useCallback((stationId, lat, lon) => {
    setStations((prev) => prev.map((s) => (s.id === stationId ? { ...s, lat, lon } : s)));
  }, []);

  const handleSelectStationOnMap = useCallback((stationId) => {
    setExpandedStationId(stationId);
    setStations((prev) => {
      const target = prev.find((s) => s.id === stationId);
      if (target?.role === 'rx') setActiveRxId(stationId);
      return prev;
    });
  }, []);

  const handleUpdateStation = (updated) => {
    setStations((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleChangeStationRole = (stationId, newRole) => {
    setStations((prev) =>
      prev.map((s) => {
        if (s.id === stationId) {
          const isDefaultOld = !s.symbolType || s.symbolType === getDefaultSymbolType(s.role);
          return {
            ...s,
            role: newRole,
            symbolType: isDefaultOld ? getDefaultSymbolType(newRole) : s.symbolType,
          };
        }
        if (newRole === 'tx' && s.role === 'tx') return { ...s, role: 'rx' };
        if (newRole === 'relay' && s.role === 'relay') return { ...s, role: 'rx' };
        return s;
      })
    );
    if (newRole === 'rx') setActiveRxId(stationId);
  };

  const handleDeleteStation = (stationId) => {
    setStations((prev) => prev.filter((s) => s.id !== stationId));
    if (expandedStationId === stationId) setExpandedStationId(null);
  };

  const handleClearAll = () => {
    if (stations.length > 0 && !window.confirm(`ต้องการล้างสถานีทั้งหมด ${stations.length} สถานีใช่หรือไม่?`)) {
      return;
    }
    setStations([]);
    setExpandedStationId(null);
    setActiveRxId(null);
    setMapAction(null);
    setCoverageData(null);
    setCeoi(DEFAULT_CEOI);
    setIsMoreMenuOpen(false);
    setFitTrigger((n) => n + 1);
  };

  const handleLoadScenario = (scenarioId) => {
    const sc = presets.thailandScenarios.find((s) => s.id === scenarioId);
    if (!sc) return;
    setMode(sc.mode);
    setFreqMHz(sc.freqMHz);
    if (sc.timeSlot) setTimeSlot(sc.timeSlot);
    const list = [
      createStationObject({ ...sc.tx, role: 'tx', mode: sc.mode }),
    ];
    if (sc.relayEnabled && sc.relay) {
      list.push(createStationObject({ ...sc.relay, role: 'relay', mode: sc.mode }));
    }
    const rxObj = createStationObject({ ...sc.rx, role: 'rx', mode: sc.mode });
    list.push(rxObj);
    setStations(list);
    setActiveRxId(rxObj.id);
    setExpandedStationId(null);
    setCoverageData(null);
    setIsMoreMenuOpen(false);
    setFitTrigger((n) => n + 1);
  };

  const handleSwitchMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'FM') {
      if (freqMHz < 30 || freqMHz > 3000) setFreqMHz(145.0);
    } else {
      if (freqMHz < 2 || freqMHz > 30) setFreqMHz(7.1);
    }
  };

  const handleSharePlan = async () => {
    const url = buildShareUrl({
      mode,
      freqMHz,
      timeSlot,
      solarActivity,
      clutterId,
      symbolTheme,
      stations,
    });
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      window.prompt('คัดลอกลิงก์แผนการสื่อสาร:', url);
    }
    setIsMoreMenuOpen(false);
  };

  const handleSaveCurrentPlan = () => {
    if (stations.length === 0) return;
    const title = `${mode} ${freqMHz.toFixed(1)}MHz (${stations.length} สถานี: ${
      txStation?.name?.slice(0, 14) || stations[0].name.slice(0, 14)
    })`;
    const updated = savePlanToStorage({
      title,
      mode,
      freqMHz,
      timeSlot,
      solarActivity,
      clutterId,
      symbolTheme,
      ceoi,
      stations,
    });
    setSavedPlans(updated);
  };

  const handleLoadSavedPlan = (plan) => {
    setMode(plan.mode);
    setFreqMHz(plan.freqMHz);
    setTimeSlot(plan.timeSlot || 'day');
    setSolarActivity(plan.solarActivity || 'medium');
    setClutterId(plan.clutterId || 'open');
    if (plan.symbolTheme) setSymbolTheme(plan.symbolTheme);
    setCeoi(plan.ceoi ? { ...DEFAULT_CEOI, ...plan.ceoi } : DEFAULT_CEOI);
    setCoverageData(null);

    // Sanitize restored stations (backward compatible with legacy antenna IDs)
    const legacyAntMap = { oe254: 'ground_plane', as2259: 'nvis_inv_v' };
    const restored = (Array.isArray(plan.stations) ? plan.stations : []).map((st) =>
      createStationObject({
        ...st,
        antennaId: legacyAntMap[st.antennaId] || st.antennaId,
        mode: plan.mode,
      })
    );
    setStations(restored);
    setExpandedStationId(null);
    const firstRx = restored.find((s) => s.role === 'rx');
    setActiveRxId(firstRx?.id || null);
    setFitTrigger((n) => n + 1);
  };

  const handleSubmitCoordAdd = (e) => {
    e.preventDefault();
    const raw = coordInput.trim();
    if (!raw) return;

    let parsed = null;
    // Try "lat, lon" first
    const latLonMatch = raw.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (latLonMatch) {
      const lat = parseFloat(latLonMatch[1]);
      const lon = parseFloat(latLonMatch[2]);
      if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -80 && lat <= 84 && lon >= -180 && lon <= 180) {
        parsed = { lat, lon };
      }
    }
    // Otherwise try MGRS
    if (!parsed) {
      parsed = mgrsToLatLon(raw);
    }

    if (!parsed) {
      setCoordError('รูปแบบไม่ถูกต้อง (ตัวอย่าง: 48P TA 37290 19118 หรือ 13.729, 102.570)');
      return;
    }

    const roleToUse = coordRole === 'relay' && mode !== 'FM' ? 'rx' : coordRole;
    addStationAt(roleToUse, parsed.lat, parsed.lon);
    setCoordInput('');
    setCoordError('');
    setShowCoordAdd(false);
    setMobileView('map');
    setFitTrigger((n) => n + 1);
  };

  const handleExportCsv = () => {
    exportCommPlanCsv({
      mode,
      freqMHz,
      stations,
      stationMgrsMap,
      antennas: presets.antennas,
      netLinks,
      activeLink,
      clutterProfile,
      ceoi,
      coverageData: mode === 'FM' ? coverageData : null,
    });
    setIsMoreMenuOpen(false);
  };

  const handleExportKml = () => {
    exportCommPlanKml({
      mode,
      freqMHz,
      stations,
      txStation,
      relayStation,
      rxStations,
      stationMgrsMap,
      amResult: activeLink?.amResult,
    });
    setIsMoreMenuOpen(false);
  };

  const printTileStyle =
    baseLayerKey === 'satellite'
      ? 'satellite'
      : baseLayerKey === 'topo_tactical'
        ? 'topo'
        : 'osm';

  const handlePrintPdf = async () => {
    setIsPreparingPdf(true);
    try {
      const layout = computePrintMapLayout({
        stations,
        mode,
        activeAmResult: activeLink?.amResult,
        tileStyle: printTileStyle,
      });
      await preloadPrintMapTiles(layout, 2600);
    } finally {
      setIsPreparingPdf(false);
      requestAnimationFrame(() => window.print());
    }
  };

  // Next smart station action button in Top Bar
  const nextQuickAddRole = !txStation ? 'tx' : 'rx';
  const nextQuickAddLabel = !txStation ? '+ ปักหมุดแม่ข่าย (Tx)' : '+ เพิ่มลูกข่าย (Rx)';

  const freqPresets = mode === 'FM' ? presets.fmFrequencyPresets : presets.amFrequencyPresets;
  const minFreq = mode === 'FM' ? 30 : 2;
  const maxFreq = mode === 'FM' ? 3000 : 30;
  const freqStep = mode === 'FM' ? 0.25 : 0.05;

  const isRelayActive = Boolean(mode === 'FM' && relayStation && activeLink?.relaySummary);
  const displayedFmResult = isRelayActive
    ? activeRelayLeg === 'leg1'
      ? activeLink.relaySummary.leg1
      : activeLink.relaySummary.leg2
    : activeLink?.fmResult || null;
  const displayedElevMeta = isRelayActive
    ? activeRelayLeg === 'leg1'
      ? activeLink.leg1Elev
      : activeLink.leg2Elev
    : activeLink?.directElev || null;

  const activeStatusObj = activeLink
    ? mode === 'FM'
      ? activeLink.relaySummary || activeLink.fmResult
      : activeLink.amResult
    : null;

  const statusBadgeColor =
    activeStatusObj?.statusCode === 'blocked'
      ? 'border-red-500/50 bg-red-950/50 text-red-400'
      : activeStatusObj?.statusCode === 'weak'
        ? 'border-amber-400/50 bg-amber-950/50 text-amber-400'
        : 'border-emerald-400/50 bg-emerald-950/50 text-emerald-400';

  // Helper to start map placement and auto-reveal map on mobile
  const startAddOnMap = (role) => {
    setMapAction((curr) =>
      curr?.type === 'add' && curr.role === role ? null : { type: 'add', role }
    );
    setMobileView('map');
  };

  // Build ordered badge labels for station cards
  let rxBadgeCounter = 0;

  return (
    <>
      <div className="no-print relative h-[100dvh] w-screen overflow-hidden bg-[#050a07] text-slate-100">
        {/* Layer 0: 100% Full-Screen Clean Thailand Map */}
        <TacticalMap
          stations={stations}
          txStation={txStation}
          relayStation={relayStation}
          netLinks={netLinks}
          activeRxId={activeRxId}
          activeLink={activeLink}
          mode={mode}
          landmarks={presets.thailandLandmarks}
          mapAction={mapAction}
          baseLayerKey={baseLayerKey}
          onChangeBaseLayer={setBaseLayerKey}
          symbolTheme={symbolTheme}
          onChangeSymbolTheme={setSymbolTheme}
          coverageData={mode === 'FM' ? coverageData : null}
          hideControlsOnMobile={mobileView !== 'map'}
          fitTrigger={fitTrigger}
          onMapPlaceAction={handleMapPlaceAction}
          onCancelMapAction={() => setMapAction(null)}
          onDragStation={handleDragStation}
          onDragStationEnd={handleDragStationEnd}
          onSelectStation={handleSelectStationOnMap}
          onAddStationFromSearch={handleAddStationFromSearch}
        />

        {/* Subtle HUD Vignette */}
        <div
          aria-hidden="true"
          className="hud-scanlines pointer-events-none absolute inset-0 z-[500] shadow-[inset_0_0_90px_rgba(0,0,0,0.52)]"
        />

        {/* RESPONSIVE FULL-SCREEN FLOATING HUD GRID (Adaptive for Mobile / Tablet / Desktop) */}
        <div className="pointer-events-none fixed inset-0 z-[1100] flex flex-col gap-2 p-2 pb-[64px] md:p-2.5 md:pb-2.5">
          {/* Row 1: Ultra-Clean Top Command Header */}
          <header className="pointer-events-none shrink-0">
            <TacticalHudCard className="pointer-events-auto px-2.5 py-1.5 sm:px-3" bracketSize="h-2.5 w-2.5">
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                {/* Brand + Desktop Control Drawer Toggle */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsControlOpen((v) => !v)}
                    className="hidden items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-xs font-semibold text-emerald-400 transition hover:border-emerald-400 hover:bg-emerald-500/25 md:inline-flex"
                    title={isControlOpen ? 'พับเก็บแผงสถานี' : 'เปิดแผงสถานี'}
                  >
                    {isControlOpen ? (
                      <PanelLeftClose className="h-3.5 w-3.5" />
                    ) : (
                      <PanelLeftOpen className="h-3.5 w-3.5" />
                    )}
                    <span>สถานี ({stations.length})</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded border border-emerald-400/50 bg-emerald-500/15 text-emerald-400">
                      <Radio className="h-4 w-4" />
                    </div>
                    <span className="font-mono text-xs font-bold tracking-wider text-slate-100 sm:text-sm">
                      COMMPLAN TH
                    </span>
                  </div>
                </div>

                {/* Center: 2-Mode Toggle + Desktop 1-Click Add Station */}
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded border border-emerald-500/30 bg-black/50 p-0.5">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('FM')}
                      className={`rounded px-2 py-1 text-[10.5px] font-semibold transition sm:px-2.5 sm:text-[11px] ${
                        mode === 'FM'
                          ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/60'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      FM
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('AM')}
                      className={`rounded px-2 py-1 text-[10.5px] font-semibold transition sm:px-2.5 sm:text-[11px] ${
                        mode === 'AM'
                          ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/60'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      AM
                    </button>
                  </div>

                  {/* Primary 1-click Add Station Button (Tablet/Desktop) */}
                  <button
                    type="button"
                    onClick={() => startAddOnMap(nextQuickAddRole)}
                    className={`hidden items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-bold transition md:inline-flex ${
                      mapAction?.type === 'add'
                        ? 'border-emerald-300 bg-emerald-400 text-[#050a07] shadow-[0_0_16px_rgba(52,211,153,0.6)]'
                        : 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/35'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {nextQuickAddLabel}
                  </button>
                </div>

                {/* Right: CEOI + RF Toolkit + Guide + Print PDF + Compact More Menu */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsCeoiOpen(true)}
                    className="relative hidden h-8 items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400 md:inline-flex md:h-auto md:py-1"
                    title="แผนความถี่และนามเรียกขาน (CEOI / SOI)"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span className="hidden xl:inline">แผน CEOI</span>
                    {hasCeoiContent && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCalcOpen(true)}
                    className="hidden h-8 items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400 md:inline-flex md:h-auto md:py-1"
                    title="เครื่องมือคำนวณสนาม (ตัดสายอากาศ / สายนำสัญญาณ / แบตเตอรี่)"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span className="hidden xl:inline">เครื่องมือ RF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsGuideOpen(true)}
                    className="inline-flex h-8 items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400 sm:h-auto sm:py-1"
                    title="คู่มือการใช้งาน"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">คู่มือ</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    disabled={isPreparingPdf || stations.length === 0}
                    className="inline-flex h-8 items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/15 px-2 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45 sm:h-auto sm:px-2.5 sm:py-1"
                    title="พิมพ์รายงาน PDF พร้อมแผนที่และกราฟ"
                  >
                    {isPreparingPdf ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Printer className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">{isPreparingPdf ? 'เตรียมแผนที่...' : 'พิมพ์ PDF'}</span>
                  </button>

                  <div ref={moreMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setIsMoreMenuOpen((v) => !v)}
                      className="inline-flex h-8 items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300 sm:h-auto sm:py-1"
                      title="ส่งออก / แชร์ / ตัวอย่าง / ล้างแผน"
                    >
                      {shareCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <MoreHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      <span className="hidden lg:inline">{shareCopied ? 'คัดลอกลิงก์แล้ว' : 'เพิ่มเติม'}</span>
                    </button>

                    {isMoreMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-60 rounded-lg border border-emerald-500/35 bg-[#08100b]/96 p-1.5 shadow-[0_0_25px_rgba(0,0,0,0.85)] backdrop-blur-md">
                        <div className="space-y-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCeoiOpen(true);
                              setIsMoreMenuOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300"
                          >
                            <span className="inline-flex items-center gap-2">
                              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                              แผนความถี่ / นามเรียกขาน (CEOI)
                            </span>
                            {hasCeoiContent && (
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCalcOpen(true);
                              setIsMoreMenuOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300"
                          >
                            <Wrench className="h-3.5 w-3.5 text-emerald-400" />
                            เครื่องมือสนาม (สายอากาศ/แบต)
                          </button>
                          <div className="my-1 border-t border-emerald-500/20" />
                          <button
                            type="button"
                            disabled={stations.length === 0}
                            onClick={handleExportCsv}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300 disabled:opacity-40"
                          >
                            <Download className="h-3.5 w-3.5 text-emerald-400" />
                            ส่งออกตาราง CSV (Excel)
                          </button>
                          <button
                            type="button"
                            disabled={stations.length === 0}
                            onClick={handleExportKml}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300 disabled:opacity-40"
                          >
                            <FileCode2 className="h-3.5 w-3.5 text-emerald-400" />
                            ส่งออก KML (ATAK / Earth)
                          </button>
                          <button
                            type="button"
                            disabled={stations.length === 0}
                            onClick={handleSharePlan}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300 disabled:opacity-40"
                          >
                            <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                            คัดลอกลิงก์แชร์แผนนี้
                          </button>
                          {stations.length > 0 && (
                            <button
                              type="button"
                              onClick={handleClearAll}
                              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-red-400 hover:bg-red-950/50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              ล้างแผนทั้งหมด (เริ่มใหม่)
                            </button>
                          )}
                        </div>

                        {/* Optional Sample Scenarios */}
                        <div className="mt-1.5 border-t border-emerald-500/20 pt-1.5">
                          <div className="mb-1 flex items-center gap-1 px-2 text-[10px] font-semibold text-emerald-400/75">
                            <MapPinned className="h-3 w-3" />
                            โหลดตัวอย่างสถานการณ์ (เลือกได้)
                          </div>
                          <div className="max-h-40 space-y-0.5 overflow-y-auto">
                            {presets.thailandScenarios.map((sc) => (
                              <button
                                key={sc.id}
                                type="button"
                                onClick={() => handleLoadScenario(sc.id)}
                                className="w-full truncate rounded px-2 py-1 text-left text-[11px] text-slate-300 hover:bg-emerald-500/15 hover:text-emerald-200"
                              >
                                {sc.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TacticalHudCard>
          </header>

          {/* Row 2: Main Adaptive Area (Mobile single-sheet vs Tablet/Desktop side-by-side) */}
          <div className="pointer-events-none flex min-h-0 flex-1 gap-2.5">
            {/* LEFT CONTROL PANEL (Desktop: collapsible sidebar | Mobile: full-width sheet when mobileView==='stations') */}
            <aside
              className={`pointer-events-auto h-full flex-col ${
                mobileView === 'stations'
                  ? 'flex w-full md:w-[328px]'
                  : isControlOpen
                    ? 'hidden md:flex md:w-[328px]'
                    : 'hidden'
              } shrink-0`}
            >
              <TacticalHudCard className="flex h-full flex-col overflow-hidden" bracketSize="h-3 w-3">
                  {/* Drawer Header */}
                  <div className="flex shrink-0 items-center justify-between border-b border-emerald-500/25 bg-black/35 px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="font-mono text-xs font-bold tracking-wider text-emerald-400">
                        จัดการสถานี ({stations.length})
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {stations.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSaveCurrentPlan}
                          className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 hover:border-emerald-400"
                          title="บันทึกแผนนี้เก็บไว้ในเครื่อง"
                        >
                          <BookmarkPlus className="h-3 w-3" />
                          บันทึก
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsControlOpen(false);
                          setMobileView('map');
                        }}
                        className="rounded border border-emerald-500/25 bg-black/40 px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-emerald-400"
                        title="พับเก็บแผงควบคุม"
                      >
                        <PanelLeftClose className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Body */}
                  <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                    {/* Quick Add Station Action Buttons (Always Front & Center!) */}
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5">
                      <div className="mb-2 text-[11px] font-semibold text-emerald-300">
                        เพิ่มสถานีลงบนแผนที่ (คลิกปุ่มแล้วจิ้มบนแผนที่)
                      </div>
                      <div className={`grid gap-1.5 ${mode === 'FM' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        <button
                          type="button"
                          onClick={() => startAddOnMap('tx')}
                          className={`flex min-h-[44px] flex-col items-center justify-center rounded border py-1.5 text-[10.5px] font-bold transition ${
                            mapAction?.type === 'add' && mapAction.role === 'tx'
                              ? 'border-emerald-300 bg-emerald-400 text-[#050a07]'
                              : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30'
                          }`}
                        >
                          <Plus className="mb-0.5 h-3.5 w-3.5" />
                          แม่ข่าย Tx
                        </button>
                        <button
                          type="button"
                          onClick={() => startAddOnMap('rx')}
                          className={`flex min-h-[44px] flex-col items-center justify-center rounded border py-1.5 text-[10.5px] font-bold transition ${
                            mapAction?.type === 'add' && mapAction.role === 'rx'
                              ? 'border-amber-300 bg-amber-400 text-[#050a07]'
                              : 'border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30'
                          }`}
                        >
                          <Plus className="mb-0.5 h-3.5 w-3.5" />
                          ลูกข่าย Rx
                        </button>
                        {mode === 'FM' && (
                          <button
                            type="button"
                            onClick={() => startAddOnMap('relay')}
                            className={`flex min-h-[44px] flex-col items-center justify-center rounded border py-1.5 text-[10.5px] font-bold transition ${
                              mapAction?.type === 'add' && mapAction.role === 'relay'
                                ? 'border-cyan-300 bg-cyan-400 text-[#050a07]'
                                : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30'
                            }`}
                          >
                            <RadioTower className="mb-0.5 h-3.5 w-3.5" />
                            รีเลย์ RLY
                          </button>
                        )}
                      </div>

                      {/* Quick Add by Typing MGRS / Lat-Lon Directly */}
                      <div className="mt-2 border-t border-emerald-500/20 pt-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCoordAdd((v) => !v);
                            setCoordRole(!txStation ? 'tx' : 'rx');
                            setCoordError('');
                          }}
                          className="text-[10.5px] font-medium text-emerald-300/90 hover:text-emerald-200"
                        >
                          {showCoordAdd ? '▲ ซ่อนช่องกรอกพิกัด' : '+ เพิ่มสถานีด้วยการพิมพ์พิกัด MGRS / Lat,Lon'}
                        </button>

                        {showCoordAdd && (
                          <form onSubmit={handleSubmitCoordAdd} className="mt-1.5 space-y-1.5">
                            <div className="flex gap-1">
                              <select
                                value={coordRole}
                                onChange={(e) => setCoordRole(e.target.value)}
                                className="rounded border border-emerald-500/30 bg-[#060c08] px-1.5 py-1 text-[10.5px] text-slate-100 outline-none"
                              >
                                <option value="tx">Tx</option>
                                <option value="rx">Rx</option>
                                {mode === 'FM' && <option value="relay">RLY</option>}
                              </select>
                              <input
                                type="text"
                                value={coordInput}
                                onChange={(e) => {
                                  setCoordInput(e.target.value);
                                  setCoordError('');
                                }}
                                placeholder="48P TA 37290 19118 หรือ 13.73,102.57"
                                className="font-mono min-w-0 flex-1 rounded border border-emerald-500/30 bg-[#060c08] px-2 py-1 text-[10.5px] text-emerald-300 placeholder-slate-500 outline-none focus:border-emerald-400"
                              />
                            </div>
                            {coordError && (
                              <div className="text-[10px] text-red-400">{coordError}</div>
                            )}
                            <button
                              type="submit"
                              className="w-full rounded border border-emerald-400/60 bg-emerald-500/20 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                            >
                              เพิ่มสถานีตามพิกัดนี้
                            </button>
                          </form>
                        )}
                      </div>
                    </div>

                    {/* Empty State Guidance inside Panel */}
                    {stations.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-emerald-500/30 bg-black/30 p-4 text-center">
                        <Crosshair className="mx-auto mb-2 h-7 w-7 text-emerald-400/80" />
                        <div className="text-xs font-bold text-slate-100">
                          แผนที่พร้อมใช้งาน — ยังไม่มีสถานี
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                          1. กด <strong className="text-emerald-300">+ แม่ข่าย Tx</strong> แล้วคลิกตำแหน่งบนแผนที่
                          <br />
                          2. กด <strong className="text-amber-300">+ ลูกข่าย Rx</strong> เพิ่มได้ไม่จำกัดสถานี
                          <br />
                          หรือพิมพ์ชื่อสถานที่ในช่องค้นหาด้านขวา
                        </p>
                      </div>
                    ) : (
                      /* Dynamic Station List (Clean Accordion Cards) */
                      <div className="space-y-1.5">
                        {stations.map((st) => {
                          if (st.role === 'rx') rxBadgeCounter += 1;
                          const badge =
                            st.role === 'tx'
                              ? 'TX'
                              : st.role === 'relay'
                                ? 'RLY'
                                : rxStations.length === 1
                                  ? 'RX'
                                  : `R${rxBadgeCounter}`;

                          const lnk =
                            st.role === 'rx' ? netLinks.find((l) => l.rx.id === st.id) : null;
                          const lnkRes = lnk
                            ? mode === 'FM'
                              ? lnk.relaySummary || lnk.fmResult
                              : lnk.amResult
                            : null;

                          const groundElev =
                            st.role === 'tx'
                              ? activeLink?.relaySummary?.leg1?.txGroundM ??
                                activeLink?.fmResult?.txGroundM
                              : st.role === 'relay'
                                ? activeLink?.relaySummary?.leg1?.rxGroundM
                                : lnk?.relaySummary?.leg2?.rxGroundM ?? lnk?.fmResult?.rxGroundM;

                          return (
                            <StationCard
                              key={st.id}
                              station={st}
                              badgeLabel={badge}
                              symbolTheme={symbolTheme}
                              isExpanded={expandedStationId === st.id}
                              isSelectedLink={st.role === 'rx' && st.id === activeRxId}
                              linkStatus={
                                lnk && lnkRes
                                  ? {
                                      status: lnkRes.status,
                                      statusCode: lnkRes.statusCode,
                                      distanceKm:
                                        mode === 'FM' && lnk.relaySummary
                                          ? lnk.relaySummary.totalDistKm
                                          : lnk.distanceKm,
                                    }
                                  : null
                              }
                              onToggleExpand={() =>
                                setExpandedStationId((curr) => (curr === st.id ? null : st.id))
                              }
                              onSelectLink={() => setActiveRxId(st.id)}
                              onChange={handleUpdateStation}
                              onChangeRole={(newRole) => handleChangeStationRole(st.id, newRole)}
                              onDelete={() => handleDeleteStation(st.id)}
                              powerPresetsW={presets.powerPresetsW}
                              antennas={presets.antennas}
                              mode={mode}
                              isPickActive={
                                mapAction?.type === 'move' && mapAction.stationId === st.id
                              }
                              onTogglePick={() => {
                                setMapAction((curr) =>
                                  curr?.type === 'move' && curr.stationId === st.id
                                    ? null
                                    : { type: 'move', stationId: st.id }
                                );
                                setMobileView('map');
                              }}
                              groundElevM={groundElev}
                            />
                          );
                        })}

                        {/* Quick gentle hint if only 1 station placed */}
                        {stations.length === 1 && (
                          <div className="rounded border border-amber-400/35 bg-amber-950/25 px-2.5 py-2 text-[11px] text-amber-200">
                            {txStation
                              ? 'กดปุ่ม "+ ลูกข่าย Rx" ด้านบน แล้วคลิกบนแผนที่เพื่อวางสถานีปลายทางและเริ่มคำนวณ'
                              : 'กรุณาเพิ่มสถานีแม่ข่าย "+ แม่ข่าย Tx" อีก 1 จุด เพื่อคำนวณเส้นทางสื่อสาร'}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Frequency & Environment Settings */}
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

                      {/* FM Clutter & RF Coverage Viewshed */}
                      {mode === 'FM' && (
                        <div className="mt-2 space-y-2 border-t border-emerald-500/20 pt-2">
                          <div>
                            <label className="mb-0.5 block text-[10px] text-emerald-400/80">
                              สภาพพื้นที่ (Clutter Loss)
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

                          {/* 360° RF Coverage Viewshed around Tx */}
                          {txStation && (
                            <div className="rounded border border-emerald-500/25 bg-[#060c08]/90 p-2">
                              <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                                  <Radar className="h-3.5 w-3.5" />
                                  พื้นที่คลุมสัญญาณรอบ Tx
                                </span>
                                <div className="flex gap-1">
                                  {[10, 25, 50, 80].map((rKm) => (
                                    <button
                                      key={rKm}
                                      type="button"
                                      onClick={() => setCoverageRadiusKm(rKm)}
                                      className={`font-mono rounded border px-1 py-0.5 text-[9.5px] transition ${
                                        coverageRadiusKm === rKm
                                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                                          : 'border-emerald-500/20 text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {rKm}กม.
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={isComputingCoverage}
                                  onClick={handleComputeCoverage}
                                  className="flex flex-1 items-center justify-center gap-1.5 rounded border border-emerald-400/55 bg-emerald-500/20 py-1 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-50"
                                >
                                  {isComputingCoverage ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      กำลังสแกนภูมิประเทศ 360°...
                                    </>
                                  ) : (
                                    <>
                                      <Radar className="h-3.5 w-3.5" />
                                      วิเคราะห์รัศมีคลุม Tx ({coverageRadiusKm} กม.)
                                    </>
                                  )}
                                </button>
                                {coverageData && (
                                  <button
                                    type="button"
                                    onClick={() => setCoverageData(null)}
                                    className="rounded border border-slate-600/60 bg-black/50 px-2 py-1 text-[10.5px] text-slate-300 hover:border-red-400/60 hover:text-red-300"
                                    title="ซ่อนพื้นที่ครอบคลุมบนแผนที่"
                                  >
                                    ล้าง
                                  </button>
                                )}
                              </div>

                              {coverageData && (
                                <div className="mt-1.5 rounded border border-emerald-500/20 bg-emerald-950/25 px-2 py-1.5 text-[10px] text-slate-200">
                                  <div className="flex items-center justify-between font-mono text-emerald-300">
                                    <span>ชัด ~{coverageData.clearAreaKm2.toLocaleString()} ตร.กม.</span>
                                    <span>เฉลี่ย {coverageData.avgClearKm} / สูงสุด {coverageData.maxClearKm} กม.</span>
                                  </div>
                                  <div className="mt-0.5 flex items-center justify-between text-[9.5px] text-slate-400">
                                    <span>แหล่ง: {coverageData.sourceLabel}</span>
                                    <span>ทิศอับสุด: {coverageData.shortestSector?.az ?? 0}° ({coverageData.shortestSector?.clearKm?.toFixed(1) ?? 0} กม.)</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* AM Time & NOAA Space Weather */}
                      {mode === 'AM' && (
                        <div className="mt-2 space-y-2 border-t border-emerald-500/20 pt-2">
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
                                      : 'border-emerald-500/20 bg-black/40 text-slate-400 hover:border-emerald-500/45'
                                  }`}
                                >
                                  <Icon className="mb-0.5 h-3.5 w-3.5" />
                                  <span className="text-[10px] font-semibold">{slot.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="rounded border border-emerald-500/20 bg-[#060c08] p-2">
                            <div className="flex items-center justify-between text-[10px]">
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
                                  {useLiveSpaceWeather ? 'LIVE' : 'กำหนดเอง'}
                                </button>
                              )}
                            </div>
                            {spaceWeather?.isLive && useLiveSpaceWeather ? (
                              <div className="font-mono mt-1 flex justify-between text-[10.5px] tracking-wider">
                                <span className="text-emerald-300">SFI {spaceWeather.sfi}</span>
                                <span className={spaceWeather.kp >= 5 ? 'text-red-400' : 'text-slate-200'}>
                                  Kp {spaceWeather.kp}
                                </span>
                              </div>
                            ) : (
                              <select
                                value={solarActivity}
                                onChange={(e) => setSolarActivity(e.target.value)}
                                className="mt-1 w-full rounded border border-emerald-500/25 bg-[#0a120d] px-2 py-0.5 text-[10px] text-slate-200 outline-none"
                              >
                                {SOLAR_LEVELS.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    SSN: {s.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          {activeLink?.amResult && (
                            <button
                              type="button"
                              onClick={() => setFreqMHz(activeLink.amResult.fotMHz)}
                              className="flex w-full items-center justify-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/15 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <Sparkles className="h-3 w-3" />
                              ใช้ FOT แนะนำ ({activeLink.amResult.fotMHz.toFixed(2)} MHz)
                            </button>
                          )}
                        </div>
                      )}
                    </div>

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

            {/* RIGHT COLUMN (Hidden on mobile when stations sheet is open so sheets never overlap) */}
            <div
              className={`pointer-events-none min-w-0 flex-1 flex-col justify-between gap-2 ${
                mobileView === 'stations' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {/* Show HUD Stats ONLY when a Tx -> Rx link exists! */}
              {activeLink ? (
                <div className="pointer-events-auto shrink-0">
                  <SummaryCards
                    mode={mode}
                    distanceKm={activeLink.distanceKm}
                    bearing={activeLink.bearing}
                    freqMHz={freqMHz}
                    fmResult={activeLink.fmResult}
                    relayEnabled={Boolean(relayStation)}
                    relaySummary={activeLink.relaySummary}
                    amResult={activeLink.amResult}
                    collapsed={isHudStatsCollapsed}
                    onToggleCollapse={() => setIsHudStatsCollapsed((v) => !v)}
                  />
                </div>
              ) : (
                <div />
              )}

              {/* Open Map Center — clean welcome pill ONLY when 0 stations */}
              <div className="pointer-events-none flex flex-1 items-end justify-center pb-2 md:pb-4">
                {stations.length === 0 && !mapAction && (
                  <TacticalHudCard className="pointer-events-auto px-3.5 py-2.5 text-center" bracketSize="h-2.5 w-2.5">
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <span className="text-xs text-slate-200">
                        แผนที่โล่งพร้อมใช้งาน — ปักหมุดสถานีวิทยุของคุณเองได้เลย
                      </span>
                      <button
                        type="button"
                        onClick={() => startAddOnMap('tx')}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded border border-emerald-400 bg-emerald-500/25 px-3 py-1 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        ปักหมุดแม่ข่าย (Tx)
                      </button>
                    </div>
                  </TacticalHudCard>
                )}
              </div>

              {/* Bottom Floating Analytics Dock (Desktop: collapsible dock | Mobile: only visible when mobileView==='analytics') */}
              {activeLink && (
                <section
                  aria-label="กราฟวิเคราะห์การแพร่กระจายคลื่นและโครงข่าย"
                  className={`pointer-events-auto shrink-0 ${
                    mobileView === 'analytics' ? 'block' : 'hidden md:block'
                  }`}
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
                              กราฟภูมิประเทศ
                            </>
                          ) : (
                            <>
                              <Waves className="h-3.5 w-3.5 text-emerald-400" />
                              พยากรณ์ HF 24 ชม.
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
                          {mode === 'FM' ? 'Link Budget' : 'รายละเอียด HF'}
                        </button>

                        {netLinks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setBottomTab('net');
                              setIsBottomOpen(true);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                              bottomTab === 'net' && isBottomOpen
                                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                : 'border-transparent text-slate-400 hover:border-emerald-500/25 hover:text-slate-200'
                            }`}
                          >
                            <Network className="h-3.5 w-3.5 text-emerald-400" />
                            โครงข่าย ({netLinks.length})
                          </button>
                        )}

                        {/* Multi-Rx Active Link Switcher */}
                        {netLinks.length > 1 && bottomTab !== 'net' && (
                          <select
                            aria-label="เลือกเส้นทางลูกข่ายที่ต้องการดูกราฟ"
                            value={activeLink.rx.id}
                            onChange={(e) => setActiveRxId(e.target.value)}
                            className="rounded border border-amber-400/40 bg-black/55 px-2 py-0.5 text-[11px] font-medium text-amber-300 outline-none"
                          >
                            {netLinks.map((lnk, idx) => (
                              <option key={lnk.rx.id} value={lnk.rx.id} className="bg-[#0a120d]">
                                R{idx + 1}: {lnk.rx.name} ({lnk.distanceKm.toFixed(1)} กม.)
                              </option>
                            ))}
                          </select>
                        )}

                        {/* Relay Leg Switcher */}
                        {isRelayActive && bottomTab !== 'net' && (
                          <div className="inline-flex rounded border border-cyan-500/35 bg-black/50 p-0.5 text-[10.5px]">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRelayLeg('leg1');
                                setIsBottomOpen(true);
                              }}
                              className={`rounded px-2 py-0.5 font-semibold ${
                                activeRelayLeg === 'leg1'
                                  ? 'bg-cyan-500/25 text-cyan-200'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              ช่วง 1 (Tx→RLY)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRelayLeg('leg2');
                                setIsBottomOpen(true);
                              }}
                              className={`rounded px-2 py-0.5 font-semibold ${
                                activeRelayLeg === 'leg2'
                                  ? 'bg-cyan-500/25 text-cyan-200'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              ช่วง 2 (RLY→Rx)
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {activeStatusObj && (
                          <span
                            className={`hidden rounded border px-2 py-0.5 text-[10.5px] font-bold sm:inline-block ${statusBadgeColor}`}
                          >
                            {activeStatusObj.status}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsBottomOpen((v) => !v)}
                          className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-black/45 px-2 py-0.5 text-[11px] font-medium text-emerald-400 hover:border-emerald-400"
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

                    {/* Dock Body */}
                    {isBottomOpen && (
                      <div className="max-h-[34vh] overflow-y-auto px-3 py-2.5 sm:max-h-[38vh]">
                        {bottomTab === 'net' ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-emerald-500/25 text-[10.5px] text-emerald-400/85">
                                  <th className="py-1.5 pr-2">สถานีลูกข่าย (Rx)</th>
                                  <th className="px-2 py-1.5 text-right">ระยะทาง</th>
                                  <th className="px-2 py-1.5 text-center">มุมทิศ</th>
                                  <th className="px-2 py-1.5 text-right">Rx Power</th>
                                  <th className="px-2 py-1.5">สถานะ</th>
                                  <th className="py-1.5 pl-2 text-right">ดูกราฟ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-emerald-500/15">
                                {netLinks.map((lnk, idx) => {
                                  const res =
                                    mode === 'FM'
                                      ? lnk.relaySummary || lnk.fmResult
                                      : lnk.amResult;
                                  const dist =
                                    mode === 'FM' && lnk.relaySummary
                                      ? lnk.relaySummary.totalDistKm
                                      : lnk.distanceKm;
                                  const rxp =
                                    mode === 'FM' && lnk.relaySummary
                                      ? Math.min(
                                          lnk.relaySummary.leg1?.rxPowerDbm ?? -999,
                                          lnk.relaySummary.leg2?.rxPowerDbm ?? -999
                                        )
                                      : res?.rxPowerDbm;
                                  const pillCls =
                                    res?.statusCode === 'blocked'
                                      ? 'text-red-400'
                                      : res?.statusCode === 'weak'
                                        ? 'text-amber-400'
                                        : 'text-emerald-400';

                                  return (
                                    <tr
                                      key={lnk.rx.id}
                                      className={`hover:bg-emerald-950/30 ${
                                        lnk.rx.id === activeRxId ? 'bg-emerald-950/20' : ''
                                      }`}
                                    >
                                      <td className="py-1.5 pr-2 font-medium text-slate-100">
                                        <span className="font-mono mr-1.5 text-amber-300">R{idx + 1}</span>
                                        {lnk.rx.name}
                                      </td>
                                      <td className="font-mono px-2 py-1.5 text-right text-slate-200">
                                        {dist.toFixed(1)} กม.
                                      </td>
                                      <td className="font-mono px-2 py-1.5 text-center text-slate-300">
                                        {lnk.bearing.azimuth.toFixed(1)}° ({lnk.bearing.cardinalEn})
                                      </td>
                                      <td className="font-mono px-2 py-1.5 text-right text-slate-200">
                                        {Number.isFinite(rxp) ? `${rxp.toFixed(1)} dBm` : '—'}
                                      </td>
                                      <td className={`px-2 py-1.5 font-bold ${pillCls}`}>
                                        {res?.status || '—'}
                                      </td>
                                      <td className="py-1.5 pl-2 text-right">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveRxId(lnk.rx.id);
                                            setBottomTab('chart');
                                          }}
                                          className="rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                                        >
                                          วิเคราะห์
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : bottomTab === 'chart' ? (
                          mode === 'FM' ? (
                            <ElevationProfileChart
                              fmResult={displayedFmResult}
                              elevationMeta={displayedElevMeta}
                              isLoadingElevation={isLoadingElevation}
                              forceSimulated={forceSimulated}
                              onToggleSimulated={() => setForceSimulated((v) => !v)}
                              onRefreshElevation={handleForceRefreshElevation}
                            />
                          ) : (
                            <AmPropagationChart
                              amResult={activeLink.amResult}
                              freqMHz={freqMHz}
                              distanceKm={activeLink.distanceKm}
                            />
                          )
                        ) : (
                          <LinkBudgetPanel
                            mode={mode}
                            fmResult={displayedFmResult}
                            amResult={activeLink.amResult}
                            tx={
                              isRelayActive && activeRelayLeg === 'leg2'
                                ? relayStation
                                : activeLink.tx
                            }
                            rx={
                              isRelayActive && activeRelayLeg === 'leg1'
                                ? relayStation
                                : activeLink.rx
                            }
                            txAntenna={
                              isRelayActive && activeRelayLeg === 'leg2'
                                ? activeLink.rlyAnt
                                : activeLink.txAnt
                            }
                            rxAntenna={
                              isRelayActive && activeRelayLeg === 'leg1'
                                ? activeLink.rlyAnt
                                : activeLink.rxAnt
                            }
                            distanceKm={
                              isRelayActive
                                ? activeRelayLeg === 'leg1'
                                  ? activeLink.relaySummary.leg1DistKm
                                  : activeLink.relaySummary.leg2DistKm
                                : activeLink.distanceKm
                            }
                            onApplyRecommendedFreq={(f) => setFreqMHz(f)}
                          />
                        )}
                      </div>
                    )}
                  </TacticalHudCard>
                </section>
              )}
            </div>
          </div>
        </div>

        {/* MOBILE BOTTOM NAVIGATION BAR (< 768px — Thumb-Friendly 4-Tab Field Bar) */}
        <nav
          aria-label="แถบนำทางมือถือ"
          className="safe-bottom pointer-events-auto fixed right-0 bottom-0 left-0 z-[1140] border-t border-emerald-500/35 bg-[#08100b]/95 backdrop-blur-md md:hidden"
        >
          <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg text-[10.5px] font-semibold transition ${
                mobileView === 'map'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                  : 'text-slate-400'
              }`}
            >
              <MapIcon className="mb-0.5 h-4 w-4" />
              แผนที่
            </button>

            <button
              type="button"
              onClick={() => setMobileView((v) => (v === 'stations' ? 'map' : 'stations'))}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg text-[10.5px] font-semibold transition ${
                mobileView === 'stations'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                  : 'text-slate-400'
              }`}
            >
              <SlidersHorizontal className="mb-0.5 h-4 w-4" />
              สถานี ({stations.length})
            </button>

            <button
              type="button"
              disabled={!activeLink}
              onClick={() => {
                setIsBottomOpen(true);
                setMobileView((v) => (v === 'analytics' ? 'map' : 'analytics'));
              }}
              className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-lg text-[10.5px] font-semibold transition disabled:opacity-35 ${
                mobileView === 'analytics'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                  : 'text-slate-400'
              }`}
            >
              <Activity className="mb-0.5 h-4 w-4" />
              กราฟ/ผล
              {activeStatusObj && (
                <span
                  className={`absolute top-1.5 right-3 h-2 w-2 rounded-full ${
                    activeStatusObj.statusCode === 'blocked'
                      ? 'bg-red-500'
                      : activeStatusObj.statusCode === 'weak'
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => startAddOnMap(nextQuickAddRole)}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg text-[10.5px] font-bold transition ${
                mapAction?.type === 'add'
                  ? 'bg-emerald-400 text-[#050a07]'
                  : 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/45'
              }`}
            >
              <Plus className="mb-0.5 h-4 w-4" />
              {!txStation ? 'ปัก Tx' : 'เพิ่ม Rx'}
            </button>
          </div>
        </nav>

        {/* Built-in Tactical User Guide, CEOI, and Field RF Toolkit Modals */}
        <UserGuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          currentMode={mode}
        />

        <CeoiModal
          isOpen={isCeoiOpen}
          onClose={() => setIsCeoiOpen(false)}
          ceoi={ceoi}
          onChange={setCeoi}
          stations={stations}
          freqMHz={freqMHz}
          mode={mode}
        />

        <FieldCalcModal
          isOpen={isCalcOpen}
          onClose={() => setIsCalcOpen(false)}
          freqMHz={freqMHz}
          mode={mode}
          defaultTxPowerW={txStation?.powerW || 50}
          onApplyCableLoss={(lossDb) => {
            setStations((prev) => prev.map((s) => ({ ...s, cableLossDb: lossDb })));
          }}
        />
      </div>

      {/* Print-Friendly A4 PDF Report with Multi-Station MIL-STD-2525D Route Map + Vector Charts + CEOI */}
      <PrintReport
        mode={mode}
        freqMHz={freqMHz}
        stations={stations}
        txStation={txStation}
        relayStation={relayStation}
        stationMgrsMap={stationMgrsMap}
        antennas={presets.antennas}
        netLinks={netLinks}
        activeLink={activeLink}
        clutterProfile={clutterProfile}
        printTileStyle={printTileStyle}
        symbolTheme={symbolTheme}
        ceoi={ceoi}
        coverageData={mode === 'FM' ? coverageData : null}
      />
    </>
  );
}
