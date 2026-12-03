/**
 * Little illustrations for home-page cards, drawn for XPLOR9: a tape in its catalogue colours, a TV
 * set, a radio, a book, or one of the two games. Decorative: every card names its item in text.
 */
export type CardKind = "tape" | "channel" | "game" | "station" | "book" | "video";

export function CardArt({ kind, id, colours }: { kind: CardKind; id?: string; colours?: { shell: string; label: string } }) {
  if (kind === "tape") {
    const c = colours ?? { shell: "#2b1240", label: "#ffd23f" };
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="7" fill={c.shell} />
        <rect x="10" y="9" width="100" height="38" rx="4" fill={c.label} />
        <rect x="28" y="20" width="64" height="18" rx="9" fill="#1d0c2c" opacity=".85" />
        <circle cx="42" cy="29" r="6" fill={c.label} />
        <circle cx="78" cy="29" r="6" fill={c.label} />
        <path d="M30 74l6-14h48l6 14" fill="#000" opacity=".25" />
      </svg>
    );
  }
  if (kind === "channel") {
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="12" fill="var(--hub-plum)" />
        <rect x="10" y="9" width="80" height="58" rx="10" fill="var(--hub-screen)" />
        <path d="M14 22h72M14 30h72M14 38h72M14 46h72M14 54h72" stroke="#fff" strokeOpacity=".12" strokeWidth="2" />
        <path d="M34 38l10-14 10 14 8-8 10 8" fill="none" stroke="var(--hub-yellow)" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="104" cy="24" r="6" fill="var(--hub-orange)" />
        <circle cx="104" cy="44" r="6" fill="var(--hub-orange)" />
      </svg>
    );
  }
  if (kind === "station") {
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="12" fill="var(--hub-orange)" />
        <rect x="12" y="14" width="56" height="20" rx="3" fill="var(--hub-paper)" />
        <path d="M18 24h44" stroke="var(--hub-plum)" strokeWidth="1.5" strokeDasharray="2 4" />
        <rect x="34" y="16" width="3" height="16" fill="var(--hub-orange-deep)" />
        <circle cx="92" cy="38" r="16" fill="var(--hub-plum)" />
        <circle cx="92" cy="38" r="6" fill="var(--hub-yellow)" />
        <path d="M12 46h56M12 54h56M12 62h40" stroke="var(--hub-plum)" strokeWidth="3" strokeLinecap="round" opacity=".5" />
      </svg>
    );
  }
  if (kind === "video") {
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="12" fill="var(--hub-screen)" />
        <path d="M50 24v28l24-14z" fill="var(--hub-yellow)" />
        <rect x="12" y="62" width="96" height="5" rx="2.5" fill="#fff" opacity=".2" />
        <rect x="12" y="62" width="44" height="5" rx="2.5" fill="var(--hub-orange)" />
      </svg>
    );
  }
  if (kind === "book") {
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="10" fill="#2f8f6a" />
        <path d="M60 18c-8-6-20-7-32-7v46c12 0 24 1 32 7 8-6 20-7 32-7V11c-12 0-24 1-32 7z" fill="var(--hub-paper)" />
        <path d="M60 18v46" stroke="var(--hub-plum)" strokeWidth="2" />
        <path d="M34 24h18M34 32h18M34 40h14M68 24h18M68 32h18M68 40h14" stroke="var(--hub-plum)" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      </svg>
    );
  }
  return id === "saanp" ? (
    <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
      <rect x="2" y="2" width="116" height="72" rx="10" fill="#1f6b3a" />
      <path d="M18 54h28V30h30v14h22" fill="none" stroke="var(--hub-yellow)" strokeWidth="8" strokeLinejoin="round" />
      <rect x="94" y="40" width="10" height="8" fill="var(--hub-plum)" />
      <circle cx="30" cy="22" r="6" fill="var(--hub-orange)" />
    </svg>
  ) : (
    <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
      <rect x="2" y="2" width="116" height="72" rx="10" fill="#c9cfe0" />
      {[0, 1, 2, 3, 4, 5].map((c) =>
        [0, 1, 2, 3].map((r) => <rect key={`${c}-${r}`} x={12 + c * 16} y={8 + r * 16} width="14" height="14" rx="2" fill={(c + r) % 3 ? "#eef1f8" : "#aab2c8"} />),
      )}
      <text x="35" y="35" fontSize="12" fontWeight="800" fill="#1f4fd1" textAnchor="middle">
        1
      </text>
      <text x="67" y="51" fontSize="12" fontWeight="800" fill="#1f7a3a" textAnchor="middle">
        2
      </text>
      <circle cx="83" cy="29" r="5" fill="var(--hub-plum)" />
    </svg>
  );
}
