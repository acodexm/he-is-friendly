export function Paw({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className} fill="currentColor">
      <ellipse cx="11" cy="27" rx="7.5" ry="10.6" transform="rotate(-27 11 27)" />
      <ellipse cx="24" cy="14" rx="7.4" ry="10.7" transform="rotate(-10 24 14)" />
      <ellipse cx="41" cy="14" rx="7.4" ry="10.7" transform="rotate(10 41 14)" />
      <ellipse cx="54" cy="27" rx="7.5" ry="10.6" transform="rotate(27 54 27)" />
      <path d="M32 27C23 27 19 36 13 43C6 52 13 63 23 60L32 57L41 60C52 63 58 52 51 43C45 36 41 27 32 27" />
    </svg>
  )
}
export function Logo() {
  return (
    <h1 className="game-logo" aria-label="On nic nie zrobi!">
      <svg viewBox="0 0 570 272" aria-hidden>
        <defs>
          <linearGradient id="warm" x1="0" x2="0" y1="0" y2="1">
            <stop offset=".2" stopColor="#fff679" />
            <stop offset=".8" stopColor="#ffba19" />
          </linearGradient>
          <linearGradient id="cool" x1="0" x2="0" y1="0" y2="1">
            <stop offset=".4" stopColor="#fffef0" />
            <stop offset="1" stopColor="#d4f7ff" />
          </linearGradient>
          <g id="name-a">
            <text
              x="281"
              y="115"
              fontSize="134"
              textLength="359"
              lengthAdjust="spacingAndGlyphs"
              textAnchor="middle"
            >
              ON NIC
            </text>
          </g>
          <g id="name-b">
            <text
              x="284"
              y="231"
              fontSize="120"
              textLength="515"
              lengthAdjust="spacingAndGlyphs"
              textAnchor="middle"
            >
              NIE ZROBI!
            </text>
          </g>
        </defs>
        <g
          strokeLinejoin="round"
          strokeLinecap="round"
          fontFamily="'Lilita One',sans-serif"
          fontWeight="400"
          letterSpacing="-1"
        >
          <g stroke="#142d47" strokeWidth="26" fill="#142d47">
            <use href="#name-a" y="12" />
            <use href="#name-b" y="13" />
            <use href="#name-a" />
            <use href="#name-b" />
          </g>
          <use href="#name-a" fill="#6db9d7" y="7" strokeWidth="1.5" stroke="#6db9d7" />
          <use href="#name-a" fill="url(#cool)" />
          <use href="#name-b" fill="#e97312" y="8" strokeWidth="1.5" stroke="#e97312" />
          <use href="#name-b" fill="url(#warm)" />
          <g fill="#ffd532" stroke="#142d47" strokeWidth="8">
            <path d="M69 100l-39-11 5-18 37 19zM83 72 52 37l18-12 22 42z" />
            <path d="M490 93l35-17 6 16-38 10zM480 65l26-38 15 11-34 34z" />
          </g>
        </g>
      </svg>
    </h1>
  )
}
