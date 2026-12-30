const STORAGE_KEY = 'commplan_th_saved_plans_v3';

/**
 * Encode multi-station plan state into a compact shareable URL
 */
export function buildShareUrl(state) {
  const params = new URLSearchParams();
  params.set('v', '3');
  params.set('m', state.mode);
  params.set('f', String(Number(state.freqMHz.toFixed(3))));
  params.set('ts', state.timeSlot);
  params.set('sol', state.solarActivity);
  params.set('cl', state.clutterId || 'open');
  params.set('sym', state.symbolTheme || 'nato');

  // Compact station array encoding
  const compactStations = (state.stations || []).map((st) => ({
    r: st.role,
    n: st.name,
    a: Number(st.lat.toFixed(5)),
    o: Number(st.lon.toFixed(5)),
    rd: st.radioId,
    an: st.antennaId,
    h: st.antHeightM,
    p: st.powerW,
    s: st.rxSensitivityDbm,
    c: st.cableLossDb,
    sy: st.symbolType || undefined,
    ec: st.echelon && st.echelon !== 'none' ? st.echelon : undefined,
  }));
  params.set('st', JSON.stringify(compactStations));

  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?${params.toString()}`;
}

/**
 * Parse shared URL (supports both v3 multi-station format & legacy v2 format)
 */
export function parseShareUrl(searchString) {
  try {
    const params = new URLSearchParams(searchString || window.location.search);

    if (params.has('st')) {
      const raw = JSON.parse(params.get('st'));
      if (!Array.isArray(raw)) return null;
      const stations = raw
        .filter((s) => Number.isFinite(s?.a) && Number.isFinite(s?.o))
        .map((s, idx) => ({
          id: `st_url_${idx}_${Date.now()}`,
          role: s.r === 'tx' || s.r === 'relay' ? s.r : 'rx',
          name: s.n || `สถานี ${idx + 1}`,
          lat: s.a,
          lon: s.o,
          radioId: s.rd || 'base',
          antennaId: s.an || 'collinear',
          antHeightM: Number.isFinite(s.h) ? s.h : 10,
          powerW: Number.isFinite(s.p) ? s.p : 20,
          rxSensitivityDbm: Number.isFinite(s.s) ? s.s : -118,
          cableLossDb: Number.isFinite(s.c) ? s.c : 1.0,
          symbolType: s.sy || undefined,
          echelon: s.ec || 'none',
        }));

      const mode = params.get('m') === 'AM' ? 'AM' : 'FM';
      const f = parseFloat(params.get('f'));
      return {
        mode,
        freqMHz: Number.isFinite(f) ? f : mode === 'AM' ? 7.1 : 145.0,
        timeSlot: params.get('ts') || 'day',
        solarActivity: params.get('sol') || 'medium',
        clutterId: params.get('cl') || 'open',
        symbolTheme: params.get('sym') === 'hud' ? 'hud' : 'nato',
        stations,
      };
    }

    // Legacy v2 URL compatibility
    if (params.has('tx') && params.has('rx')) {
      const parseTuple = (str, role, name) => {
        const parts = (str || '').split(',');
        const lat = parseFloat(parts[0]);
        const lon = parseFloat(parts[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        return {
          id: `st_legacy_${role}`,
          role,
          name,
          lat,
          lon,
          radioId: parts[2] || 'base',
          antennaId: parts[3] || 'collinear',
          antHeightM: Number.isFinite(parseFloat(parts[4])) ? parseFloat(parts[4]) : 10,
        };
      };
      const stations = [];
      const tx = parseTuple(params.get('tx'), 'tx', params.get('txn') || 'สถานีแม่ข่าย Tx');
      const rx = parseTuple(params.get('rx'), 'rx', params.get('rxn') || 'สถานีลูกข่าย Rx');
      if (tx) stations.push(tx);
      if (params.get('re') === '1' && params.has('rl')) {
        const rly = parseTuple(params.get('rl'), 'relay', params.get('rln') || 'สถานีทวนสัญญาณ Relay');
        if (rly) stations.push(rly);
      }
      if (rx) stations.push(rx);

      const mode = params.get('m') === 'AM' ? 'AM' : 'FM';
      const f = parseFloat(params.get('f'));
      return {
        mode,
        freqMHz: Number.isFinite(f) ? f : mode === 'AM' ? 7.1 : 145.0,
        timeSlot: params.get('ts') || 'day',
        solarActivity: params.get('sol') || 'medium',
        clutterId: params.get('cl') || 'open',
        stations,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function loadSavedPlans() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePlanToStorage(plan) {
  const existing = loadSavedPlans();
  const next = [
    {
      ...plan,
      id: `plan_${Date.now()}`,
      savedAt: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 15);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota error
  }
  return next;
}

export function deleteSavedPlan(planId) {
  const next = loadSavedPlans().filter((p) => p.id !== planId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
  return next;
}
