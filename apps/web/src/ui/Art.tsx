import type { Breed, Defence, Recruit } from '@friendly/protocol'
import { Paw } from './Logo'

export function DogFace({ kind, sz = 60 }: { kind: Breed | Recruit; sz?: number }) {
  const [fur, ear, muzzle] = {
    lab: ['#ffbd50', '#bc6525', '#ffebbb'],
    chi: ['#e18a4a', '#a45629', '#fff0d4'],
    husky: ['#687d9a', '#3e4c67', '#fafbf3'],
    york: ['#8c7977', '#4c4050', '#ffc05d'],
    puppy: ['#f4c278', '#a66136', '#fff6da'],
    bulldog: ['#f5e5bb', '#9b5b39', '#fffdf2'],
  }[kind]
  const pointy = kind === 'chi' || kind === 'husky' || kind === 'york'
  return (
    <svg viewBox="0 0 100 100" width={sz} height={sz} className="dog-face" aria-hidden>
      <g stroke="#1b3146" strokeWidth="3.7" strokeLinejoin="round">
        <path d="M29 79Q25 98 50 97Q73 97 71 79Z" fill="#ff6553" />
        {[-1, 1].map((s) => (
          <g key={s} transform={s === 1 ? '' : 'translate(100,0) scale(-1,1)'}>
            {pointy ? (
              <>
                <path d="M51 34Q70 9 88 4Q101 22 80 54" fill={ear} />
                <path
                  d="M66 31L85 14Q89 20 80 40Z"
                  fill={kind === 'husky' ? muzzle : '#fe99a0'}
                  stroke="none"
                />
              </>
            ) : (
              <path d="M64 26C91 13 102 49 90 70Q83 81 72 62Z" fill={ear} />
            )}
          </g>
        ))}
        <path
          d="M51 17C29 16 19 29 16 48S14 82 43 88Q50 90 59 88C86 84 90 68 84 48S70 17 51 17Z"
          fill={fur}
        />
        {kind === 'husky' && (
          <path
            d="M50 54Q31 24 22 50C6 79 45 87 50 87S94 79 78 50Q69 24 50 54"
            fill={muzzle}
            stroke="none"
          />
        )}
        {kind === 'bulldog' && <ellipse cx="30" cy="48" rx="13" ry="17" fill={ear} stroke="none" />}
        <g fill="#301f28" stroke="none">
          <ellipse cx="50" cy="71" rx="15" ry="12" />
          <rect x="43" y="71" width="14" height="14" rx="6" fill="#fb6882" />
          {[-1, 1].map((s) => (
            <g key={s} transform={'translate(' + (50 + s * 16) + ',48)'}>
              <ellipse cx="0" cy="0" rx={kind === 'chi' ? 7.6 : 6.1} ry={kind === 'chi' ? 8.5 : 7} />
              <circle cx="-1.7" cy="-2" r="2.28" fill="white" />
              <ellipse cx={s * 8} cy="10" rx="5" ry="2.8" fill="#f6976d" />
              <ellipse cx={-s * 7} cy="16" rx="12.3" ry="9.3" fill={muzzle} />
            </g>
          ))}
          <path d="M40 56C40 51 60 51 60 56Q59 63 50 65Q41 63 40 56" />
          <ellipse cx="47" cy="56" rx="3.5" ry="1.5" fill="#ffffff85" />
        </g>
      </g>
    </svg>
  )
}
export function Snack({ size = 24 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" width={size} height={size}>
      <g transform="rotate(-32 18 18)">
        <path
          d="M10 12C9 4 0 7 3 14Q4 17 5 18C-2 23 5 33 11 24H25C32 32 39 22 31 18C38 11 30 5 25 12Z"
          stroke="#573018"
          strokeWidth="2.45"
          strokeLinejoin="round"
          fill="#ffb434"
        />
        <path d="M8 14L27 14" stroke="#fff299" strokeWidth="2.06" strokeLinecap="round" />
        <circle cx="13" cy="19" r="1.45" fill="#c46b24" />
        <circle cx="19" cy="18" r="1.2" fill="#c46b24" />
      </g>
    </svg>
  )
}
export function Team({ side }: { side: number }) {
  return (
    <span aria-hidden className={'team team-' + side}>
      {side === 0 ? <Paw /> : side === 1 ? <Snack size={19} /> : side + 1}
    </span>
  )
}
export function DefenseIcon({ kind, size = 44 }: { kind: Defence; size?: number }) {
  if (kind === 'granny')
    return (
      <svg aria-hidden viewBox="0 0 60 60" width={size} height={size}>
        <g stroke="#1c3249" strokeWidth="2.8" strokeLinejoin="round">
          <circle cx="30" cy="10" r="8" fill="#e1dded" />
          <circle cx="30" cy="30" r="21" fill="#dbd6e5" />
          <path d="M12 30Q28 22 29 14Q31 24 48 30V39C44 58 16 58 12 39Z" fill="#ffc899" />
          <circle cx="21" cy="34" r="7" fill="#fffdf3" />
          <circle cx="39" cy="34" r="7" fill="#fffdf3" />
          <path d="M27 33H32M25 44Q30 49 35 44" fill="none" />
          <circle cx="21" cy="34" r="1.4" />
          <circle cx="39" cy="34" r="1.4" />
        </g>
      </svg>
    )
  return (
    <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden>
      <g stroke="#1a314a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'water' ? (
          <>
            <path d="M9 49Q8 38 20 34V28H40V34Q52 36 51 49Z" fill="#30bdda" />
            <rect x="15" y="23" width="30" height="9" rx="4" fill="#347cae" />
            <path d="M24 23V17H36V23Z" fill="#ffd960" />
            <path
              d="M30 12V6M20 17Q12 6 6 12M40 17Q48 6 54 12M13 21L6 19M47 21L54 19"
              fill="none"
              stroke="#0a84c9"
              strokeWidth="4"
            />
            <path d="M26 40H34" stroke="white" />
          </>
        ) : kind === 'ball' ? (
          <>
            <path d="M6 38L30 17L45 35L19 49Z" fill="#ee792e" />
            <path d="M25 21L33 13L50 31L41 40Z" fill="#ffd448" />
            <circle cx="47" cy="13" r="10" fill="#b9dd45" />
            <path d="M42 8Q53 14 49 19" fill="none" stroke="white" />
            <circle cx="20" cy="45" r="10" fill="#466889" />
            <circle cx="20" cy="45" r="4" fill="#839daf" />
          </>
        ) : kind === 'cat' ? (
          <>
            <path d="M10 25L9 6L23 14H37L51 6L50 25C62 60 0 60 10 25Z" fill="#657595" />
            <circle cx="21" cy="30" r="5" fill="#ffef82" />
            <circle cx="39" cy="30" r="5" fill="#ffef82" />
            <path d="M28 37H32L30 39Z" fill="#ff9182" />
            <path d="M8 37L1 34M52 37L59 34M8 41L2 44M52 41L58 44" />
          </>
        ) : (
          <>
            <path
              fill="#98532f"
              d="M9 37Q3 28 17 24Q16 16 23 14Q34 11 27 4Q42 7 42 21Q54 22 51 34C65 46 49 53 30 53C6 53-4 44 9 37Z"
            />
            <path d="M11 37Q30 40 43 35M17 25Q29 28 36 24" fill="none" stroke="#683a2d" />
          </>
        )}
      </g>
    </svg>
  )
}
