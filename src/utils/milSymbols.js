/**
 * MIL-STD-2525D / APP-6D Military Tactical Radio & Signal Unit Symbols (Pure Vector SVG)
 * Renders identically across Leaflet map markers, Station cards, and A4 PDF Print Reports.
 */

export const MIL_SYMBOL_TYPES = [
  {
    id: 'signal_hq',
    label: 'บก. / แม่ข่ายสื่อสาร (Signal HQ)',
    shortLabel: 'บก.สื่อสาร (HQ)',
    defaultForRole: 'tx',
  },
  {
    id: 'signal_unit',
    label: 'สถานีวิทยุ / หน่วยสื่อสาร (Signal)',
    shortLabel: 'หน่วยสื่อสาร',
    defaultForRole: 'rx',
  },
  {
    id: 'radio_relay',
    label: 'สถานีทวนสัญญาณ (Radio Relay)',
    shortLabel: 'ทวนสัญญาณ (RLY)',
    defaultForRole: 'relay',
  },
  {
    id: 'recon_manpack',
    label: 'ชุดลาดตระเวน / ทหารราบ (Manpack)',
    shortLabel: 'ลาดตระเวน/ราบ',
  },
  {
    id: 'mobile_radio',
    label: 'รถสื่อสารเคลื่อนที่ (Mobile)',
    shortLabel: 'รถสื่อสาร',
  },
  {
    id: 'radio_tower',
    label: 'หอเสาวิทยุประจำที่ (Fixed Tower)',
    shortLabel: 'หอเสาวิทยุ',
  },
];

export const MIL_ECHELONS = [
  { id: 'none', label: 'ไม่ระบุระดับหน่วย', mark: '' },
  { id: 'squad', label: 'หมู่ (●)', mark: '●' },
  { id: 'section', label: 'ตอน (●●)', mark: '●●' },
  { id: 'platoon', label: 'หมวด (●●●)', mark: '●●●' },
  { id: 'company', label: 'กองร้อย (I)', mark: 'I' },
  { id: 'battalion', label: 'กองพัน (II)', mark: 'II' },
  { id: 'regiment', label: 'กรม (III)', mark: 'III' },
  { id: 'brigade', label: 'กองพลน้อย (X)', mark: 'X' },
];

export function getDefaultSymbolType(role, radioId = '') {
  if (role === 'tx') return 'signal_hq';
  if (role === 'relay') return 'radio_relay';
  if (radioId === 'mobile' || radioId === 'icom_mobile') return 'mobile_radio';
  if (radioId === 'base') return 'radio_tower';
  if (radioId === 'handheld' || radioId === 'prc152' || radioId === 'prc77') return 'recon_manpack';
  return 'signal_unit';
}

export function getSymbolPalette({ role = 'rx', theme = 'nato', forPrint = false }) {
  if (forPrint) {
    if (theme === 'nato') {
      // Authentic APP-6D Friendly Blue on white A4 paper
      return {
        fill: '#bae6fd',
        stroke: '#0369a1',
        fg: '#0c4a6e',
        badgeBg: role === 'tx' ? '#047857' : role === 'relay' ? '#0e7490' : '#b45309',
        badgeText: '#ffffff',
      };
    }
    return {
      fill: role === 'tx' ? '#d1fae5' : role === 'relay' ? '#cffafe' : '#fef3c7',
      stroke: role === 'tx' ? '#047857' : role === 'relay' ? '#0e7490' : '#b45309',
      fg: '#0f172a',
      badgeBg: role === 'tx' ? '#047857' : role === 'relay' ? '#0e7490' : '#b45309',
      badgeText: '#ffffff',
    };
  }

  // On-screen dark tactical HUD
  if (theme === 'nato') {
    return {
      fill: 'rgba(12, 74, 110, 0.88)',
      stroke: '#38bdf8',
      fg: '#e0f2fe',
      glow: 'rgba(56, 189, 248, 0.55)',
      badgeBg: role === 'tx' ? '#10b981' : role === 'relay' ? '#22d3ee' : '#f59e0b',
      badgeText: '#050a07',
    };
  }

  // HUD Tactical Emerald/Cyan/Amber palette
  if (role === 'tx') {
    return {
      fill: 'rgba(6, 46, 28, 0.9)',
      stroke: '#34d399',
      fg: '#d1fae5',
      glow: 'rgba(52, 211, 153, 0.65)',
      badgeBg: '#34d399',
      badgeText: '#050a07',
    };
  }
  if (role === 'relay') {
    return {
      fill: 'rgba(8, 40, 52, 0.9)',
      stroke: '#22d3ee',
      fg: '#cffafe',
      glow: 'rgba(34, 211, 238, 0.6)',
      badgeBg: '#22d3ee',
      badgeText: '#050a07',
    };
  }
  return {
    fill: 'rgba(48, 30, 6, 0.9)',
    stroke: '#fbbf24',
    fg: '#fef3c7',
    glow: 'rgba(251, 191, 36, 0.55)',
    badgeBg: '#fbbf24',
    badgeText: '#050a07',
  };
}

