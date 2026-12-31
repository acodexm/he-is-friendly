import { Pencil, Play, UsersRound, LogIn, Volume2, VolumeX, CircleHelp, Settings } from 'lucide-react'
import { Logo, Paw } from './Logo'

export type HomeAction = 'solo' | 'host' | 'join' | 'help' | 'settings' | 'sound'
export function Home({
  name,
  rename,
  muted,
  act,
}: {
  name: string
  rename: (v: string) => void
  muted: boolean
  act: (v: HomeAction) => void
}) {
  return (
    <main className="home">
      <header className="home-top">
        <label className="name-tag enamel">
          <span>
            <Paw />
          </span>
          <input
            aria-label="Twój nick"
            value={name}
            onChange={(e) => rename(e.target.value)}
            onFocus={(e) => e.target.select()}
            maxLength={20}
            autoComplete="nickname"
            spellCheck="false"
            placeholder="Twój nick"
          />
          <Pencil size={18} strokeWidth={3} />
        </label>
        <div className="corner-actions">
          <button className="round enamel" aria-label="Jak grać?" onClick={() => act('help')}>
            <CircleHelp />
          </button>
          <button
            className="round enamel"
            aria-label={muted ? 'Włącz dźwięk' : 'Wycisz'}
            onClick={() => act('sound')}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button className="round enamel" aria-label="Ustawienia" onClick={() => act('settings')}>
            <Settings />
          </button>
        </div>
      </header>
      <div className="home-focus">
        <div className="title-lockup">
          <Logo />
          <p>Spokojnie, on się chce tylko bawić.</p>
        </div>
        <nav className="main-actions">
          <button className="enamel gold go" onClick={() => act('solo')}>
            <Play fill="currentColor" />
            Graj z botami
          </button>
          <button className="enamel blue" onClick={() => act('host')}>
            <UsersRound />
            Utwórz pokój
          </button>
          <button className="enamel" onClick={() => act('join')}>
            <LogIn />
            Dołącz
          </button>
        </nav>
      </div>
    </main>
  )
}
