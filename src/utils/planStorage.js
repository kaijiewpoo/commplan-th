const STORAGE_KEY = 'commplan_th_saved_plans_v2';

/**
 * Encode current plan state into a compact shareable URL
 */
export function buildShareUrl(state) {
  const params = new URLSearchParams();
  params.set('m', state.mode);
  params.set('f', String(Number(state.freqMHz.toFixed(3))));
  params.set('ts', state.timeSlot);
  params.set('sol', state.solarActivity);
  params.set('cl', state.clutterId || 'open');

  params.set('tx', `${state.tx.lat.toFixed(5)},${state.tx.lon.toFixed(5)},${state.tx.radioId},${state.tx.antennaId},${state.tx.antHeightM}`);
  params.set('txn', state.tx.name);

  params.set('rx', `${state.rx.lat.toFixed(5)},${state.rx.lon.toFixed(5)},${state.rx.radioId},${state.rx.antennaId},${state.rx.antHeightM}`);
  params.set('rxn', state.rx.name);

  if (state.relayEnabled && state.relay) {
    params.set('re', '1');
    params.set('rl', `${state.relay.lat.toFixed(5)},${state.relay.lon.toFixed(5)},${state.relay.radioId},${state.relay.antennaId},${state.relay.antHeightM}`);
    params.set('rln', state.relay.name);
  }

  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?${params.toString()}`;
}

function parseStationTuple(str, name) {
  if (!str) return null;
  const parts = str.split(',');
  if (parts.length < 2) return null;
  const lat = parseFloat(parts[0]);
  const lon = parseFloat(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    name: name || 'สถานีวิทยุ',
    lat,
    lon,
    radioId: parts[2] || 'base',
    antennaId: parts[3] || 'collinear',
    antHeightM: Number.isFinite(parseFloat(parts[4])) ? parseFloat(parts[4]) : 10,
  };
}

/**
 * Parse shared URL query parameters if present
 */
export function parseShareUrl(searchString) {
  try {
    const params = new URLSearchParams(searchString || window.location.search);
    if (!params.has('tx') || !params.has('rx')) return null;

    const tx = parseStationTuple(params.get('tx'), params.get('txn') || 'สถานีแม่ข่าย Tx');
    const rx = parseStationTuple(params.get('rx'), params.get('rxn') || 'สถานีลูกข่าย Rx');
    if (!tx || !rx) return null;

    const mode = params.get('m') === 'AM' ? 'AM' : 'FM';
    const f = parseFloat(params.get('f'));
    const freqMHz = Number.isFinite(f) ? f : mode === 'AM' ? 7.1 : 145.0;
    const relayEnabled = params.get('re') === '1';
    const relay = relayEnabled
      ? parseStationTuple(params.get('rl'), params.get('rln') || 'สถานีทวนสัญญาณ Relay')
      : null;

    return {
      mode,
      freqMHz,
      timeSlot: params.get('ts') || 'day',
      solarActivity: params.get('sol') || 'medium',
      clutterId: params.get('cl') || 'open',
      tx,
      rx,
      relayEnabled: Boolean(relayEnabled && relay),
      relay,
    };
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
    // Ignore quota errors
  }
  return next;
}

export function deleteSavedPlan(planId) {
  const next = loadSavedPlans().filter((p) => p.id !== planId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
