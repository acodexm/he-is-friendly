import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Check, Copy, House, Play, RotateCcw, WifiOff } from 'lucide-react'
import {
  nick,
  roomCode,
  ERRORS,
  type Frame,
  type Command,
  type Skill,
  type Reason,
} from '@friendly/protocol'
import { ABILITIES, B, allied } from '@friendly/sim'
import { Steering } from './steering'
import { perform, readShortcuts, selectedRival } from './actions'
import '@fontsource/lilita-one'
import '@fontsource-variable/nunito'
import './styles.css'
import './panels.css'
import './hud.css'
import './pad.css'
import { Home, type HomeAction } from './ui/Home'
import { How, Invite, Panel, Preferences, Result, RoomForm, SelectDog, clock } from './ui/Panels'
import { Hud } from './ui/Hud'
import { View } from './scene/view'
import { bindInput, type Controls, type Mode } from './input'
import {
  connect,
  localGame,
  problem,
  settings,
  recovery,
  type Session,
  type Remote,
  type Listener,
  type State,
} from './session'
import { setMuted, unlock, sound, click } from './audio'

const names = [
  'Bąbel',
  'Tofik',
  'Kluska',
  'Figa',
  'Azor',
  'Lusia',
  'Baton',
  'Kropka',
  'Bruno',
  'Fafik',
  'Drops',
  'Pestka',
  'Borys',
  'Mela',
]
const suggest = () => names[crypto.getRandomValues(new Uint8Array(1))[0] % names.length]
const initialCode = new URLSearchParams(location.search).get('pokoj')?.trim().toUpperCase() ?? ''
const initialName = nick.safeParse(settings.get('nick')).data ?? suggest()
const normal = { type: 'normal' } as const
function App() {
  const [name, rename] = useState(initialName)
  const [muted, mute] = useState(settings.get('muted') === '1')
  const [reduced, reduce] = useState(
    settings.get('motion', matchMedia('(prefers-reduced-motion: reduce)').matches ? '1' : '0') === '1',
  )
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null)
  const view = useRef<View | null>(null)
  const [open, dialog] = useState<HomeAction | 'invite' | null>(null)
  const [mode, setMode] = useState<Mode>(normal)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [code, setCode] = useState('')
  const [target, setTarget] = useState(-1)
  const [loading, setLoading] = useState(false)
  const [connection, link] = useState<State>('online')
  const [error, setError] = useState('')
  const [notice, toast] = useState('')
  const [lastRoom, setLastRoom] = useState(settings.get('lastRoom'))
  const [fatal, showFatal] = useState(false)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const previous = useRef<Remote | null>(null)
  const generation = useRef(0),
    lastEffect = useRef(0),
    lastScene = useRef('')
  const session = useRef<Session | null>(null)
  const controls = useRef<Controls>(null!)
  const [shortcuts, updateShortcuts] = useState(readShortcuts)
  const steering = useMemo(() => new Steering(() => controls.current), [])
  const playable =
    !!frame &&
    !frame.saved &&
    !frame.waiting &&
    frame.match.phase !== 'select' &&
    frame.match.phase !== 'result'
  const chosen = frame ? selectedRival(frame.match, frame.side, target) : 0
  const warn = (msg: string) => {
    clearTimeout(noticeTimer.current)
    toast(msg)
    noticeTimer.current = setTimeout(() => toast(''), 2600)
  }
  function clearUI() {
    setMode(normal)
    dialog(null)
    toast('')
    setError('')
  }
  function exit() {
    generation.current++
    session.current?.close()
    session.current = null
    link('online')
    setLoading(false)
    clearUI()
    setFrame(null)
    setTarget(-1)
    setCode('')
    lastScene.current = ''
    if (location.search) history.replaceState(null, '', location.pathname)
  }
  function begin(req: Remote | 'solo') {
    const gen = ++generation.current
    session.current?.close()
    session.current = null
    const user = nick.safeParse(name)
    const playerName = user.success ? user.data : suggest()
    settings.set('nick', playerName)
    rename(playerName)
    let previousName = playerName
    const valid = () => gen === generation.current
    clearUI()
    setFrame(null)
    setTarget(-1)
    setCode('')
    link('online')
    lastScene.current = ''
    lastEffect.current = 0
    const callbacks: Listener = {
      frame(f) {
        if (!valid()) return
        const m = f.match
        const ownName = m.players[f.side].name
        if (ownName !== previousName && m.phase === 'select' && !f.saved) {
          previousName = ownName
          settings.set('nick', ownName)
          rename(ownName)
        }
        const sceneKey = [
          m.seed,
          m.round,
          m.phase === 'select',
          m.phase === 'result',
          f.waiting,
          !!f.saved,
        ].join('/')
        if (lastScene.current !== sceneKey) {
          setMode(normal)
          dialog(null)
          lastScene.current = sceneKey
          lastEffect.current = m.nextEffect - 1
        }
        for (const fx of m.effects) {
          if (fx.id <= lastEffect.current) continue
          lastEffect.current = fx.id
          if (fx.kind === 'howl') sound('howl')
          if (fx.kind === 'boss') sound('meow')
          if (fx.side !== f.side) continue
          if (fx.kind === 'spray') sound('spray', 0.094)
          if (fx.kind === 'raid') sound('yip')
          if (fx.kind === 'bark') sound('woof')
          if (['mark', 'level', 'build'].includes(fx.kind)) click('good')
        }
        setFrame({ ...f })
      },
      error(reason: Reason) {
        if (!valid()) return
        if (view.current?.board) view.current.board.tap = null
        click('bad')
        warn(ERRORS[reason])
        setMode(normal)
      },
      connection(state) {
        if (valid()) link(state)
      },
    }
    if (req === 'solo') {
      setLoading(false)
      session.current = localGame(playerName, callbacks)
      sound('woof')
      return
    }
    const request = req.type === 'resume' ? req : { ...req, name: playerName }
    previous.current = request
    setLoading(true)
    void connect(request, callbacks)
      .then((s) => {
        if (!valid()) {
          s.close()
          return
        }
        session.current = s
        setCode(s.code)
        setLastRoom(s.code)
        settings.set('lastRoom', s.code)
        history.replaceState(null, '', location.pathname + '?pokoj=' + s.code)
        setLoading(false)
      })
      .catch((e: unknown) => {
        if (!valid()) return
        if (req.type === 'resume' && e instanceof Error && e.message === 'expired') {
          begin({ type: 'join', code: req.code, name: playerName })
          return
        }
        setLoading(false)
        setError(problem(e instanceof Error ? e.message : 'offline'))
      })
  }
  function visit(id: string) {
    if (!roomCode.safeParse(id).success) {
      dialog('join')
      return
    }
    const token = recovery(id)
    if (token) begin({ type: 'resume', code: id, token })
    else begin({ type: 'join', name, code: id })
  }
  const toggleSound = () => {
    const value = !muted
    mute(value)
    settings.set('muted', value ? '1' : '0')
    setMuted(value)
    if (!value) click('good')
  }
  const toggleMotion = () => {
    reduce(!reduced)
    settings.set('motion', reduced ? '0' : '1')
  }
  const preferences = (
    <Preferences muted={muted} reduced={reduced} toggleSound={toggleSound} toggleMotion={toggleMotion} />
  )
  const home = (v: HomeAction) => {
    if (v === 'solo') begin('solo')
    else if (v === 'sound') toggleSound()
    else dialog(v)
  }
  function send(cmd: Command) {
    if (connection !== 'online') {
      warn('Trwa przywracanie połączenia.')
      return
    }
    if (!session.current) return
    if (!['steer', 'drop', 'build', 'sell', 'upgrade', 'perk', 'skill'].includes(cmd.type)) {
      steering.reset()
      const map = view.current?.board?.map
      if (map) map.follow = true
    }
    if (cmd.type === 'interact' && typeof cmd.target === 'number' && frame) {
      const owner = frame.match.places[cmd.target]?.gateOf
      if (owner !== undefined && !allied(frame.match, frame.side, owner)) setTarget(owner)
    }
    session.current.send(cmd)
    if (['build', 'upgrade', 'sell', 'perk'].includes(cmd.type)) setMode(normal)
  }
  function cancel() {
    if (loading || error) {
      exit()
      return
    }
    if (open) {
      dialog(null)
      return
    }
    if (!playable) return
    if (mode.type === 'normal') setMode({ type: 'menu' })
    else setMode(normal)
  }
  function skill(k: Skill) {
    if (!frame) return
    const p = frame.match.players[frame.side],
      h = p.hero,
      info = ABILITIES[h.breed][k]
    if (mode.type === 'aim' && mode.key === k) {
      setMode(normal)
      return
    }
    if (frame.match.phase === 'prep' || frame.match.phase === 'countdown') {
      warn(ERRORS.closed)
      return
    }
    if (k === 'r' && p.level < B.xp.ultimate) {
      warn(ERRORS.level)
      return
    }
    if (h.hp <= 0) {
      warn(ERRORS.rest)
      return
    }
    if (h.readyAt[k] > frame.match.tick) {
      warn(ERRORS.skill)
      return
    }
    if (h.energy < B.skills[k].energy) {
      warn(ERRORS.energy)
      return
    }
    if (info.aim === 'self') {
      setMode(normal)
      send({ type: 'skill', key: k })
    } else setMode({ type: 'aim', key: k })
  }
  const ui: Controls = {
    view: view.current,
    mode,
    set: setMode,
    send,
    skill,
    cancel,
    simulateEnd: session.current?.simulateEnd,
    warn,
    steering,
    shortcuts,
    assign(list) {
      updateShortcuts(list)
      settings.set('shortcuts', list.join(','))
    },
    action(what) {
      if (frame && playable) perform(ui, frame, chosen, what)
    },
  }
  controls.current = ui
  useLayoutEffect(() => {
    let scene: View
    try {
      scene = new View(canvas.current!, overlay.current!)
    } catch (e) {
      console.error(e)
      showFatal(true)
      return
    }
    view.current = scene
    const unbind = bindInput(canvas.current!, () => controls.current)
    const enable = (e: PointerEvent) => {
      unlock()
      if ((e.target as HTMLElement)?.closest('button')) click()
    }
    if (muted) setMuted(true)
    document.addEventListener('pointerdown', enable)
    if (initialCode) visit(initialCode)
    return () => {
      clearTimeout(noticeTimer.current)
      document.removeEventListener('pointerdown', enable)
      unbind()
      scene.dispose()
      session.current?.close()
    }
  }, [])
  useLayoutEffect(() => {
    const v = view.current
    if (!v) return
    v.reduced = reduced
    const highlight =
      mode.type === 'build'
        ? { building: true, kind: mode.kind, slot: mode.slot }
        : mode.type === 'tower'
          ? { towerId: mode.id }
          : mode.type === 'aim'
            ? { aim: mode.key, aimPoint: v.board?.focus.aimPoint }
            : {}
    v.show(playable ? frame : null, { ...highlight, target: chosen })
    if (frame && mode.type === 'tower' && !frame.match.towers.some((t) => t.id === mode.id))
      setMode(normal)
    if (frame && mode.type === 'perks' && !frame.match.players[frame.side].pending) setMode(normal)
  }, [frame, mode, reduced, playable, chosen])
  useEffect(() => {
    if (mode.type !== 'normal' || !playable) steering.reset()
    const updatePause = () =>
      session.current?.pause(!code && (document.hidden || !['normal', 'aim'].includes(mode.type)))
    updatePause()
    document.addEventListener('visibilitychange', updatePause)
    return () => document.removeEventListener('visibilitychange', updatePause)
  }, [mode.type, code, playable, steering])
  const curr = frame?.match
  const isHost = frame?.side === curr?.host
  const disconnected = frame && frame.connected.some((yes, i) => !yes && !frame.departed[i])
  return (
    <>
      <canvas ref={canvas} id="world" aria-label="Osiedle Słoneczne" />
      <canvas ref={overlay} hidden id="overlay" aria-hidden />
      {!frame && !loading && !error && (
        <Home
          name={name}
          rename={(v) => {
            rename(v)
            settings.set('nick', v)
          }}
          muted={muted}
          act={home}
        />
      )}
      {open === 'join' || open === 'host' ? (
        <RoomForm
          host={open === 'host'}
          initial={
            open === 'join' && initialCode && !roomCode.safeParse(initialCode).success
              ? initialCode.slice(0, 6)
              : ''
          }
          close={() => dialog(null)}
          confirm={(c, capacity) =>
            open === 'host' ? begin({ type: 'create', name, capacity }) : visit(c)
          }
        />
      ) : null}
      {!frame && !loading && !open && !error && lastRoom && roomCode.safeParse(lastRoom).success && (
        <button className="last-room enamel" onClick={() => visit(lastRoom)}>
          <RotateCcw size={19} />
          Wróć · {lastRoom}
        </button>
      )}
      {open === 'help' && <How close={() => dialog(null)} />}
      {open === 'settings' && (
        <Panel title="Ustawienia" close={() => dialog(null)}>
          {preferences}
          <button className="enamel full gold" onClick={() => dialog(null)}>
            Gotowe
          </button>
        </Panel>
      )}
      {loading && (
        <Panel title="Łączenie z pokojem" close={exit}>
          <div className="waiting">Chwileczkę…</div>
        </Panel>
      )}
      {error && (
        <Panel title="Nie udało się dołączyć" close={exit}>
          <p>{error}</p>
          <div className="dialog-actions">
            <button className="enamel" onClick={exit}>
              Wyjdź
            </button>
            <button className="enamel gold" onClick={() => previous.current && begin(previous.current)}>
              Ponów
            </button>
          </div>
        </Panel>
      )}
      {frame &&
        !loading &&
        curr &&
        (frame.saved || frame.waiting ? (
          <Panel title={frame.saved ? 'Witaj z powrotem!' : 'Wznowienie meczu'} close={exit}>
            <p>
              Pokój <b>{code}</b> · {clock(Math.max(0, frame.saved?.tick ?? curr.tick) / B.hz)} ·{' '}
              {frame.saved?.players ?? curr.players.length} graczy
            </p>
            <div className="resume-copy">
              {frame.saved ? (
                <p>
                  {isHost
                    ? frame.saved.available
                      ? 'Zachowaliśmy stan meczu. Wybierz, czy grać dalej, czy zacząć od zera.'
                      : 'Poprzedni mecz można wznowić z urządzeń, na których w niego grano. Możesz zacząć nowy pod tym samym linkiem.'
                    : 'Gospodarz wybiera, czy wznowić poprzedni mecz.'}
                </p>
              ) : (
                <p>Czekamy na powrót drugiego gracza. Zegar i pozycje psów są zatrzymane.</p>
              )}
            </div>
            {isHost && frame.saved && (
              <button
                className="enamel gold full"
                disabled={!frame.saved.available}
                onClick={() => send({ type: 'restore' })}
              >
                <Play size={22} />
                Wznów mecz
              </button>
            )}
            {isHost && (
              <button className="enamel full" onClick={() => send({ type: 'fresh' })}>
                <RotateCcw size={21} />
                Nowy mecz
              </button>
            )}
            <button className="enamel full blue" onClick={() => dialog('invite')}>
              <Copy size={20} />
              Zaproś ponownie
            </button>
          </Panel>
        ) : curr.phase === 'select' ? (
          <SelectDog key={curr.seed} frame={frame} send={send} code={code} exit={exit} />
        ) : curr.phase === 'result' ? (
          <Result match={curr} side={frame.side} send={send} exit={exit} />
        ) : (
          <Hud f={frame} ui={ui} code={code} target={chosen} choose={setTarget} />
        ))}
      {frame && playable && mode.type === 'menu' && (
        <Panel title="Menu meczu" close={cancel}>
          <p className="pause-message">
            {code
              ? 'Gra online trwa dalej. Pokój ' + code + '.'
              : curr && curr.players.length > 2
                ? 'Gra z botami jest wstrzymana.'
                : 'Gra z botem jest wstrzymana.'}
          </p>
          {code && (
            <p>
              {isHost
                ? 'Jesteś gospodarzem.'
                : 'Gospodarz pokoju to ' + curr?.players[curr.host].name + '.'}
            </p>
          )}
          {preferences}
          <button className="enamel gold full" onClick={cancel}>
            <Play />
            Wróć do gry
          </button>
          <button className="enamel full" onClick={() => setMode({ type: 'customize' })}>
            Ustaw przyciski
          </button>
          <button className="enamel full" onClick={() => setMode({ type: 'help' })}>
            Jak grać?
          </button>
          <button className="enamel full" onClick={() => setMode({ type: 'leave' })}>
            <House />
            Wyjdź
          </button>
        </Panel>
      )}
      {playable && mode.type === 'help' && <How close={cancel} />}
      {playable && mode.type === 'leave' && (
        <Panel title="Opuścić mecz?" close={cancel}>
          <p>
            {code
              ? 'Masz 30 sekund na powrót. Gdy wyjdą wszyscy, mecz zatrzyma się i zostanie zapisany w tym pokoju.'
              : 'Ten mecz lokalny nie zostanie zapisany.'}
          </p>
          <div className="dialog-actions">
            <button className="enamel" onClick={cancel}>
              Zostań
            </button>
            <button className="enamel red" onClick={exit}>
              Wyjdź
            </button>
          </div>
        </Panel>
      )}
      {open === 'invite' && <Invite code={code} close={() => dialog(null)} />}

      {frame && code && connection === 'online' && disconnected && playable && (
        <div className="connection">
          <WifiOff size={17} /> Czekamy na powrót gracza
        </div>
      )}
      {connection === 'reconnecting' && (
        <div className="connection">
          <WifiOff size={17} /> Łączę ponownie…
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {connection === 'lost' && (
        <Panel title="Połączenie przerwane" close={exit}>
          <p>Sprawdź połączenie z internetem i spróbuj wrócić do pokoju.</p>
          <div className="dialog-actions">
            <button className="enamel" onClick={exit}>
              Wyjdź
            </button>
            <button className="enamel gold" onClick={() => visit(code)}>
              Ponów
            </button>
          </div>
        </Panel>
      )}
      {fatal && (
        <Panel title="Brak grafiki 3D">
          <p>Włącz przyspieszenie sprzętowe i otwórz grę w przeglądarce z WebGL 2.</p>
          <button className="enamel full gold" onClick={() => location.reload()}>
            <Check />
            Spróbuj ponownie
          </button>
        </Panel>
      )}
    </>
  )
}
const root = createRoot(document.getElementById('root')!)
root.render(<App />)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
