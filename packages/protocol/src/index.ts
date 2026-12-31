import { z } from 'zod'

// The wire representation is also the portable, serializable simulation snapshot.
export const MAX_PLAYERS = 10
export const VERSION = 4 as const
export const SIDES = [0, 1] as const
export const BREEDS = ['lab', 'chi', 'husky'] as const
export const TRAITS = ['foodie', 'aggressive', 'timid', 'sleepy', 'homebody', 'thief'] as const
export const PRANKS = ['dig', 'sausage', 'bark'] as const
export const DEFENCES = ['poop', 'ball', 'water', 'cat', 'granny'] as const
export const PLACES = ['tree', 'lamp', 'hydrant', 'statue'] as const
export const EVENTS = ['rain', 'grill', 'squirrel'] as const
export const SKILLS = ['q', 'w', 'r'] as const
export const PERKS = [
  'zoom',
  'tank',
  'energy',
  'skin',
  'teeth',
  'fetch',
  'fit',
  'nap',
  'fastMark',
  'portion',
  'green',
  'plumber',
  'handy',
  'sale',
  'slipper',
  'wet',
  'freshBall',
  'sip',
  'nimble',
  'lastBite',
] as const
export type Side = number
export type Breed = (typeof BREEDS)[number]
export type Trait = (typeof TRAITS)[number]
export type Prank = (typeof PRANKS)[number]
export type Defence = (typeof DEFENCES)[number]
export type PlaceKind = (typeof PLACES)[number]
export type ParkEvent = (typeof EVENTS)[number]
export type Skill = (typeof SKILLS)[number]
export type Perk = (typeof PERKS)[number]

const side = z
  .int()
  .min(0)
  .max(MAX_PLAYERS - 1)
const capacity = z.int().min(2).max(MAX_PLAYERS)
const lineup = z.strictObject({
  // Zero keeps an open lobby for humans only. Otherwise dogs fill the
  // remaining slots on start. A team size of one is free-for-all.
  slots: z.union([z.literal(0), capacity]),
  size: z.int().min(1).max(5),
})
export type Lineup = z.infer<typeof lineup>
const number = z.number()
const int = z.int()
const id = int.nonnegative()
const point = z.strictObject({ x: number.min(-16).max(16), y: number.min(-16).max(16) })
const tile = point
const breed = z.enum(BREEDS),
  trait = z.enum(TRAITS),
  defence = z.enum(DEFENCES)
const perk = z.enum(PERKS),
  prank = z.enum(PRANKS),
  event = z.enum(EVENTS)
export const roomCode = z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/)
export const nick = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u)
export const joinSchema = z.strictObject({
  v: z.literal(VERSION),
  name: nick,
  capacity: capacity.optional(),
  ticket: z.uuid().optional(),
  reopen: roomCode.optional(),
})
export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ready'), breed, trait }),
  z.strictObject({ type: z.literal('start') }),
  z.strictObject({ type: z.literal('format'), lineup }),
  z.strictObject({ type: z.literal('team'), player: side, team: side }),
  z.strictObject({ type: z.literal('rename'), name: nick }),
  z.strictObject({ type: z.literal('restore') }),
  z.strictObject({ type: z.literal('fresh') }),
  z.strictObject({ type: z.literal('move'), to: point }),
  z.strictObject({ type: z.literal('attack'), target: id }),
  z.strictObject({
    type: z.literal('interact'),
    target: z.union([id, z.literal('bowl'), z.literal('fountain')]),
    fountainSide: side.optional(),
  }),
  z.strictObject({
    type: z.literal('skill'),
    key: z.enum(SKILLS),
    target: id.optional(),
    to: point.optional(),
  }),
  z.strictObject({ type: z.literal('build'), at: tile, kind: defence }),
  z.strictObject({ type: z.literal('upgrade'), id }),
  z.strictObject({ type: z.literal('sell'), id }),
  z.strictObject({ type: z.literal('steer'), direction: point }),
  z.strictObject({ type: z.literal('drop') }),
  z.strictObject({ type: z.literal('prank'), kind: prank, target: side }),
  z.strictObject({ type: z.literal('perk'), perk }),
  z.strictObject({ type: z.literal('recall') }),
  z.strictObject({ type: z.literal('rematch') }),
])
export const packetSchema = z.strictObject({
  v: z.literal(VERSION),
  round: id,
  seq: int.positive(),
  cmd: commandSchema,
})
export type Packet = z.infer<typeof packetSchema>
export type Command = z.infer<typeof commandSchema>
export type Point = z.infer<typeof point>

