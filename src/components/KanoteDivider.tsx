/**
 * Minimal kanote-inspired divider: a centred lotus diamond flanked by soft
 * scroll curves. Pure inline SVG using currentColor so it inherits theme
 * tokens and adapts to every palette and light/dark mode.
 */
export function KanoteDivider({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 18"
      fill="none"
      aria-hidden="true"
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <g stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 9 H86" opacity="0.4" />
        <path d="M154 9 H238" opacity="0.4" />
        <path d="M88 9 C94 5 99 4 104 6 C100 8 98 9 94 10" opacity="0.65" />
        <path d="M152 9 C146 5 141 4 136 6 C140 8 142 9 146 10" opacity="0.65" />
        <path d="M100 9 C108 3 114 3 120 9 C114 15 108 15 100 9 Z" />
        <path d="M140 9 C132 3 126 3 120 9 C126 15 132 15 140 9 Z" />
        <path d="M120 2.5 C123.5 6 123.5 12 120 15.5 C116.5 12 116.5 6 120 2.5 Z" opacity="0.75" />
        <path d="M113 9 H127" opacity="0.55" />
        <circle cx="120" cy="9" r="1.9" fill="currentColor" stroke="none" />
      </g>
    </svg>
  )
}