/**
 * Render inner SVG markup (viewBox 0 0 64 56) for any MIL-STD-2525D radio symbol.
 * Frame sits at x=10..54 (w=44), y=14..42 (h=28) -> authentic 1.57:1 NATO ground unit rectangle.
 */
export function buildMilSymbolInnerSvg({
  symbolType = 'signal_unit',
  echelon = 'none',
  role = 'rx',
  theme = 'nato',
  badgeText = '',
  forPrint = false,
  isSelected = false,
}) {
  const pal = getSymbolPalette({ role, theme, forPrint });
  const echObj = MIL_ECHELONS.find((e) => e.id === echelon) || MIL_ECHELONS[0];
  const isHq = symbolType === 'signal_hq';
  const isMobile = symbolType === 'mobile_radio';

  // Echelon amplifier centered above the frame (y=10)
  const echelonSvg = echObj.mark
    ? `<text x="32" y="10.5" text-anchor="middle" fill="${pal.stroke}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="800" letter-spacing="0.5">${echObj.mark}</text>`
    : '';

  // HQ Flagstaff extending down from bottom-left of rectangle
  const hqStaffSvg = isHq
    ? `<line x1="10" y1="42" x2="10" y2="54" stroke="${pal.stroke}" stroke-width="2.4" stroke-linecap="round"/>`
    : '';

  // Wheeled mobility modifier (3 small circles under rectangle)
  const wheelsSvg = isMobile
    ? `
      <circle cx="17" cy="46.5" r="2.7" fill="none" stroke="${pal.stroke}" stroke-width="1.8"/>
      <circle cx="32" cy="46.5" r="2.7" fill="none" stroke="${pal.stroke}" stroke-width="1.8"/>
      <circle cx="47" cy="46.5" r="2.7" fill="none" stroke="${pal.stroke}" stroke-width="1.8"/>
    `
    : '';

  // Selection dashed outer highlight ring
  const selectSvg = isSelected
    ? `<rect x="6" y="10.5" width="52" height="35" rx="3" fill="none" stroke="#fde047" stroke-width="1.6" stroke-dasharray="4 3"/>`
    : '';

  // Core Military Symbol Graphics inside frame (x=10..54, y=14..42)
  let interiorSvg = '';
  switch (symbolType) {
    case 'signal_hq':
    case 'signal_unit':
    case 'mobile_radio':
      // Classic APP-6D Signal Corps diagonal lightning bolt
      interiorSvg = `
        <polyline points="11,15 35,28 29,28 53,41" fill="none" stroke="${pal.fg}" stroke-width="2.2" stroke-linejoin="miter"/>
      `;
      break;

    case 'radio_relay':
      // Signal lightning bolt + relay/repeater radio wave arc on top-right
      interiorSvg = `
        <polyline points="11,15 35,28 29,28 53,41" fill="none" stroke="${pal.fg}" stroke-width="2" stroke-linejoin="miter"/>
        <circle cx="42" cy="21" r="2.2" fill="${pal.fg}"/>
        <path d="M 38 18 A 5.5 5.5 0 0 1 46 18" fill="none" stroke="${pal.fg}" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M 35.5 16 A 8.5 8.5 0 0 1 48.5 16" fill="none" stroke="${pal.fg}" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>
      `;
      break;

    case 'recon_manpack':
      // Infantry Cross (X) + miniature field whip antenna waves at top center
      interiorSvg = `
        <line x1="11" y1="15" x2="53" y2="41" stroke="${pal.fg}" stroke-width="1.9"/>
        <line x1="53" y1="15" x2="11" y2="41" stroke="${pal.fg}" stroke-width="1.9"/>
        <line x1="32" y1="16" x2="32" y2="23" stroke="${pal.fg}" stroke-width="1.8"/>
        <path d="M 28.5 18.5 Q 26 20 28.5 21.5 M 35.5 18.5 Q 38 20 35.5 21.5" fill="none" stroke="${pal.fg}" stroke-width="1.3" stroke-linecap="round"/>
      `;
      break;

    case 'radio_tower':
      // Fixed Radio Mast / Tower + dual RF arcs
      interiorSvg = `
        <polygon points="32,18 25,40 39,40" fill="none" stroke="${pal.fg}" stroke-width="1.8" stroke-linejoin="round"/>
        <line x1="27.5" y1="32" x2="36.5" y2="32" stroke="${pal.fg}" stroke-width="1.5"/>
        <line x1="29.5" y1="25" x2="34.5" y2="25" stroke="${pal.fg}" stroke-width="1.4"/>
        <circle cx="32" cy="18" r="2" fill="${pal.fg}"/>
        <path d="M 24 20 A 8.5 8.5 0 0 1 24 27 M 40 20 A 8.5 8.5 0 0 0 40 27" fill="none" stroke="${pal.fg}" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M 20 18 A 12.5 12.5 0 0 1 20 29 M 44 18 A 12.5 12.5 0 0 0 44 29" fill="none" stroke="${pal.fg}" stroke-width="1.2" stroke-linecap="round" opacity="0.75"/>
      `;
      break;

    default:
      interiorSvg = `
        <polyline points="11,15 35,28 29,28 53,41" fill="none" stroke="${pal.fg}" stroke-width="2.2"/>
      `;
  }

  // Optional compact role badge (TX / RLY / R1) pinned cleanly at top-right corner
  const badgeSvg = badgeText
    ? `
      <rect x="40" y="34" width="22" height="12" rx="2.5" fill="${pal.badgeBg}" stroke="${forPrint ? '#ffffff' : '#050a07'}" stroke-width="1.2"/>
      <text x="51" y="42.5" text-anchor="middle" fill="${pal.badgeText}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="800">${badgeText}</text>
    `
    : '';

  return `
    ${selectSvg}
    ${echelonSvg}
    ${hqStaffSvg}
    <rect x="10" y="14" width="44" height="28" rx="1.5" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="2.3"/>
    ${interiorSvg}
    ${wheelsSvg}
    ${badgeSvg}
  `;
}

/**
 * Full standalone <svg> HTML string for Leaflet L.divIcon
 */
export function buildLeafletMilMarkerHtml({
  symbolType,
  echelon,
  role,
  theme = 'nato',
  badgeText,
  isSelected = false,
}) {
  const pal = getSymbolPalette({ role, theme, forPrint: false });
  const inner = buildMilSymbolInnerSvg({
    symbolType,
    echelon,
    role,
    theme,
    badgeText,
    forPrint: false,
    isSelected,
  });

  const pulseRings =
    role === 'tx'
      ? `
        <span class="tx-pulse-ring-1" style="
          position:absolute;width:40px;height:40px;border-radius:9999px;
          border:2px solid ${pal.stroke};background:${pal.glow};opacity:0.25;
        "></span>
        <span class="tx-pulse-ring-2" style="
          position:absolute;width:40px;height:40px;border-radius:9999px;
          border:1.5px solid ${pal.stroke};background:transparent;
        "></span>
      `
      : '';

  return `
    <div style="position:relative;width:64px;height:56px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 8px rgba(0,0,0,0.75));">
      ${pulseRings}
      <svg viewBox="0 0 64 56" width="64" height="56" style="position:relative;overflow:visible;">
        ${inner}
      </svg>
    </div>
  `;
}
