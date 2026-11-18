/** Decorative artwork. Colors come from the theme tokens, so it follows palette and theme. Always hidden from screen readers. */

const NEON = { filter: 'drop-shadow(0 0 6px rgb(var(--glow) / var(--glow-a)))' } as const;
const NEON_2 = { filter: 'drop-shadow(0 0 6px rgb(var(--glow-2) / var(--glow-a)))' } as const;

/** A "404" with a glitching second copy and a network whose link is broken. */
export function NotFoundArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 220" role="presentation" aria-hidden="true" className={className}>
      <g className="fx-float">
        <text
          x="180"
          y="128"
          textAnchor="middle"
          fontSize="112"
          fontWeight="700"
          style={{ fontFamily: 'var(--font-code)', ...NEON_2 }}
          fill="none"
          stroke="var(--secondary)"
          strokeWidth="2"
          opacity="0.6"
          transform="translate(5 3)"
        >
          404
        </text>
        <text
          x="180"
          y="128"
          textAnchor="middle"
          fontSize="112"
          fontWeight="700"
          style={{ fontFamily: 'var(--font-code)', ...NEON }}
          fill="color-mix(in srgb, var(--primary) 10%, transparent)"
          stroke="var(--primary)"
          strokeWidth="2.5"
        >
          404
        </text>
      </g>
      <g stroke="var(--border-strong)" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M40 175 L110 195 L190 178 L270 196 L324 170" />
        <path d="M110 195 L96 150" strokeDasharray="4 7" />
      </g>
      <g className="fx-blink" stroke="var(--secondary)" strokeWidth="3" strokeLinecap="round">
        <path d="M262 170 l12 12 M274 170 l-12 12" />
      </g>
      <g fill="var(--surface)" stroke="var(--primary)" strokeWidth="2.5" style={NEON}>
        <circle cx="40" cy="175" r="7" />
        <circle cx="110" cy="195" r="7" />
        <circle cx="190" cy="178" r="7" />
        <circle cx="324" cy="170" r="7" />
        <circle cx="96" cy="150" r="5" strokeDasharray="3 3" />
      </g>
    </svg>
  );
}

/** A plug and a socket that have come apart, with a spark between them. */
export function ErrorArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 220" role="presentation" aria-hidden="true" className={className}>
      <g className="fx-float" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="var(--primary)" strokeWidth="3" style={NEON}>
          <rect
            x="30"
            y="82"
            width="86"
            height="56"
            rx="14"
            fill="color-mix(in srgb, var(--primary) 10%, transparent)"
          />
          <path d="M116 100 h26 M116 120 h26" />
          <path d="M14 110 h16" />
        </g>
        <g stroke="var(--secondary)" strokeWidth="3" style={NEON_2}>
          <rect
            x="244"
            y="82"
            width="86"
            height="56"
            rx="14"
            fill="color-mix(in srgb, var(--secondary) 10%, transparent)"
          />
          <path d="M244 100 h-26 M244 120 h-26" />
          <path d="M330 110 h16" />
        </g>
      </g>
      <g
        className="fx-blink"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M170 96 l14 -12 l-6 20 l16 -4 l-12 22" />
      </g>
      <g stroke="var(--border-strong)" strokeWidth="2" strokeDasharray="3 8" strokeLinecap="round">
        <path d="M30 172 h300" />
      </g>
    </svg>
  );
}
