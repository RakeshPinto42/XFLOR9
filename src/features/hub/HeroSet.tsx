/**
 * The hero: an orange CRT set with a cassette leaning on it, drawn for XPLOR9. The screen warms up
 * once when the page opens; the cassette's reels turn only while something is actually playing,
 * and the screen names what's on. Decorative: the same facts are in text elsewhere on the page.
 */
export function HeroSet({ onAir, playing }: { onAir: string | null; playing: boolean }) {
  const caption = onAir ? (onAir.length > 30 ? `${onAir.slice(0, 29)}…` : onAir) : null;
  return (
    <div className="hero-set" data-playing={playing || undefined} aria-hidden>
      <svg className="hero-splash" viewBox="0 0 600 460">
        <path
          d="M318 22c62-18 118 20 154 58 30 32 78 28 98 70 22 46-16 82-6 128 10 44 46 70 26 112-22 46-84 40-124 60-44 22-62 66-116 60-50-6-62-52-104-70-46-20-104-6-130-50-26-44 10-88 4-134-6-46-50-82-26-124 26-44 86-34 128-56 34-18 54-44 96-54z"
          fill="var(--hub-orange)"
        />
        <circle cx="560" cy="60" r="16" fill="var(--hub-orange)" />
        <circle cx="40" cy="400" r="22" fill="var(--hub-orange)" />
        <circle cx="76" cy="436" r="9" fill="var(--hub-orange)" />
        <circle cx="586" cy="300" r="8" fill="var(--hub-orange)" />
      </svg>

      <svg className="hero-tv" viewBox="0 0 520 430">
        <defs>
          <radialGradient id="hub-screen" cx="45%" cy="40%" r="75%">
            <stop offset="0" stopColor="#4a3bb0" />
            <stop offset=".6" stopColor="#24166a" />
            <stop offset="1" stopColor="#130a3a" />
          </radialGradient>
          <pattern id="hub-scan" width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="2" fill="#fff" opacity=".07" />
          </pattern>
          <clipPath id="hub-screen-clip">
            <rect x="62" y="138" width="272" height="206" rx="26" />
          </clipPath>
        </defs>

        {/* antennas */}
        <path d="M250 96 186 18M270 96 344 26" stroke="var(--hub-plum)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="186" cy="18" r="9" fill="var(--hub-orange)" stroke="var(--hub-plum)" strokeWidth="4" />
        <circle cx="344" cy="26" r="9" fill="var(--hub-orange)" stroke="var(--hub-plum)" strokeWidth="4" />
        <path d="M216 100a44 18 0 0 1 88 0z" fill="var(--hub-plum)" />

        {/* cabinet */}
        <rect x="22" y="96" width="452" height="296" rx="40" fill="var(--hub-orange)" stroke="var(--hub-plum)" strokeWidth="7" />
        <path d="M60 112h360" stroke="#ffb27a" strokeWidth="6" strokeLinecap="round" opacity=".8" />
        <rect x="46" y="122" width="304" height="238" rx="34" fill="var(--hub-plum)" />

        {/* screen */}
        <g className="hero-screen">
          <rect x="62" y="138" width="272" height="206" rx="26" fill="url(#hub-screen)" />
          <g clipPath="url(#hub-screen-clip)">
            <text x="198" y="246" textAnchor="middle" className="hero-ident">
              XPLOR<tspan fill="var(--hub-yellow)">9</tspan>
            </text>
            {caption && (
              <text x="198" y="300" textAnchor="middle" className="hero-caption">
                {caption}
              </text>
            )}
            <rect x="62" y="138" width="272" height="206" fill="url(#hub-scan)" />
            <ellipse cx="150" cy="176" rx="90" ry="30" fill="#fff" opacity=".07" />
          </g>
        </g>

        {/* controls */}
        <rect x="366" y="126" width="88" height="234" rx="16" fill="#e85a0c" stroke="var(--hub-plum)" strokeWidth="4" />
        <g className="hero-knob">
          <circle cx="410" cy="170" r="24" fill="var(--hub-plum)" />
          <path d="M410 170v-18" stroke="var(--hub-yellow)" strokeWidth="5" strokeLinecap="round" />
        </g>
        <circle cx="410" cy="234" r="24" fill="var(--hub-plum)" />
        <path d="M410 234l12-12" stroke="var(--hub-yellow)" strokeWidth="5" strokeLinecap="round" />
        <path d="M384 282h52M384 296h52M384 310h52M384 324h52M384 338h52" stroke="var(--hub-plum)" strokeWidth="4" strokeLinecap="round" opacity=".6" />
        <circle className="hero-led" cx="436" cy="146" r="5" />

        {/* feet */}
        <rect x="86" y="390" width="52" height="22" rx="8" fill="var(--hub-plum)" />
        <rect x="358" y="390" width="52" height="22" rx="8" fill="var(--hub-plum)" />
      </svg>

      <svg className="hero-tape" viewBox="0 0 220 140">
        <rect x="5" y="5" width="210" height="130" rx="12" fill="var(--hub-paper)" stroke="var(--hub-plum)" strokeWidth="6" />
        <rect x="20" y="18" width="180" height="70" rx="6" fill="var(--hub-yellow)" />
        <path d="M20 34h180" stroke="var(--hub-orange)" strokeWidth="8" />
        <text x="110" y="31" textAnchor="middle" className="hero-tape-label">
          Side A
        </text>
        <rect x="46" y="44" width="128" height="36" rx="18" fill="var(--hub-plum)" />
        <g className="hero-reel" style={{ transformOrigin: "72px 62px" }}>
          <circle cx="72" cy="62" r="13" fill="var(--hub-paper)" />
          <path d="M72 51v22M61 62h22" stroke="var(--hub-plum)" strokeWidth="3.5" />
        </g>
        <g className="hero-reel" style={{ transformOrigin: "148px 62px" }}>
          <circle cx="148" cy="62" r="13" fill="var(--hub-paper)" />
          <path d="M148 51v22M137 62h22" stroke="var(--hub-plum)" strokeWidth="3.5" />
        </g>
        <path d="M54 135l12-30h88l12 30" fill="none" stroke="var(--hub-plum)" strokeWidth="6" strokeLinejoin="round" />
        <circle cx="86" cy="120" r="5" fill="var(--hub-plum)" />
        <circle cx="134" cy="120" r="5" fill="var(--hub-plum)" />
      </svg>
    </div>
  );
}