export const ERRORS = {
  malformed: 'Nieprawidłowe polecenie.',
  duplicate: 'To polecenie już wykonano.',
  round: 'To polecenie dotyczy poprzedniego meczu.',
  phase: 'Teraz nie możesz tego zrobić.',
  wait: 'Potrzeba co najmniej dwóch gotowych graczy.',
  host: 'To może zrobić tylko gospodarz.',
  format: 'Ten skład nie mieści się w pokoju.',
  teamFull: 'Ta drużyna jest pełna. Gospodarz może zamienić graczy miejscami.',
  eliminated: 'Twój właściciel skończył spacer.',
  closed: 'Poczekaj na koniec odliczania.',
  territory: 'Najpierw oznacz w parku drzewo, hydrant lub pomnik.',
  enemyYard: 'Oznacz latarnię przed tą furtką.',
  protected: 'Właściciel pilnuje furtki. Wróć za chwilę.',
  cooldown: 'Jeszcze chwila do następnej kupy.',
  money: 'Masz za mało smaczków.',
  limit: 'Masz już trzy obrony. Sprzedaj jedną, żeby ją przenieść.',
  trait: 'Wybierz jedną z wylosowanych cech.',
  perk: 'Wybierz jeden z dostępnych bonusów.',
  invalid: 'Wybierz wolną trawę w ogrodzie lub przy swoim znaku w parku.',
  occupied: 'To pole jest już zajęte.',
  dog: 'Na tym polu stoi pies.',
  blocked: 'Przejście jest zablokowane.',
  trapped: 'Zostaw psom przejście.',
  notYours: 'To nie twoja obrona.',
  max: 'Obiekt jest już ulepszony.',
  empty: 'Za mało w pęcherzu. Napij się wody.',
  mine: 'Ten punkt już jest po twojej stronie.',
  rest: 'Twój pies odpoczywa.',
  stun: 'Twój pies jest chwilowo unieruchomiony.',
  skill: 'Zdolność jeszcze się odnawia.',
  level: 'Zdolność specjalna od poziomu 6.',
  energy: 'Za mało energii.',
  range: 'Cel poza zasięgiem.',
  target: 'Wskaż prawidłowy cel.',
  busy: 'Zwolnij na chwilę.',
  away: 'Rywal opuścił pokój.',
} as const
export type Reason = keyof typeof ERRORS
export const rejectionSchema = z.strictObject({
  v: z.literal(VERSION),
  seq: id,
  reason: z.enum(Object.keys(ERRORS) as [Reason, ...Reason[]]),
})
const intent = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('idle') }),
  z.strictObject({ type: z.literal('steer'), direction: point, until: int }),
  z.strictObject({ type: z.literal('prank'), kind: prank, target: side }),
  z.strictObject({ type: z.literal('move'), to: point }),
  z.strictObject({ type: z.literal('attack'), target: id }),
  z.strictObject({ type: z.literal('mark'), target: id }),
  z.strictObject({
    type: z.literal('drink'),
    target: z.enum(['bowl', 'fountain']),
    fountainSide: side.optional(),
  }),
  z.strictObject({ type: z.literal('recall') }),
])
const statuses = {
  hp: number,
  maxHp: number.positive(),
  pos: point,
  stun: int,
  slow: int,
  slowFactor: number,
  hit: int,
}
const hero = z.strictObject({
  ...statuses,
  id: side,
  breed,
  trait,
  energy: number,
  energyMax: number,
  bladder: number,
  bladderMax: number,
  intent,
  focus: id,
  path: z.array(point),
  rest: int,
  attackAt: int,
  invulnerable: int,
  ultimate: int,
  shield: number,
  readyAt: z.strictObject({ q: int, w: int, r: int }),
  facing: number,
  attacked: int,
  dropAt: int,
  immune: int,
})
const tower = z.strictObject({
  id,
  side,
  kind: defence,
  pos: tile,
  up: z.boolean(),
  uses: id,
  triggeredBy: id.optional(),
  expires: int.optional(),
  spent: id,
  readyAt: int,
  off: int,
})
const place = z.strictObject({
  id,
  kind: z.enum(PLACES),
  pos: point,
  owner: side.nullable(),
  gateOf: side.optional(),
  takenAt: int.optional(),
  xpAt: z.array(int).max(MAX_PLAYERS),
})
const player = z.strictObject({
  name: nick,
  seq: id,
  bot: z.boolean(),
  team: side,
  ready: z.boolean(),
  rematch: z.boolean(),
  left: z.boolean(),
  outAt: int.nullable(),
  hero,
  patience: id,
  coins: id,
  earned: id,
  guardedUntil: int,
  lastRaid: int,
  raids: id,
  level: int.min(1).max(15),
  xp: id,
  perks: z.array(perk),
  choices: z.array(perk),
  pending: id,
  biteUsed: z.boolean(),
  catUntil: int,
  catAt: int,
  marks: id,
})
const boss = z.strictObject({
  id: z.literal(MAX_PLAYERS),
  pos: point,
  hp: number,
  maxHp: number,
  hit: int,
  stun: int,
  slow: int,
  slowFactor: number,
  damage: z.array(number).max(MAX_PLAYERS),
  lastHit: z.array(int).max(MAX_PLAYERS),
  attackAt: int,
  target: side.nullable(),
})
const effect = z.strictObject({
  id,
  tick: int,
  kind: z.enum([
    'bite',
    'mark',
    'drink',
    'return',
    'ball',
    'spray',
    'stun',
    'slipper',
    'poop',
    'evict',
    'dig',
    'sausage',
    'bark',
    'heal',
    'raid',
    'level',
    'flee',
    'howl',
    'dash',
    'shield',
    'freeze',
    'treat',
    'boss',
    'revive',
    'build',
    'bonus',
  ]),
  from: point,
  to: point,
  side: side.nullable(),
  value: number,
})
const park = z.strictObject({
  kind: event,
  start: int,
  end: int,
  food: z.array(point),
  animal: point.nullable(),
})
const result = z.strictObject({
  winner: side.nullable(),
  reason: z.enum(['patience', 'time', 'forfeit']),
})
export const matchSchema = z.strictObject({
  v: z.literal(VERSION),
  seed: id,
  random: id,
  round: id,
  tick: int,
  phase: z.enum(['select', 'countdown', 'prep', 'game', 'extra', 'result']),
  capacity,
  lineup,
  host: side,
  players: z.array(player).min(1).max(MAX_PLAYERS),
  traits: z.array(trait).length(3),
  places: z.array(place),
  towers: z.array(tower),
  nextId: id,
  effects: z.array(effect),
  nextEffect: id,
  events: z.array(event),
  park: park.nullable(),
  boss: boss.nullable(),
  result: result.nullable(),
})
export const frameSchema = z
  .strictObject({
    rev: id,
    saved: z.strictObject({ tick: int, players: id, available: z.boolean() }).nullable(),
    waiting: z.boolean(),
    v: z.literal(VERSION),
    side,
    connected: z.array(z.boolean()).max(MAX_PLAYERS),
    departed: z.array(z.boolean()).max(MAX_PLAYERS),
    match: matchSchema,
  })
  .refine(
    (f) =>
      f.side < f.match.players.length &&
      f.connected.length === f.match.players.length &&
      f.departed.length === f.match.players.length &&
      f.match.players.length <= f.match.capacity &&
      f.match.lineup.slots <= f.match.capacity &&
      (!f.match.lineup.slots || f.match.players.length <= f.match.lineup.slots) &&
      f.match.players.every((p, i) => p.hero.id === i),
  )
