import { useMemo, useRef, type PointerEvent } from 'react'
import {
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dog,
  Droplet,
  Flag,
  Hammer,
  Heart,
  House,
  LampWallUp,
  LayoutGrid,
  LockKeyhole,
  MapPin,
  RotateCcw,
  Shovel,
  SlidersHorizontal,
  Volume2,
  X,
  Zap,
  Flame,
  Bone,
  Crosshair,
  Waves,
  Snowflake,
} from 'lucide-react'
import { PRANKS, type Frame, type Skill, type Breed } from '@friendly/protocol'
import {
  ABILITIES,
  B,
  HZ,
  PRANK_INFO,
  prankTime,
  mayVisit,
  opponents,
  contested,
  focusTime,
  ticks,
} from '@friendly/sim'
import { ACTIONS, objective, standard, type Action } from '../actions'
import { skillDrag, type Controls } from '../input'
import { DefenseIcon, DogFace } from './Art'
import { Paw } from './Logo'
import { Panel } from './Panels'
import { Tray } from './Tray'

type Props = { f: Frame; ui: Controls; target: number }
const labels: Record<Action, string> = {
  water: 'Napij się',
  poop: 'Zrób kupę',
  build: 'Budowa',
  recall: 'Do budy',
  mark: 'Oznacz najbliższy punkt',
  bite: 'Ugryź',
  q: 'Q',
  w: 'E',
  r: 'R',
  dig: 'Wykop dół',
  sausage: 'Porwij kiełbaskę',
  bark: 'Obszczekaj',
}
const short: Record<Action, string> = {
  ...labels,
  water: 'Woda',
  poop: 'Kupa',
  mark: 'Oznacz',
  dig: 'Kop',
  sausage: 'Kiełbasa',
  bark: 'Szczekaj',
}
const isSkill = (what: Action): what is Skill => what === 'q' || what === 'w' || what === 'r'
function title(k: Action, breed: Breed) {
  return isSkill(k) ? labels[k] + ' · ' + ABILITIES[breed][k].name : labels[k]
}
function Icon({ what: k, breed }: { what: Action; breed: Breed }) {
  switch (k) {
    case 'poop':
      return <DefenseIcon kind="poop" size={29} />
    case 'water':
      return <Droplet fill="#57d8ff" />
    case 'build':
      return <Hammer fill="#ffb157" />
    case 'mark':
      return <Flag fill="#ffe243" />
    case 'recall':
      return <House fill="#ff8664" />
    case 'bite':
      return <Dog fill="#ffc056" />
    case 'dig':
      return <Shovel fill="#efb25c" />
    case 'sausage':
      return <Flame fill="#ff8466" />
    case 'bark':
      return <Volume2 fill="#ffd450" />
    case 'r':
      return breed === 'husky' ? <Volume2 /> : breed === 'lab' ? <Bone /> : <Flame />
    case 'q':
      return breed === 'husky' ? <Waves /> : breed === 'lab' ? <Bone /> : <Crosshair />
    case 'w':
      return breed === 'husky' ? <Snowflake /> : breed === 'lab' ? <RotateCcw /> : <Volume2 />
  }
}
function Joystick({ ui }: { ui: Controls }) {
  const pointer = useRef<number | null>(null)
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current !== e.pointerId) return
    const box = e.currentTarget.getBoundingClientRect()
    ui.steering.point(
      (e.clientX - box.x - box.width / 2) / (box.width * 0.34),
      (e.clientY - box.y - box.height / 2) / (box.height * 0.34),
    )
  }
  const release = (e: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current !== e.pointerId) return
    pointer.current = null
    ui.steering.point(0, 0)
  }
  return (
    <button
      aria-label="Joystick"
      data-testid="joystick"
      ref={ui.steering.attach}
      className="stick"
      onPointerDown={(e) => {
        if (e.button !== 0 || pointer.current !== null) return
        e.preventDefault()
        pointer.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <ChevronUp />
      <ChevronRight />
      <ChevronDown />
      <ChevronLeft />
      <span>
        <Paw />
      </span>
    </button>
  )
}
function Quick({ f, ui, what, index }: { f: Frame; ui: Controls; what: Action; index: number }) {
  const { match: m, side } = f,
    p = m.players[side],
    h = p.hero
  const handle = useRef(ui)
  handle.current = ui
  const gestures = useMemo(() => (isSkill(what) ? skillDrag(what, () => handle.current) : null), [what])
  const cd = what === 'poop' ? h.dropAt : isSkill(what) ? h.readyAt[what] : 0
  const seconds = Math.max(0, Math.ceil((cd - m.tick) / HZ))
  const locked = what === 'r' && p.level < B.xp.ultimate
  const tired = isSkill(what) && h.energy < B.skills[what].energy
  return (
    <button
      className={'enamel shortcut ' + what + (seconds || locked || tired ? ' cooling' : '')}
      data-quick={index + 1}
      aria-label={title(what, h.breed)}
      title={title(what, h.breed)}
      {...(gestures ?? { onClick: () => ui.action(what) })}
    >
      <Icon what={what} breed={h.breed} />
      <span>{locked ? 'Poz. 6' : short[what]}</span>
      {seconds > 0 && <b className="cool-cover">{seconds} s</b>}
      <kbd>{index + 1}</kbd>
    </button>
  )
}
export function Pad({ f, ui, target }: Props) {
  const { match: m, side } = f,
    p = m.players[side],
    h = p.hero,
    goal = objective(f, target)
  const mode = ui.mode
  const aim = mode.type === 'aim'
  const acting =
    h.intent.type === 'prank' ||
    h.intent.type === 'mark' ||
    h.intent.type === 'drink' ||
    h.intent.type === 'recall'
  return (
    <>
      <div className="move-pad">
        {mode.type === 'normal' && <Joystick ui={ui} />}
        <div className="dog-stats">
          <button
            className="portrait"
            aria-label="Centruj na psie"
            onClick={() => {
              ui.set({ type: 'normal' })
              ui.view?.board?.map.centre(h.pos)
            }}
          >
            <DogFace kind={h.breed} sz={48} />
            <b>{p.level}</b>
          </button>
          <button
            className="meters"
            aria-label="Statystyki psa"
            onClick={() => ui.set({ type: 'status' })}
          >
            <span>
              <Heart fill="#ff775e" />
              {Math.ceil(h.hp)}
            </span>
            <span>
              <Zap fill="#fadb37" />
              {Math.floor(h.energy)}
            </span>
            <span>
              <Droplet fill="#59d3ff" />
              {Math.floor(h.bladder)}
            </span>
            <i style={{ width: (p.level === B.xp.max ? 100 : p.xp) + '%' }} />
          </button>
        </div>
      </div>
      <div className="action-pad">
        {ui.shortcuts.map((what, i) => (
          <Quick key={i} index={i} f={f} ui={ui} what={what} />
        ))}
        <button
          className="enamel shortcut all-actions"
          aria-label="Akcje"
          onClick={() => ui.action('actions')}
        >
          <LayoutGrid />
          <span>Akcje</span>
          <kbd>X</kbd>
        </button>
        <button
          data-testid="primary"
          className={'enamel shortcut primary gold ' + goal.what}
          onClick={() => ui.action('primary')}
          aria-label={goal.short}
          title={goal.label}
        >
          {goal.what === 'prank' ? (
            <Dog fill="#fff3c3" />
          ) : goal.what === 'lamp' || goal.what === 'home' ? (
            <LampWallUp />
          ) : goal.what === 'water' ? (
            <Droplet fill="#43cdff" />
          ) : (
            <Flag fill="#fffdf3" />
          )}
          <span>{goal.short}</span>
          <kbd>F</kbd>
        </button>
      </div>
      {aim ? (
        <button className="aim-note" onClick={ui.cancel}>
          {ABILITIES[h.breed][mode.key].aim === 'direction' ? 'Wskaż kierunek' : 'Dotknij rywala'}{' '}
          <X size={20} />
        </button>
      ) : p.pending > 0 && !acting && h.hp > 0 ? (
        <button className="bonus-note enamel gold" onClick={() => ui.set({ type: 'perks' })}>
          <Award />
          Wybierz bonus ({p.pending})
        </button>
      ) : h.hp <= 0 ? (
        <div className="recover">Odpoczywasz · {Math.ceil((h.rest - m.tick) / HZ)} s</div>
      ) : acting ? (
        <button className="stop-order" onClick={() => ui.send({ type: 'move', to: { ...h.pos } })}>
          <X size={17} />
          Zatrzymaj
        </button>
      ) : null}
    </>
  )
}

export function Objective({ f, ui, target }: Props) {
  const goal = objective(f, target)
  const { match: m, side } = f
  const h = m.players[side].hero,
    a = h.intent
  const last = m.effects.findLast(
    (e) => e.side === side && ['dig', 'bark', 'sausage', 'mark', 'drink'].includes(e.kind),
  )
  const recent = a.type === 'idle' && last && m.tick - last.tick < ticks(1.35) ? last : null
  let label = goal.label
  if (a.type === 'prank')
    label = h.focus
      ? { bark: 'Szczekasz', dig: 'Kopiesz dół', sausage: 'Porywasz kiełbaskę' }[a.kind]
      : { bark: 'Biegniesz do leżaka', dig: 'Biegniesz na trawnik', sausage: 'Biegniesz do grilla' }[
          a.kind
        ]
  else if (a.type === 'mark')
    label = contested(m, a.target)
      ? 'Spór o punkt!'
      : h.focus
        ? 'Oznaczasz teren'
        : m.places[a.target].kind === 'lamp'
          ? 'Biegniesz do latarni'
          : 'Biegniesz do punktu'
  else if (a.type === 'drink') label = h.focus ? 'Pijesz wodę' : 'Biegniesz do wody'
  else if (a.type === 'recall') label = 'Powrót do budy'
  else if (recent)
    label =
      recent.kind === 'mark'
        ? 'Teren jest twój!'
        : recent.kind === 'drink'
          ? 'Pełny zapas wody'
          : 'Psikus! −' + recent.value + ' ♥'
  const percent = h.focus ? Math.min(100, (h.focus / Math.max(1, focusTime(m, side))) * 100) : 0
  return (
    <button
      className={'goal-label ' + goal.what + (recent ? ' success' : '')}
      data-intent={a.type}
      data-testid="objective"
      onClick={() => ui.action('primary')}
      aria-label={'Cel · ' + goal.label}
    >
      {goal.what === 'guard' ? <LockKeyhole /> : <MapPin fill="#ffce30" />}
      <span>{label}</span>
      {!!percent && <i aria-hidden style={{ width: percent + '%' }} />}
    </button>
  )
}
export function Pranks({ ui, f, target, choose }: Props & { choose: (side: number) => void }) {
  const { match: m, side } = f,
    p = m.players[side]
  return (
    <Tray close={ui.cancel} title="Zrób psikusa" extra="prank-tray">
      {m.players.length > 2 && (
        <select
          aria-label="Ogród rywala"
          value={target}
          onChange={(e) => choose(Number(e.target.value))}
        >
          {opponents(m, side).map((s) => (
            <option key={s} value={s}>
              {m.players[s].name}
            </option>
          ))}
        </select>
      )}
      {mayVisit(m, side, target) ? (
        <div className="prank-list">
          {PRANKS.map((k) => (
            <button key={k} className="choice" onClick={() => ui.action(k)}>
              <Icon what={k} breed={p.hero.breed} />
              <span>
                <b>{PRANK_INFO[k][0]}</b>
                <small>
                  {PRANK_INFO[k][1]} · {Number((prankTime(p, k) / HZ).toFixed(2)).toLocaleString('pl')} s
                </small>
              </span>
              <strong>
                −{B.pranks[k].cost * (m.phase === 'extra' ? 2 : 1)} <Heart size={16} fill="#ff6c5a" />
              </strong>
            </button>
          ))}
        </div>
      ) : (
        <button className="enamel gold full" onClick={() => ui.action('primary')}>
          {objective(f, target).label}
        </button>
      )}
      <p>
        Po psikusie właściciel wyprosi cię z ogrodu i przypilnuje furtki przez {B.visit.protection} s.
      </p>
    </Tray>
  )
}
export function AllActions({ ui, f }: Props) {
  const { match: m, side } = f,
    h = m.players[side].hero
  return (
    <Panel title="Akcje psa" close={ui.cancel} extra="all-panel" wide>
      <div className="action-list">
        {ACTIONS.map((k) => (
          <button key={k} className="choice" onClick={() => ui.action(k)}>
            <Icon what={k} breed={h.breed} />
            <span>{title(k, h.breed)}</span>
          </button>
        ))}
      </div>
      <button className="enamel gold full" onClick={() => ui.set({ type: 'customize' })}>
        <SlidersHorizontal size={20} />
        Ustaw przyciski
      </button>
    </Panel>
  )
}
export function Customize({ ui, f }: Props) {
  const h = f.match.players[f.side].hero
  const change = (i: number, k: Action) => {
    const list = ui.shortcuts.slice()
    const j = list.indexOf(k)
    if (j !== -1) list[j] = list[i]
    list[i] = k
    ui.assign(list)
  }
  return (
    <Panel title="Ustaw przyciski" close={ui.cancel} extra="configure">
      <p>Wybierz cztery skróty pod prawym kciukiem. Zapiszą się na tym urządzeniu.</p>
      <div className="slots">
        {ui.shortcuts.map((k, i) => (
          <label key={i}>
            <b>{i + 1}</b>
            <Icon what={k} breed={h.breed} />
            <select
              aria-label={'Przycisk ' + (i + 1)}
              value={k}
              onChange={(e) => change(i, e.target.value as Action)}
            >
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {title(a, h.breed)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="dialog-actions">
        <button className="enamel" onClick={() => ui.assign(standard.slice())}>
          Domyślne
        </button>
        <button className="enamel gold" onClick={ui.cancel}>
          Gotowe
        </button>
      </div>
    </Panel>
  )
}
