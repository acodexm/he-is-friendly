import { useEffect, useState, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Check,
  Copy,
  X,
  QrCode,
  Crown,
  LockKeyhole,
  Volume2,
  Share2,
  ChevronLeft,
  Eye,
  Trophy,
  House,
  RotateCcw,
} from 'lucide-react'
import {
  BREEDS,
  MAX_PLAYERS,
  SKILLS,
  roomCode,
  nick,
  type Frame,
  type Command,
  type Match,
  type Breed,
} from '@friendly/protocol'
import { B, NAMES, TRAIT_INFO, ABILITIES } from '@friendly/sim'
import { DogFace, Team, Snack } from './Art'
import { colours } from '../scene/dog'
import { sound } from '../audio'

export const clock = (sec: number) =>
  Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0')
export function Panel({
  title,
  children,
  close,
  wide = false,
  extra = '',
}: {
  title: string
  children: ReactNode
  close?: () => void
  wide?: boolean
  extra?: string
}) {
  return (
    <div className="veil" role="presentation">
      <section
        className={'panel ' + (wide ? 'wide ' : '') + extra}
        role="dialog"
        aria-modal
        aria-label={title}
      >
        <header className="panel-title">
          <h2>{title}</h2>
          {close && (
            <button className="dismiss" onClick={close} aria-label="Zamknij">
              <X />
            </button>
          )}
        </header>
        <div className="panel-body">{children}</div>
      </section>
    </div>
  )
}
export function How({ close }: { close: () => void }) {
  return (
    <Panel close={close} title="Jak grać?">
      <div className="guide">
        <h3>Obroń grilla!</h3>
        <p>
          Wygrywasz, gdy twój właściciel najdłużej zachowa cierpliwość. Każdy obcy pies przy leżaku
          odbiera jej część.
        </p>
        <h3>1. Przygotuj ogród</h3>
        <p>
          Przez pierwsze 30 sekund bramy są zamknięte. Wybierz Budowę, wskaż pole i postaw zraszacz obok
          trasy. Dotknij budowli, by ją ulepszyć lub sprzedać.
        </p>
        <h3>2. Zajmij park</h3>
        <p>
          Dotknij ziemi, aby iść, albo drzewa, latarni, hydrantu lub pomnika, by je oznaczyć. Zyskasz
          smaczki co 10 sekund. Pęcherz napełnisz przy misce i fontannie.
        </p>
        <h3>3. Wyślij psy</h3>
        <p>
          Otwórz Atak. W większej grze wybierz sąsiada. Każdy zakup wysyła psa i podnosi kolejne wypłaty.
          Broń też własnej bramy przed falami bezpańskich psów.
        </p>
        <h3>4. Pilnuj swojego psa</h3>
        <p>
          Sam atakuje blisko siebie. Wskaż przeciwnika, by go ścigać. Zdolność możesz przeciągnąć na cel
          lub wybrać i dotknąć celu. Specjalną odblokujesz na poziomie 6.
        </p>
        <p>
          Walka trwa do 12:00. Od 10:00 żarty kosztują podwójnie. Jeśli czas się skończy, liczy się
          pozostała cierpliwość.
        </p>
        <h3>Kamera i skróty</h3>
        <p>
          Przesuń palcem lub myszą, zbliż dwoma palcami albo rolką. Portret lub spacja centrują widok. Q,
          W, R uruchamiają zdolności, B budowę, A atak, a Esc anuluje.
        </p>
      </div>
      <button className="enamel gold full" onClick={close}>
        Rozumiem
      </button>
    </Panel>
  )
}
export function Preferences({
  muted,
  reduced,
  toggleSound,
  toggleMotion,
}: {
  muted: boolean
  reduced: boolean
  toggleSound: () => void
  toggleMotion: () => void
}) {
  return (
    <div className="prefs">
      <button role="switch" aria-checked={!muted} onClick={toggleSound}>
        <Volume2 />
        Dźwięk <b>{muted ? 'Wył.' : 'Wł.'}</b>
      </button>
      <button role="switch" aria-checked={reduced} onClick={toggleMotion}>
        <Eye />
        Ogranicz ruch <b>{reduced ? 'Wł.' : 'Wył.'}</b>
      </button>
    </div>
  )
}
export function RoomForm({
  host,
  initial,
  confirm,
  close,
}: {
  host: boolean
  initial: string
  confirm: (value: string, capacity: number) => void
  close: () => void
}) {
  const [capacity, cap] = useState(MAX_PLAYERS)
  const [code, setCode] = useState(initial)
  const valid = roomCode.safeParse(code).success
  return (
    <Panel title={host ? 'Utwórz pokój' : 'Dołącz do gry'} close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (host || valid) confirm(code, capacity)
        }}
      >
        {host ? (
          <>
            <label>
              Limit graczy
              <select
                aria-label="Limit graczy"
                value={capacity}
                onChange={(e) => cap(Number(e.target.value))}
              >
                {Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => (
                  <option key={i} value={i + 2}>
                    {i + 2}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {capacity === 2
                ? 'Pojedynek zacznie się, gdy oboje zatwierdzicie wybór.'
                : 'Wystarczą 2 osoby. Kiedy wszyscy będą gotowi, możesz rozpocząć mecz. Pozostali dołączą do pokoju tylko przed startem.'}
            </p>
          </>
        ) : (
          <>
            <label>
              Kod pokoju
              <input
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                placeholder="ABC234"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
            </label>
            <p>
              {code.length === 6 && !valid
                ? 'Błędny kod. Użyj liter bez I i O oraz cyfr od 2 do 9.'
                : 'Wpisz 6 znaków z zaproszenia od gospodarza.'}
            </p>
          </>
        )}
        <button className="enamel gold full" disabled={!host && !valid} type="submit">
          {host ? 'Utwórz' : 'Dołącz'}
        </button>
      </form>
    </Panel>
  )
}
export const inviteUrl = (code: string) => location.origin + location.pathname + '?pokoj=' + code
export function Invite({ code, close }: { code: string; close: () => void }) {
  const url = inviteUrl(code)
  const [copied, mark] = useState(false)
  const [manual, showManual] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      mark(true)
    } catch {
      showManual(true)
    }
  }
  return (
    <Panel title="Zaproś znajomych" close={close} extra="invite">
      <QRCodeSVG value={url} size={180} level="M" marginSize={2} />
      <div className="key">{code}</div>
      <p>Nowi gracze dołączają przed startem. Zachowaj link, żeby wrócić do pokoju po przerwie.</p>
      {manual && (
        <input
          className="invite-url"
          readOnly
          aria-label="Link do pokoju"
          value={url}
          onFocus={(e) => e.target.select()}
        />
      )}
      <button className="enamel blue full" onClick={copy}>
        {copied ? <Check /> : <Copy />}
        {copied ? 'Skopiowano' : 'Kopiuj link'}
      </button>
      {navigator.share && (
        <button
          className="enamel full"
          onClick={() => void navigator.share({ title: 'On nic nie zrobi!', url }).catch(() => {})}
        >
          <Share2 />
          Udostępnij
        </button>
      )}
    </Panel>
  )
}
export function SkillInfo({ breed }: { breed: Breed }) {
  const config = B.heroes[breed]
  return (
    <div className="skill-info">
      <div className="stats">
        <b>{config.hp} HP</b>
        <b>Atak {config.attack}</b>
        <b>Ruch {String(config.speed).replace('.', ',')}</b>
      </div>
      {SKILLS.map((s) => (
        <div key={s}>
          <b>
            {s.toUpperCase()} · {ABILITIES[breed][s].name}
          </b>{' '}
          {ABILITIES[breed][s].hint}{' '}
          <small>
            {B.skills[s].energy} energii · {B.skills[s].cooldown} s
          </small>
        </div>
      ))}
      <p>
        {breed === 'lab'
          ? 'Po pokonaniu psa odzyskujesz 10 HP.'
          : breed === 'chi'
            ? 'Zadajesz o 20% więcej obrażeń większym przeciwnikom.'
            : 'Ogłuszenia i spowolnienia trwają o połowę krócej.'}
      </p>
    </div>
  )
}
export function SelectDog({
  frame,
  code,
  send,
  exit,
}: {
  frame: Frame
  code: string
  send: (c: Command) => void
  exit: () => void
}) {
  const { match: m, side } = frame
  const p = m.players[side]
  const [name, rename] = useState(p.name)
  const [breed, pick] = useState<Breed>('lab')
  const [trait, choose] = useState(m.traits[0])
  const [modal, open] = useState<'invite' | 'stats' | 'people' | null>(null)
  useEffect(() => {
    if (!modal) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        open(null)
      }
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [modal])
  const count = m.players.length
  const allReady = count >= 2 && m.players.every((x, i) => x.ready && frame.connected[i])
  const host = side === m.host
  const current = p.ready ? p.hero.breed : breed
  return (
    <>
      <div className="veil select-veil">
        <section className="panel selection" aria-label="Wybór psa">
          <header className="panel-title">
            <button className="dismiss" onClick={exit} aria-label="Wróć do menu">
              <ChevronLeft />
            </button>
            <h2>Wybierz psa</h2>
            {code ? (
              <button className="players" onClick={() => open('people')} aria-label="Gracze">
                {host && <Host />}
                {count}/{m.capacity}
              </button>
            ) : (
              <span className="bot-ready">
                <Check size={18} /> Bot
              </span>
            )}
          </header>
          <div className="panel-body">
            {code && (
              <div className="lobby">
                <button className="invite-trigger" onClick={() => open('invite')}>
                  <QrCode size={23} />
                  <b data-testid="room-code">{code}</b>
                  <span>Zaproś</span>
                </button>
                <button className="people" onClick={() => open('people')}>
                  <Users count={m.players.filter((x) => x.ready).length} total={count} />
                </button>
              </div>
            )}
            <div className="pick-lists">
              <div className="breed-side">
                <div className="breeds">
                  {BREEDS.map((k) => (
                    <button
                      type="button"
                      className={'choice breed ' + (current === k ? 'chosen' : '')}
                      aria-pressed={current === k}
                      key={k}
                      disabled={p.ready && current !== k}
                      onClick={() => {
                        if (!p.ready) {
                          pick(k)
                          sound(k === 'husky' ? 'howl' : k === 'chi' ? 'yip' : 'woof')
                        }
                      }}
                    >
                      <DogFace kind={k} sz={91} />
                      <b>{NAMES[k]}</b>
                      <small>{B.heroes[k].hp} HP</small>
                    </button>
                  ))}
                </div>
                <button className="skill-link" onClick={() => open('stats')}>
                  Poznaj zdolności psa
                </button>
              </div>
              <div className="trait-side">
                <h3>Wybierz cechę</h3>
                <div className="traits">
                  {m.traits.map((k) => {
                    const selected = (p.ready ? p.hero.trait : trait) === k
                    return (
                      <button
                        className={'choice trait ' + (selected ? 'chosen' : '')}
                        key={k}
                        aria-pressed={selected}
                        disabled={p.ready && !selected}
                        onClick={() => {
                          if (!p.ready) choose(k)
                        }}
                      >
                        <span className="choice-dot">{selected && <Check size={16} />}</span>
                        <span>
                          <b>{TRAIT_INFO[k][0]}</b>
                          <small>{TRAIT_INFO[k][1]}</small>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
          <footer className="select-footer">
            {!p.ready ? (
              <button className="enamel gold full" onClick={() => send({ type: 'ready', breed, trait })}>
                <Check />
                Gotowe
              </button>
            ) : host && allReady ? (
              <button className="enamel gold full" onClick={() => send({ type: 'start' })}>
                Rozpocznij · {count} os.
              </button>
            ) : (
              <div className="waiting">
                <LockKeyhole size={21} />
                {count < 2
                  ? 'Czekamy na rywala…'
                  : allReady
                    ? 'Czekamy na start gospodarza…'
                    : 'Czekamy na gotowość graczy…'}
              </div>
            )}
          </footer>
        </section>
      </div>
      {modal === 'invite' && <Invite code={code} close={() => open(null)} />}
      {modal === 'stats' && (
        <Panel title={NAMES[current]} close={() => open(null)}>
          <SkillInfo breed={current} />
        </Panel>
      )}
      {modal === 'people' && (
        <Panel title={'Gracze · ' + count + '/' + m.capacity} close={() => open(null)}>
          <form
            className="name-in-room"
            onSubmit={(e) => {
              e.preventDefault()
              const proposed = nick.safeParse(name)
              if (proposed.success) send({ type: 'rename', name: proposed.data })
            }}
          >
            <label>
              Twój nick
              <input
                name="nick"
                maxLength={20}
                autoComplete="nickname"
                value={name}
                onChange={(e) => rename(e.currentTarget.value)}
              />
            </label>
            <button
              type="submit"
              className="enamel gold"
              disabled={!nick.safeParse(name).success || name.trim() === p.name}
            >
              Zapisz
            </button>
          </form>
          <p className="host-tip">
            <Host />
            Gospodarz pokoju
          </p>
          {m.players.map((j, i) => (
            <div key={i} className="person" style={{ borderLeftColor: colours[i] }}>
              <Team side={i} />
              <b>
                {i === m.host && <Host />}
                {j.name}
                {i === side ? ' (ty)' : ''}
              </b>
              <span>{!frame.connected[i] ? 'Łączy…' : j.ready ? 'Gotowy' : 'Wybiera'}</span>
            </div>
          ))}
        </Panel>
      )}
    </>
  )
}
export function Host() {
  return (
    <Crown size={18} strokeWidth={2.5} fill="#ffb91e" className="host-badge" aria-label="Gospodarz" />
  )
}
function Users({ count, total }: { count: number; total: number }) {
  return (
    <>
      <Check size={16} />
      {count}/{total} got.
    </>
  )
}
export function Result({
  match: m,
  side,
  send,
  exit,
}: {
  match: Match
  side: number
  send: (cmd: Command) => void
  exit: () => void
}) {
  const winner = m.result!.winner
  const me = m.players[side],
    staying = m.players.filter((x) => !x.left)
  const reason = { patience: 'Koniec cierpliwości', time: 'Koniec czasu', forfeit: 'Walkower' }[
    m.result!.reason
  ]
  return (
    <Panel
      title={winner === null ? 'Remis!' : winner === side ? 'Wygrywasz!' : 'Przegrana'}
      wide
      extra="results"
    >
      <div className="verdict">
        <Trophy size={35} color="#d58a04" />
        <span>
          {reason} · {clock(Math.max(0, m.tick / B.hz))}
        </span>
      </div>
      {winner !== null && <h3>{m.players[winner].name} wygrywa mecz</h3>}
      <div className="result-table">
        <div className="stat-row caption">
          <span>Gracz</span>
          <span>Serce</span>
          <span>Żarty</span>
          <span>
            <Snack size={23} />
          </span>
          <span>Poz.</span>
        </div>
        {[...m.players]
          .sort(
            (a, b) =>
              Number(b.hero.id === winner) - Number(a.hero.id === winner) ||
              (b.outAt ?? Number.MAX_SAFE_INTEGER) - (a.outAt ?? Number.MAX_SAFE_INTEGER) ||
              b.patience - a.patience,
          )
          .map((p) => (
            <div className={'stat-row ' + (p === me ? 'own' : '')} key={p.hero.id}>
              <b>
                <Team side={p.hero.id} />
                <span>{p.name}</span>
              </b>
              <span>{p.patience}</span>
              <span>{p.raids}</span>
              <span>{p.earned}</span>
              <span>{p.level}</span>
            </div>
          ))}
      </div>
      <p className="legend">
        Serce to cierpliwość, żarty to udane wtargnięcia. Kość oznacza zdobyte smaczki.
      </p>
      <div className="dialog-actions">
        <button className="enamel" onClick={exit}>
          <House size={20} />
          Wyjdź
        </button>
        <button
          className="enamel gold"
          disabled={me.rematch || staying.length < 2}
          onClick={() => send({ type: 'rematch' })}
        >
          <RotateCcw size={20} />
          {me.rematch ? 'Czekamy…' : 'Rewanż'}
        </button>
      </div>
      {staying.length < 2 && <p>Rywal opuścił pokój.</p>}
    </Panel>
  )
}