export type Frame = z.infer<typeof frameSchema>
export type Match = z.infer<typeof matchSchema>
export type Hero = z.infer<typeof hero>
export type Player = z.infer<typeof player>
export type Tower = z.infer<typeof tower>
export type Place = z.infer<typeof place>
export type Boss = z.infer<typeof boss>
export type Effect = z.infer<typeof effect>
export type Intent = z.infer<typeof intent>
export type Fighter = Hero | Boss
export type Outcome = z.infer<typeof result>

export const deltaSchema = z.strictObject({
  v: z.literal(VERSION),
  rev: id,
  tick: int,
  round: id,
  changes: z.array(z.strictObject({ tick: int, side, packet: packetSchema })).max(128),
  connected: z.array(z.boolean()).max(MAX_PLAYERS),
})
export type Delta = z.infer<typeof deltaSchema>
export type Change = Delta['changes'][number]

// Same-origin serverless transport. A code is public, credentials travel only
// in the encrypted request body. They are never part of Frame or Delta.
const identity = z.strictObject({ code: roomCode, token: z.uuid() })
export const siteRequest = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('create'), v: z.literal(VERSION), capacity, name: nick }),
  z.strictObject({
    type: z.literal('join'),
    v: z.literal(VERSION),
    code: roomCode,
    name: nick,
    token: z.uuid().optional(),
  }),
  identity.extend({ type: z.literal('exit'), v: z.literal(VERSION) }),
  identity.extend({
    type: z.literal('pulse'),
    v: z.literal(VERSION),
    rev: int.min(-1),
    round: id,
    tick: int,
    packets: z.array(packetSchema).max(10),
  }),
])
export const siteResponse = z.strictObject({
  code: roomCode,
  token: z.uuid().optional(),
  frame: frameSchema.optional(),
  delta: deltaSchema.optional(),
  rejected: z.array(rejectionSchema),
})
export type SiteRequest = z.infer<typeof siteRequest>
export type SiteResponse = z.infer<typeof siteResponse>
