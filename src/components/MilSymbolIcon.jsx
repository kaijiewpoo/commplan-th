import { buildMilSymbolInnerSvg } from '../utils/milSymbols';

/**
 * React component rendering a crisp MIL-STD-2525D / APP-6D Radio Symbol SVG
 */
export default function MilSymbolIcon({
  symbolType = 'signal_unit',
  echelon = 'none',
  role = 'rx',
  theme = 'nato',
  badgeText = '',
  forPrint = false,
  isSelected = false,
  className = 'h-9 w-11',
}) {
  const innerHtml = buildMilSymbolInnerSvg({
    symbolType,
    echelon,
    role,
    theme,
    badgeText,
    forPrint,
    isSelected,
  });

  return (
    <svg
      viewBox="0 0 64 56"
      className={`shrink-0 overflow-visible ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: innerHtml }}
    />
  );
}
