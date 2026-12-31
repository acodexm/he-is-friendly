import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUp,
  Award,
  Bone,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  CloudRain,
  Crosshair,
  Droplet,
  Flame,
  Hammer,
  Heart,
  House,
  Info,
  LockKeyhole,
  Menu,
  RotateCcw,
  Snowflake,
  Squirrel,
  Swords,
  Trash2,
  TriangleAlert,
  UsersRound,
  Volume2,
  Waves,
  X,
  Zap,
} from 'lucide-react'
import {
  DEFENCES,
  ERRORS,
  RECRUITS,
  SKILLS,
  type Defence,
  type Frame,
  type Match,
  type Recruit,
  type Skill,
} from '@friendly/protocol'
import {
  ABILITIES,
  B,
  HZ,
  NAMES,
  PERK_INFO,
  TRAIT_INFO,
  canBuild,
  dist,
  gate,
  nextPayout,
  opponents,
  payInfo,
  price,
  radius,
  refund,
  sent,
} from '@friendly/sim'
import { skillDrag, type Controls } from '../input'
import { settings } from '../session'
import { DefenseIcon, DogFace, Snack, Team } from './Art'
import { clock, Host, Panel, SkillInfo } from './Panels'
import { colours } from '../scene/dog'
import { Paw } from './Logo'

const normal = { type: 'normal' } as const
const defenceText: Record<Defence, [string, string]> = {
  poop: ['Spowalnia o 50% na 3 s.', 'Pułapka działa dwa razy.'],
  water: ['10 obrażeń na sekundę w obszarze.', '16 obrażeń na sekundę.'],
  ball: ['Odciąga 3 psy na 2 s.', 'Odciąga do 5 psów.'],
  cat: ['Zatrzymuje 2 psy na 2 s.', 'Zatrzymuje do 3 psów.'],
  granny: ['Rzuca kapciem za 25 obrażeń.', 'Kapeć zadaje 40 obrażeń.'],
}
const recruitText: Record<Recruit, string> = {
  puppy: 'Tani zwiad',
  york: 'Szybki bieg',
  lab: 'Usuwa kupę',
  husky: 'Wyłącza wieżę',
  bulldog: 'Dużo HP',
}

