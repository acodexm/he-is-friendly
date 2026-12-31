import { useRef } from 'react'
import {
  ArrowUp,
  Award,
  Check,
  ChevronDown,
  Clock3,
  CloudRain,
  Flame,
  Heart,
  Menu,
  Squirrel,
  Trash2,
  UsersRound,
} from 'lucide-react'
import { DEFENCES, ERRORS, type Defence, type Frame, type Match } from '@friendly/protocol'
import {
  B,
  HZ,
  NAMES,
  PERK_INFO,
  TRAIT_INFO,
  actionFactor,
  allied,
  canBuild,
  nextPayout,
  numTeams,
  payInfo,
  price,
  radius,
  refund,
} from '@friendly/sim'
import type { Controls } from '../input'
import { DefenseIcon, Snack, Team } from './Art'
import { clock, Host, Panel, SkillInfo } from './Panels'
import { colours } from '../scene/dog'
import { AllActions, Customize, Objective, Pad, Pranks } from './Pad'
import { Tray } from './Tray'
import { TeamTitle } from './Lineup'

const defenceText: Record<Defence, [string, string]> = {
  poop: ['Spowalnia o 50% na 3 s.', ''],
  water: ['Pryska za 9 HP co 3 s.', 'Pryska za 14 HP co 3 s.'],
  ball: ['Spowalnia na 1,5 s.', 'Spowalnia na 2,5 s.'],
  cat: ['Zatrzymuje na 0,6 s.', 'Zatrzymuje na sekundę.'],
  granny: ['Kapeć za 16 HP co 4 s.', 'Kapeć za 24 HP co 4 s.'],
}

