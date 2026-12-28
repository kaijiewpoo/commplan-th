/**
 * Reusable Tactical Military HUD Glassmorphism Container
 * Features bg-[#0a120d]/70, backdrop-blur-md, emerald border, and 4 emerald-400 tactical corner brackets.
 */
export default function TacticalHudCard({
  children,
  className = '',
  showBrackets = true,
  bracketSize = 'h-2.5 w-2.5',
}) {
  return (
    <div
      className={`relative rounded-lg border border-emerald-500/25 bg-[#0a120d]/70 shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md ${className}`}
    >
      {showBrackets && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-px -left-px ${bracketSize} rounded-tl-[2px] border-t-2 border-l-2 border-emerald-400`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-px -right-px ${bracketSize} rounded-tr-[2px] border-t-2 border-r-2 border-emerald-400`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-px -left-px ${bracketSize} rounded-bl-[2px] border-b-2 border-l-2 border-emerald-400`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -right-px -bottom-px ${bracketSize} rounded-br-[2px] border-r-2 border-b-2 border-emerald-400`}
          />
        </>
      )}
      {children}
    </div>
  );
}