function Patience({ m, i, right = false }: { m: Match; i: number; right?: boolean }) {
  const p = m.players[i]
  return (
    <div
      className={'patience ' + (right ? 'right' : '')}
      style={{ '--team': colours[i] } as React.CSSProperties}
    >
      <div className="patient-name">
        <Team side={i} />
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
  let msg = '',
    icon: ReactNode = null
  const wave = Math.max(B.wave.first, Math.ceil((sec + 1 / B.hz) / B.wave.each) * B.wave.each)
  const ev = Math.ceil((sec + 1 / B.hz) / B.events.each)
  const left = Math.ceil(ev * B.events.each - sec)
  const eventName = { rain: 'Ulewa', grill: 'Grill w parku', squirrel: 'Wiewiórka' }
  if (sec < B.open) {
    msg = 'Bramy za ' + Math.ceil(B.open - sec) + ' s'
    icon = <LockKeyhole />
  } else if (sec < B.open + 3) {
    msg = 'Bramy otwarte!'
    icon = <Paw />
  } else if (sec >= B.extra && sec < wave - 5) {
    msg = 'Weterynarz! Żarty ×2'
    icon = <Heart />
  } else if (sec >= B.extra - 5 && sec < B.extra) {
    msg = 'Fala i weterynarz za ' + Math.ceil(B.extra - sec) + ' s'
    icon = <Clock3 />
  } else if (sec >= B.boss.time - 5 && sec < B.boss.time + 4) {
    msg =
      sec < B.boss.time
        ? 'Fala i Bonifacy za ' + Math.ceil(B.boss.time - sec) + ' s'
        : 'Bonifacy w parku!'
    icon = <Paw />
  } else if (sec >= wave - 5 && sec <= wave) {
    msg = 'Fala za ' + Math.ceil(wave - sec) + ' s'
    if (left <= 5 && m.events[ev - 1]) msg += ' · ' + eventName[m.events[ev - 1]]
    icon = <TriangleAlert />
  } else if (m.park) {
    const k = m.park.kind
    msg = eventName[k] + ' · ' + Math.ceil((m.park.end - m.tick) / HZ) + ' s'
    icon = k === 'rain' ? <CloudRain /> : k === 'grill' ? <Flame /> : <Squirrel />
  }
  return msg ? (
    <div className="announcement" role="status">
      {icon}
      {msg}
    </div>
  ) : null
}
function Tutorial({ m, side }: { m: Match; side: number }) {
  const [skip, setSkip] = useState(settings.get('tutorial') === 'done')
  const p = m.players[side]
  const instruction = !p.sprinklers
    ? 'Postaw zraszacz'
    : !p.marks
      ? 'Oznacz drzewo'
      : !p.puppies
        ? 'Wyślij szczeniaka'
        : ''
  useEffect(() => {
    if (!instruction || skip) settings.set('tutorial', 'done')
  }, [skip, instruction])
  if (skip || !instruction) return null
  return (
    <div className="lesson">
      <span>
        <Info size={19} />
        {instruction}
      </span>
      <button aria-label="Pomiń wskazówki" onClick={() => setSkip(true)}>
        Pomiń
      </button>
    </div>
  )
}
function SkillButtons({ f, ui }: { f: Frame; ui: Controls }) {
  const { match: m, side } = f,
    p = m.players[side],
    h = p.hero
  const ref = useRef(ui)
  ref.current = ui
  const gestures = useMemo(() => SKILLS.map((k) => skillDrag(k, () => ref.current)), [])
  return (
    <div className="abilities">
      {SKILLS.map((k, i) => {
        const info = ABILITIES[h.breed][k],
          locked = k === 'r' && p.level < B.xp.ultimate,
          cost = B.skills[k].energy,
          cd = Math.max(0, Math.ceil((h.readyAt[k] - m.tick) / HZ))
        const selected = ui.mode.type === 'aim' && ui.mode.key === k
        return (
          <button
            key={k}
            className={
              'enamel skill ' +
              k +
              (selected ? ' aimed' : '') +
              (locked ||
              cd ||
              h.energy < cost ||
              h.hp <= 0 ||
              h.stun > m.tick ||
              h.invulnerable > m.tick ||
              m.phase === 'prep'
                ? ' cool'
                : '')
            }
            aria-label={k.toUpperCase() + ' · ' + info.name}
            aria-pressed={info.aim === 'self' ? undefined : selected}
            title={info.name + ' — ' + info.hint}
            {...gestures[i]}
          >
            <b>{k.toUpperCase()}</b>
            {locked ? <LockKeyhole /> : cd ? <em>{cd}</em> : abilityIcon(k, h.breed)}
            <small>
              {locked ? (
                'Poz. 6'
              ) : (
                <>
                  <Zap size={11} fill="#ffde46" />
                  {cost}
                </>
              )}
            </small>
          </button>
        )
      })}
    </div>
  )
}
function abilityIcon(k: Skill, breed: string) {
  if (k === 'r') return breed === 'husky' ? <Volume2 /> : breed === 'lab' ? <Bone /> : <Flame />
  if (k === 'q') return breed === 'husky' ? <Waves /> : breed === 'lab' ? <Bone /> : <Crosshair />
  return breed === 'husky' ? <Snowflake /> : breed === 'lab' ? <RotateCcw /> : <Volume2 />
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
    <Tray close={ui.cancel} title={slot ? NAMES[kind] : 'Wskaż pole budowy'}>
      <div className="shop-grid">
        {DEFENCES.map((k) => (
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
          {error || defenceText[kind][0] + ' Zasięg ' + String(radius(p, kind)).replace('.', ',') + '.'}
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
function Tray({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return (
    <section className="tray" data-testid="shop">
      <header>
        <h2>{title}</h2>
        <button aria-label="Zamknij panel" onClick={close}>
          <X size={24} />
        </button>
      </header>
      {children}
    </section>
  )
}
function AttackTray({
  f,
  ui,
  target,
  choose,
}: {
  f: Frame
  ui: Controls
  target: number
  choose: (i: number) => void
}) {
  const { match: m, side } = f,
    p = m.players[side]
  const count = sent(m, side)
  const rivals = opponents(m, side)
  const reason = count >= B.combat.limit ? ERRORS.limit : m.phase === 'prep' ? ERRORS.closed : ''
  return (
    <Tray close={ui.cancel} title={'Atak · ' + count + '/' + B.combat.limit}>
      <div className="destination">
        <Crosshair size={20} />
        <span>Cel</span>
        {rivals.length > 1 ? (
          <select aria-label="Cel ataku" value={target} onChange={(e) => choose(Number(e.target.value))}>
            {rivals.map((i) => (
              <option key={i} value={i}>
                {i + 1}. {m.players[i].name} · {m.players[i].patience} ♥
              </option>
            ))}
          </select>
        ) : (
          <strong>{m.players[target]?.name}</strong>
        )}
      </div>
      <div className="shop-grid recruits">
        {RECRUITS.map((k) => {
          const d = B.recruits[k]
          return (
            <button
              className="item"
              key={k}
              title={recruitText[k]}
              aria-label={'Wyślij · ' + NAMES[k] + ' · ' + d.cost}
              disabled={!!reason || p.coins < d.cost || target === undefined}
              onClick={() => ui.send({ type: 'send', kind: k, target })}
            >
              <DogFace kind={k} sz={43} />
              <span>{NAMES[k]}</span>
              <b>
                <Snack size={15} />
                {d.cost}
              </b>
              <small>+{d.income} / 10 s</small>
            </button>
          )
        })}
      </div>
      <p className={reason ? 'invalid' : ''}>
        {reason ||
          (p.coins < 20
            ? ERRORS.money
            : 'Dotknij psa, żeby go wysłać. Dochód +' + p.income + '/' + B.economy.cap + '.')}
      </p>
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
          Rekrutacja: info.recruits,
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
  const tray =
    mode.type === 'attack' || mode.type === 'build' || mode.type === 'tower' || mode.type === 'perks'
  const board = ui.view?.board
  const n = m.players.length
  const enemy = target ?? (side === 0 ? 1 : 0)
  const openDanger = m.dogs.some((d) => d.defender === side && dist(d.pos, gate(side, n)) < 4)
  const point = board?.map.screen(gate(side, n))
  const warn =
    point &&
    board &&
    openDanger &&
    (point.x < 33 ||
      point.x > board.map.width - 33 ||
      point.y < 100 ||
      point.y > board.map.height - board.map.bottom)
  const alive = m.players.filter((x) => x.outAt === null).length
  const busy = m.phase === 'countdown'
  return (
    <div className={'hud ' + (tray ? 'shopping' : '') + (busy ? ' counting' : '')}>
      <div className="scoreboard">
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
          {!busy && <Announcement m={m} />}
          <button className="menu-btn" aria-label="Menu meczu" onClick={() => ui.set({ type: 'menu' })}>
            <Menu size={25} />
          </button>
        </div>
      </div>
      {warn && !tray && (
        <button className="danger enamel red" onClick={() => board.map.centre(gate(side, n), false)}>
          <TriangleAlert />
          Najazd!
        </button>
      )}
      {!code && !busy && !tray && p.pending === 0 && mode.type === 'normal' && (
        <Tutorial m={m} side={side} />
      )}
      {busy ? (
        <div className="countdown" aria-live="polite">
          <b key={Math.ceil(-m.tick / HZ)}>{Math.ceil(-m.tick / HZ)}</b>
          <span>Osiedle Słoneczne</span>
        </div>
      ) : null}
      {!tray && !busy && (
        <>
          <div className="deck">
            {p.outAt !== null ? (
              <div className="eliminated">
                <b>Twój spacer się skończył</b>
                <button onClick={() => ui.set({ type: 'players' })}>Zobacz wyniki</button>
              </div>
            ) : (
              <>
                {mode.type === 'aim' ? (
                  <button className="aim-note" onClick={ui.cancel}>
                    {ABILITIES[h.breed][mode.key].aim === 'direction'
                      ? 'Wskaż kierunek'
                      : 'Dotknij wroga'}
                    <X size={21} />
                  </button>
                ) : p.pending > 0 ? (
                  <button className="bonus-note enamel gold" onClick={() => ui.set({ type: 'perks' })}>
                    <Award />
                    Wybierz bonus ({p.pending})<ChevronUp size={18} />
                  </button>
                ) : null}
                <div className="deck-group">
                  <button
                    className="portrait"
                    aria-label="Centruj na psie"
                    onClick={() => {
                      ui.set(normal)
                      board?.map.centre(h.pos)
                    }}
                  >
                    <DogFace kind={h.breed} sz={52} />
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
                  <SkillButtons f={f} ui={ui} />
                </div>
                <div className="actions">
                  <button
                    className="enamel"
                    onClick={() => {
                      ui.set(normal)
                      ui.send({ type: 'recall' })
                    }}
                    data-recall
                    aria-label="Do budy"
                  >
                    <House />
                    <span>
                      {h.hp <= 0
                        ? Math.ceil((h.rest - m.tick) / HZ) + ' s'
                        : h.intent.type === 'recall'
                          ? 'Wracam…'
                          : 'Do budy'}
                    </span>
                  </button>
                  <button
                    className="enamel blue"
                    onClick={() => ui.set({ type: 'build', slot: null, kind: 'water' })}
                  >
                    <Hammer />
                    Budowa
                  </button>
                  <button className="enamel gold" onClick={() => ui.set({ type: 'attack' })}>
                    <Swords />
                    Atak
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
      {mode.type === 'build' || mode.type === 'tower' ? (
        <BuildTray ui={ui} f={f} />
      ) : mode.type === 'attack' ? (
        <AttackTray ui={ui} f={f} target={target} choose={choose} />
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
            <p>Doświadczenie {p.xp}/100</p>
            <p>{p.perks.map((k) => PERK_INFO[k][0]).join(' · ')}</p>
          </div>
          <SkillInfo breed={h.breed} />
        </Panel>
      )}
      {mode.type === 'players' && (
        <Panel title="Gracze" close={ui.cancel}>
          {m.players.map((j, i) => (
            <button
              className="person"
              disabled={j.outAt !== null}
              key={i}
              style={{ borderLeftColor: colours[i] }}
              onClick={() => {
                if (i !== side) choose(i)
                board?.map.centre(j.hero.pos, i === side)
                ui.cancel()
              }}
            >
              <Team side={i} />
              <b>
                {code && i === m.host && <Host />}
                {j.name}
                {i === side ? ' (ty)' : ''}
              </b>
              <span>
                {j.outAt !== null ? 'Poza grą' : f.connected[i] ? j.patience + ' ♥' : 'Łączy…'}
              </span>
            </button>
          ))}
          <p>Dotknij gracza, by przenieść kamerę. Wskazany rywal będzie też celem ataku.</p>
        </Panel>
      )}
    </div>
  )
}
