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
import { B, NAMES, TRAIT_INFO, ABILITIES, allied, roomLimit, teamScore } from '@friendly/sim'
import { FormatButton, LineupOptions, teamNames, botLabel } from './Lineup'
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
  footer,
}: {
  title: string
  children: ReactNode
  close?: () => void
  wide?: boolean
  extra?: string
  footer?: ReactNode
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
        {footer && <footer className="panel-cta">{footer}</footer>}
      </section>
    </div>
  )
}
export function How({ close }: { close: () => void }) {
  return (
    <Panel close={close} title="Jak grać?">
      <div className="guide">
        <h3>Zajmij rewir i zrób psikusa</h3>
        <p>
          Wygrywasz, gdy twój właściciel najdłużej zachowa cierpliwość. Prowadzisz jednego psa. Żółty
          przycisk podpowie, co możesz teraz zrobić.
        </p>
        <h3>1. Wyjdź do parku</h3>
        <p>
          Przesuń joystick albo dotknij ziemi. Wskaż drzewo, hydrant lub pomnik, by pies podbiegł i
          oznaczył teren. Każdy znak kosztuje 20 kropli. Przycisk Woda prowadzi do miski lub fontanny.
        </p>
        <h3>2. Przejmij latarnię</h3>
        <p>
          Z własnym punktem w parku możesz oznaczyć latarnię przy furtce sąsiada. Wtedy wejdziesz do jego
          ogrodu. Odbij własną latarnię, żeby wyprosić intruza. W większej grupie wybierzesz rywala pod
          zegarem.
        </p>
        <h3>3. Zrób psikusa</h3>
        <p>
          Wybierz Psikus, żeby wykopać dół (−6), porwać kiełbaskę (−10) albo obszczekać sąsiada (−14).
          Pies podbiegnie we wskazane miejsce. Zaczekaj na koniec akcji. Po udanym psikusie furtka
          zamknie się na 28 s.
        </p>
        <h3>Gra drużynowa</h3>
        <p>
          Wybierz Tryb i drużyny przy wyborze psa. Wolne miejsca w drużynach zajmą boty. Kolor chusty i
          znak pokazują, kto gra z tobą. Wspólnie oznaczacie park, otwieracie furtki i odbijacie
          latarnie. Własne psy i obrona nie zrobią ci krzywdy, ale nadal omijaj kupy.
        </p>
        <p>
          Wygrywa ostatnia drużyna na spacerze. Po 12 minutach wygrywa zespół z największą sumą
          pozostałej cierpliwości. Dotknij zegara, by zobaczyć wyniki i wybrać rywala.
        </p>
        <h3>Obrona i rozwój</h3>
        <p>
          Kupę zostawisz pod łapami. Kto w nią wejdzie, porusza się o połowę wolniej przez 3 s. Uważaj,
          gdy zawrócisz! Możesz zostawić do trzech kup. Każda znika po minucie. Dotknij innego psa, by
          raz ugryźć. Wróć do budy, by odzyskać zdrowie.
        </p>
        <p>
          Co 10 s dostajesz smaczki. Postaw do trzech obron na własnym trawniku lub przy swoim znaku w
          parku. Utrata znaku wyłącza pobliską obronę. Dotknij jej, żeby ją ulepszyć lub sprzedać.
        </p>
        <p>
          Awans skraca czas akcji i daje premię. Od poziomu 6 użyjesz specjalnej zdolności. Od 10:00
          żarty działają podwójnie. O 12:00 liczy się pozostała cierpliwość.
        </p>
        <h3>Sterowanie</h3>
        <p>
          W Akcjach ustaw cztery własne przyciski. Zdolność możesz też przeciągnąć ze skrótu na cel.
          Przesuń mapę palcem, przybliż dwoma lub rolką. Dotknięcie portretu przywraca śledzenie psa.
        </p>
        <p>
          Na klawiaturze użyj WASD lub strzałek. F wybiera cel, X otwiera akcje, 1–4 to twoje skróty, Q,
          E i R to zdolności. B otwiera budowę, C zostawia kupę, V prowadzi do wody. Spacja centruje
          kamerę, Esc cofa.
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
                : 'W pokoju możesz wybrać drużyny i dodać boty. Limit obejmuje wszystkie psy. Znajomych zaproś przed startem.'}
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
            {s === 'w' ? 'E' : s.toUpperCase()} · {ABILITIES[breed][s].name}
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
  const [modal, open] = useState<'invite' | 'stats' | 'people' | 'format' | null>(null)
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
  const total = m.lineup.slots || count
  const limit = roomLimit(m)
  const allReady = total >= 2 && m.players.every((x, i) => x.ready && frame.connected[i])
  const host = side === m.host
  const current = p.ready ? p.hero.breed : breed
  return (
    <>
      <div className="veil select-veil" inert={!!modal}>
        <section className="panel selection" aria-label="Wybór psa">
          <header className="panel-title">
            <button className="dismiss" onClick={exit} aria-label="Wróć do menu">
              <ChevronLeft />
            </button>
            <h2>Wybierz psa</h2>
            {code ? (
              <button className="players" onClick={() => open('people')} aria-label="Gracze">
                {host && <Host />}
                {count}/{limit}
              </button>
            ) : (
              <span className="bot-ready">Solo</span>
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
            <FormatButton frame={frame} open={() => open('format')} />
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
                Rozpocznij · {total > count ? botLabel(total - count) : count + ' os.'}
              </button>
            ) : (
              <div className="waiting">
                <LockKeyhole size={21} />
                {total < 2
                  ? 'Czekamy na rywala…'
                  : allReady
                    ? 'Czekamy na start gospodarza…'
                    : 'Czekamy na gotowość graczy…'}
              </div>
            )}
          </footer>
        </section>
      </div>
      {modal === 'format' && (
        <Panel
          title="Tryb i drużyny"
          close={() => open(null)}
          extra="format-panel"
          footer={
            <button className="enamel gold full" onClick={() => open(null)}>
              Wróć do wyboru psa
            </button>
          }
        >
          <LineupOptions frame={frame} online={!!code} send={send} />
        </Panel>
      )}
      {modal === 'invite' && <Invite code={code} close={() => open(null)} />}
      {modal === 'stats' && (
        <Panel title={NAMES[current]} close={() => open(null)}>
          <SkillInfo breed={current} />
        </Panel>
      )}
      {modal === 'people' && (
        <Panel title={'Gracze · ' + count + '/' + limit} close={() => open(null)}>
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
            <div key={i} className="person" style={{ borderLeftColor: colours[j.team] }}>
              <Team side={j.team} />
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
  const teams = m.lineup.size > 1
  const champion = winner === null ? null : m.players[winner].team
  const me = m.players[side],
    staying = m.players.filter((x) => !x.left)
  const reason = { patience: 'Koniec cierpliwości', time: 'Koniec czasu', forfeit: 'Walkower' }[
    m.result!.reason
  ]
  return (
    <Panel
      title={
        winner === null
          ? 'Remis!'
          : allied(m, side, winner)
            ? teams
              ? 'Wygrywacie!'
              : 'Wygrywasz!'
            : 'Przegrana'
      }
      wide
      extra="results"
      footer={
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
      }
    >
      <div className="verdict">
        <Trophy size={35} color="#d58a04" />
        <span>
          {reason} · {clock(Math.max(0, m.tick / B.hz))}
        </span>
      </div>
      {winner !== null && (
        <h3>
          {teams
            ? teamNames[m.players[winner].team] + ' wygrywają mecz'
            : m.players[winner].name + ' wygrywa mecz'}
        </h3>
      )}
      {teams && (
        <div className="team-totals">
          {Array.from(new Set(m.players.map((p) => p.team)))
            .sort((a, b) => teamScore(m, b) - teamScore(m, a))
            .map((t) => (
              <span key={t} style={{ borderColor: colours[t] }}>
                <Team side={t} />
                {teamNames[t]} · {teamScore(m, t)} ♥
              </span>
            ))}
        </div>
      )}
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
              Number(b.team === champion) - Number(a.team === champion) ||
              (teams ? teamScore(m, b.team) - teamScore(m, a.team) || a.team - b.team : 0) ||
              (b.outAt ?? Number.MAX_SAFE_INTEGER) - (a.outAt ?? Number.MAX_SAFE_INTEGER) ||
              b.patience - a.patience,
          )
          .map((p) => (
            <div className={'stat-row ' + (p === me ? 'own' : '')} key={p.hero.id}>
              <b>
                <Team side={p.team} />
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
        Serce to cierpliwość, żarty to udane psikusy. Kość oznacza zdobyte smaczki.
      </p>
      {staying.length < 2 && <p>Rywal opuścił pokój.</p>}
    </Panel>
  )
}
