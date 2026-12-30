import { useState, useEffect, useRef } from 'react';
import { Search, MapPin, X, Loader2 } from 'lucide-react';

export default function PlaceSearchBox({
  landmarks = [],
  mode,
  hasTx,
  onAddStationAtLocation,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setIsOpen(false);
        setMobileExpanded(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(landmarks.slice(0, 6).map((l) => ({ ...l, source: 'landmark' })));
      setIsSearching(false);
      return;
    }

    const qLower = trimmed.toLowerCase();
    const localMatches = landmarks
      .filter((l) => l.name.toLowerCase().includes(qLower))
      .slice(0, 5)
      .map((l) => ({ ...l, source: 'landmark' }));

    setResults(localMatches);

    if (trimmed.length < 2) {
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=th&limit=5&accept-language=th&q=${encodeURIComponent(trimmed)}`;
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('Search failed');
        const data = await res.json();
        if (cancelled || !Array.isArray(data)) return;

        const remoteMatches = data.map((item) => ({
          name: item.display_name.split(',').slice(0, 2).join(', '),
          lat: Number(parseFloat(item.lat).toFixed(6)),
          lon: Number(parseFloat(item.lon).toFixed(6)),
          source: 'osm',
        }));

        const merged = [...localMatches];
        for (const rm of remoteMatches) {
          const dup = merged.some(
            (m) => Math.abs(m.lat - rm.lat) < 0.01 && Math.abs(m.lon - rm.lon) < 0.01
          );
          if (!dup) merged.push(rm);
        }
        setResults(merged.slice(0, 7));
      } catch {
        // Offline fallback keeps local matches
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 380);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, landmarks]);

  const handleAssign = (role, item) => {
    onAddStationAtLocation(role, item);
    setIsOpen(false);
    setMobileExpanded(false);
    setQuery('');
  };

  return (
    <div ref={boxRef} className="relative flex justify-end">
      {/* Compact Search Trigger on Mobile (< sm) when collapsed */}
      {!mobileExpanded && (
        <button
          type="button"
          onClick={() => {
            setMobileExpanded(true);
            setIsOpen(true);
          }}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/35 bg-[#0a120d]/85 text-emerald-400 shadow-[0_0_18px_rgba(0,0,0,0.6)] backdrop-blur-md sm:hidden"
          title="ค้นหาสถานที่ในไทย"
        >
          <Search className="h-4 w-4" />
        </button>
      )}

      <div
        className={`${
          mobileExpanded ? 'flex' : 'hidden sm:flex'
        } items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-[#0a120d]/85 px-2.5 py-2 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md sm:py-1.5`}
      >
        {isSearching ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-400" />
        ) : (
          <Search className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        )}
        <input
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder="ค้นหาสถานที่ในไทย..."
          className="w-44 bg-transparent text-xs text-slate-100 placeholder-slate-400 outline-none sm:w-52 sm:text-[11px]"
        />
        {(query || mobileExpanded) && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setMobileExpanded(false);
              setIsOpen(false);
            }}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute right-0 mt-1.5 max-h-64 w-72 overflow-y-auto rounded-lg border border-emerald-500/35 bg-[#08100b]/95 p-1.5 shadow-[0_0_25px_rgba(0,0,0,0.85)] backdrop-blur-md">
          <div className="mb-1 px-1.5 text-[9.5px] font-semibold tracking-wider text-emerald-400/75 uppercase">
            {query.trim() ? 'ผลการค้นหาในประเทศไทย' : 'สถานที่สำคัญในไทย (คลิกเพิ่มสถานี)'}
          </div>
          <div className="space-y-1">
            {results.map((item, idx) => (
              <div
                key={`${item.lat}_${item.lon}_${idx}`}
                className="rounded border border-emerald-500/15 bg-black/35 p-1.5 transition hover:border-emerald-400/40"
              >
                <div className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-medium text-slate-100">
                      {item.name}
                    </div>
                    <div className="font-mono text-[9.5px] tracking-wider text-slate-400">
                      {item.lat.toFixed(4)}, {item.lon.toFixed(4)}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-4">
                  <button
                    type="button"
                    onClick={() => handleAssign('tx', item)}
                    className="rounded border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                  >
                    {hasTx ? 'ย้าย/ตั้ง Tx' : '+ แม่ข่าย Tx'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAssign('rx', item)}
                    className="rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/30"
                  >
                    + ลูกข่าย Rx
                  </button>
                  {mode === 'FM' && (
                    <button
                      type="button"
                      onClick={() => handleAssign('relay', item)}
                      className="rounded border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/30"
                    >
                      + รีเลย์ RLY
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