function Patience({ m, i, right = false }: { m: Match; i: number; right?: boolean }) {
  const p = m.players[i]
  return (
    <div
      className={'patience ' + (right ? 'right' : '')}
      style={{ '--team': colours[p.team] } as React.CSSProperties}
    >
      <div className="patient-name">
        <Team side={p.team} />
        <b>{p.name}</b>
      </div>
      <div className="patience-track">
        <i style={{ width: p.patience + '%' }} />
        <span>
          <Heart size={14} fill="#ff6655" />
          {p.patience}
        </span>
      </div>
    </div>
  )
}
function Announcement({ m }: { m: Match }) {
  const sec = m.tick / HZ
  if (sec < 0) return null
  const eventName = { rain: 'Ulewa', grill: 'Grill w parku', squirrel: 'Złap wiewiórkę' }
  const ev = Math.ceil((sec + 1 / B.hz) / B.events.each)
  const left = Math.ceil(ev * B.events.each - sec)
  if (m.park && !(m.park.kind === 'squirrel' && !m.park.animal)) {
    const k = m.park.kind
    return (
      <div className="announcement">
        {k === 'rain' ? <CloudRain /> : k === 'grill' ? <Flame /> : <Squirrel />}
        {eventName[k]} · {Math.ceil((m.park.end - m.tick) / HZ)} s
      </div>
    )
  }
  let msg = ''
  if (left <= 5 && m.events[ev - 1] && sec < B.extra - 5)
    msg = eventName[m.events[ev - 1]] + ' za ' + left + ' s'
  if (sec >= B.boss.time - 5 && sec < B.boss.time + 4)
    msg = sec < B.boss.time ? 'Za chwilę Bonifacy!' : 'Bonifacy w parku!'
  if (sec >= B.extra) msg = 'Żarty ×2'
  return msg ? (
    <div className="announcement">
      <Clock3 />
      {msg}
    </div>
  ) : null
}
function BuildTray({ f, ui }: { f: Frame; ui: Controls }) {
  const { match: m, side } = f,
    p = m.players[side]
  const choice = ui.mode
  if (choice.type === 'tower') {
    const t = m.towers.find((t) => t.id === choice.id && t.side === side)
    if (!t) return null
    const cost = price(p, t.kind)
    return (
      <Tray close={ui.cancel} title={NAMES[t.kind] + (t.up ? ' ★' : '')}>
        <div className="tower-info">
          <DefenseIcon kind={t.kind} />
          <span>
            <b>{t.up ? 'Ulepszono' : 'Po ulepszeniu'}</b>
            {defenceText[t.kind][1]}
          </span>
        </div>
        <div className="dialog-actions">
          <button className="enamel" onClick={() => ui.send({ type: 'sell', id: t.id })}>
            <Trash2 size={17} />
            Sprzedaj +{refund(p, t)}
          </button>
          <button
            className="enamel gold"
            disabled={t.up || p.coins < cost}
            onClick={() => ui.send({ type: 'upgrade', id: t.id })}
          >
            <ArrowUp size={18} />
            {t.up ? 'Maks.' : 'Ulepsz ' + cost}
          </button>
        </div>
      </Tray>
    )
  }
  if (choice.type !== 'build') return null
  const { slot, kind } = choice
  const reason = slot ? canBuild(m, side, slot, kind) : null
  const cost = price(p, kind)
  const error = reason ? ERRORS[reason] : p.coins < cost ? ERRORS.money : ''
  return (
    <Tray close={ui.cancel} title={slot ? NAMES[kind] : 'Dotknij trawnika'}>
      <div className="shop-grid">
        {DEFENCES.filter((k) => k !== 'poop').map((k) => (
          <button
            key={k}
            aria-label={NAMES[k] + ' · ' + price(p, k)}
            aria-pressed={kind === k}
            className={'item ' + (kind === k ? 'chosen' : '')}
            onClick={() => ui.set({ ...choice, kind: k })}
          >
            <DefenseIcon kind={k} />
            <span>
              {{ poop: 'Kupa', water: 'Zraszacz', ball: 'Piłka', cat: 'Kot', granny: 'Babcia' }[k]}
            </span>
            <b>
              <Snack size={16} />
              {price(p, k)}
            </b>
          </button>
        ))}
      </div>
      <div className="build-foot">
        <span className={error ? 'invalid' : ''}>
          {error ||
            (!slot
              ? 'Twój ogród lub okolica oznaczonego punktu.'
              : defenceText[kind][0] + ' Zasięg ' + String(radius(p, kind)).replace('.', ',') + '.')}
        </span>
        <button
          className="enamel gold"
          disabled={!slot || !!error}
          onClick={() => {
            if (slot) ui.send({ type: 'build', kind, at: slot })
          }}
        >
          Postaw {cost}
        </button>
      </div>
    </Tray>
  )
}
function Income({ f, close }: { f: Frame; close: () => void }) {
  const info = payInfo(f.match, f.side)
  return (
    <Panel title="Następna wypłata" close={close}>
      <div className="bill">
        {Object.entries({
          Podstawa: info.base,
          Drzewa: info.territory.tree,
          Latarnie: info.territory.lamp,
          Hydranty: info.territory.hydrant,
          Pomnik: info.territory.statue,
          Razem: info.total,
        }).map(([label, n]) => (
          <div key={label}>
            {label}
            <b>
              {n}
              <Snack />
            </b>
          </div>
        ))}
      </div>
      <p>
        Wypłata o {clock(nextPayout(f.match) / HZ)}. Liczą się obiekty, które należą do ciebie w chwili
        wypłaty.
      </p>
    </Panel>
  )
}
function Bonus({ ui, f }: { ui: Controls; f: Frame }) {
  const p = f.match.players[f.side]
  return (
    <Tray title={'Wybierz bonus · ' + p.pending} close={ui.cancel}>
      <div className="bonus-grid">
        {p.choices.map((k) => (
          <button className="choice" key={k} onClick={() => ui.send({ type: 'perk', perk: k })}>
            <Award size={24} />
            <span>
              <b>{PERK_INFO[k][0]}</b>
              <small>{PERK_INFO[k][1]}</small>
            </span>
            <Check size={18} />
          </button>
        ))}
      </div>
    </Tray>
  )
}
export function Hud({
  f,
  ui,
  code,
  target,
  choose,
}: {
  f: Frame
  ui: Controls
  code: string
  target: number
  choose: (i: number) => void
}) {
  const { match: m, side } = f,
    p = m.players[side],
    h = p.hero,
    mode = ui.mode
  const tray = ['pranks', 'build', 'tower', 'perks'].includes(mode.type)
  const board = ui.view?.board
  const n = m.players.length
  const enemy = target
  const controls = { f, ui, target }
  const alive = m.players.filter((x) => x.outAt === null).length
  const busy = m.phase === 'countdown'
  const handledTouch = useRef<number | null>(null)
  return (
    <div
      className={'hud ' + (tray ? 'shopping' : '') + (busy ? ' counting' : '')}
      onPointerDown={(e) => {
        if (handledTouch.current === e.pointerId) handledTouch.current = null
      }}
      onPointerUp={(e) => {
        // When the first thumb holds the stick, touch browsers commonly omit
        // click for the second thumb. Honour a release over the same button.
        if (e.pointerType !== 'touch' || e.isPrimary) return
        const button = (e.target as Element).closest('button')
        if (
          !button ||
          button.classList.contains('stick') ||
          !button.contains(document.elementFromPoint(e.clientX, e.clientY))
        )
          return
        e.preventDefault()
        handledTouch.current = e.pointerId
        button.click()
      }}
      onClickCapture={(e) => {
        const pointer = e.nativeEvent as PointerEvent
        if (pointer.pointerType === 'touch' && pointer.pointerId === handledTouch.current) {
          handledTouch.current = null
          e.stopPropagation()
        }
      }}
    >
      <div
        className="scoreboard"
        inert={busy || (!tray && mode.type !== 'normal' && mode.type !== 'aim')}
      >
        <div className="scoreline">
          <Patience m={m} i={side} />
          <button
            className="watch"
            onClick={() => ui.set({ type: 'players' })}
            aria-label="Wyniki graczy"
          >
            <b>{clock(Math.max(0, m.tick / HZ))}</b>
            {n > 2 && (
              <small>
                <UsersRound size={13} />
                {alive}/{n}
              </small>
            )}
          </button>
          <Patience m={m} i={enemy} right />
        </div>
        <div className="subscore">
          <button
            className="income"
            aria-label="Smaczki i następna wypłata"
            onClick={() => ui.set({ type: 'pay' })}
          >
            <Snack size={24} />
            <b data-testid="coins">{p.coins}</b>
            <span>+{payInfo(m, side).total}</span>
            <ChevronDown size={16} />
          </button>
          {!busy && !tray && p.outAt === null && <Objective {...controls} />}
          <button className="menu-btn" aria-label="Menu meczu" onClick={() => ui.set({ type: 'menu' })}>
            <Menu size={25} />
          </button>
        </div>
      </div>
      {!busy && !tray && <Announcement m={m} />}
      {busy ? (
        <div className="countdown" aria-live="polite">
          <b key={Math.ceil(-m.tick / HZ)}>{Math.ceil(-m.tick / HZ)}</b>
          <span>Osiedle Słoneczne</span>
        </div>
      ) : null}
      {!tray &&
        !busy &&
        (mode.type === 'normal' || mode.type === 'aim') &&
        (p.outAt !== null ? (
          <div className="eliminated">
            <b>Twój spacer się skończył</b>
            <button onClick={() => ui.set({ type: 'players' })}>Zobacz wyniki</button>
            {ui.simulateEnd && <button onClick={ui.simulateEnd}>Przewiń do końca</button>}
          </div>
        ) : (
          <Pad {...controls} />
        ))}
      {mode.type === 'actions' && <AllActions {...controls} />}
      {mode.type === 'customize' && <Customize {...controls} />}
      {mode.type === 'build' || mode.type === 'tower' ? (
        <BuildTray ui={ui} f={f} />
      ) : mode.type === 'pranks' ? (
        <Pranks {...controls} choose={choose} />
      ) : mode.type === 'perks' && p.pending ? (
        <Bonus ui={ui} f={f} />
      ) : null}
      {mode.type === 'pay' && <Income f={f} close={ui.cancel} />}
      {mode.type === 'status' && (
        <Panel title={NAMES[h.breed] + ' · poz. ' + p.level} close={ui.cancel}>
          <div className="status-stats">
            <b>{TRAIT_INFO[h.trait][0]}</b>
            <small>{TRAIT_INFO[h.trait][1]}</small>
            <p>
              HP {Math.ceil(h.hp)}/{h.maxHp} · Energia {Math.floor(h.energy)}/{h.energyMax} · Pęcherz{' '}
              {Math.floor(h.bladder)}/{h.bladderMax}
            </p>
            <p>
              Doświadczenie {p.xp}/100 · Czas akcji −{Math.round(100 * (1 - actionFactor(p)))}%
            </p>
            <p>{p.perks.map((k) => PERK_INFO[k][0]).join(' · ')}</p>
          </div>
          <SkillInfo breed={h.breed} />
        </Panel>
      )}
      {mode.type === 'players' && (
        <Panel
          title="Gracze"
          extra={
            m.lineup.size > 1 && numTeams(m.lineup) >= 3 ? 'player-list many-squads' : 'player-list'
          }
          close={ui.cancel}
        >
          {Array.from(new Set(m.players.map((q) => q.team)))
            .sort((a, b) =>
              m.lineup.size > 1 ? Number(b === p.team) - Number(a === p.team) || a - b : a - b,
            )
            .map((team) => (
              <div key={team}>
                {m.lineup.size > 1 && <TeamTitle m={m} team={team} own={p.team} />}
                {m.players.map(
                  (j, i) =>
                    j.team === team && (
                      <button
                        className="person"
                        disabled={j.outAt !== null}
                        key={i}
                        style={{ borderLeftColor: colours[j.team] }}
                        onClick={() => {
                          if (!allied(m, side, i)) choose(i)
                          board?.map.centre(j.hero.pos, i === side)
                          ui.cancel()
                        }}
                      >
                        <Team side={j.team} />
                        <b>
                          {code && i === m.host && <Host />}
                          {j.name}
                          {i === side ? ' (ty)' : ''}
                        </b>
                        <span>
                          {j.outAt !== null ? 'Poza grą' : f.connected[i] ? j.patience + ' ♥' : 'Łączy…'}
                        </span>
                      </button>
                    ),
                )}
              </div>
            ))}
          <p>Wybierz rywala, żeby zobaczyć jego psa i skierować kolejne psikusy do jego ogrodu.</p>
        </Panel>
      )}
    </div>
  )
}
