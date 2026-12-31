import { z } from 'zod'

// The wire representation is also the portable, serializable simulation snapshot.
export const VERSION = 1 as const
export const SIDES = [0, 1] as const
export const BREEDS = ['lab', 'chi', 'husky'] as const
export const TRAITS = ['foodie', 'aggressive', 'timid', 'sleepy', 'homebody', 'thief'] as const
export const RECRUITS = ['puppy', 'york', 'lab', 'husky', 'bulldog'] as const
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
  'pack',
  'race',
  'lastBite',
] as const
export type Side = (typeof SIDES)[number]
export type Breed = (typeof BREEDS)[number]
export type Trait = (typeof TRAITS)[number]
export type Recruit = (typeof RECRUITS)[number]
export type Defence = (typeof DEFENCES)[number]
export type PlaceKind = (typeof PLACES)[number]
export type ParkEvent = (typeof EVENTS)[number]
export type Skill = (typeof SKILLS)[number]
export type Perk = (typeof PERKS)[number]

const side = z.union([z.literal(0), z.literal(1)])
const number = z.number()
const int = z.int()
const id = int.nonnegative()
const point = z.strictObject({ x: number.min(-6).max(6), y: number.min(-14).max(14) })
const tile = z.strictObject({ x: int.min(-6).max(6), y: int.min(-14).max(14) })
const breed = z.enum(BREEDS),
  trait = z.enum(TRAITS),
  defence = z.enum(DEFENCES)
const perk = z.enum(PERKS),
  recruit = z.enum(RECRUITS),
  event = z.enum(EVENTS)
export const roomCode = z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/)
export const nick = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u)
export const joinSchema = z.strictObject({ v: z.literal(VERSION), name: nick })
export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ready'), breed, trait }),
  z.strictObject({ type: z.literal('move'), to: point }),
  z.strictObject({ type: z.literal('attack'), target: id }),
  z.strictObject({
    type: z.literal('interact'),
    target: z.union([id, z.literal('bowl'), z.literal('fountain')]),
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
  z.strictObject({ type: z.literal('send'), kind: recruit }),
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
  wait: 'Poczekaj na drugiego gracza.',
  closed: 'Brama otworzy się o 0:30.',
  enemyYard: 'Do ogrodu sąsiada mogą wejść tylko rekruci.',
  money: 'Masz za mało smaczków.',
  limit: 'Na trasie jest już 30 twoich psów.',
  trait: 'Wybierz jedną z wylosowanych cech.',
  perk: 'Wybierz jeden z dostępnych bonusów.',
  invalid: 'Wybierz pole we własnym ogrodzie.',
  occupied: 'To pole jest już zajęte.',
  dog: 'Na tym polu stoi pies.',
  blocked: 'Zostaw przejście do leżaka.',
  trapped: 'Ta budowa uwięziłaby psa.',
  notYours: 'To nie twoja obrona.',
  max: 'Obiekt jest już ulepszony.',
  empty: 'Za mało w pęcherzu. Napij się wody.',
  mine: 'Ten obiekt już należy do ciebie.',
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
  z.strictObject({ type: z.literal('move'), to: point }),
  z.strictObject({ type: z.literal('attack'), target: id }),
  z.strictObject({ type: z.literal('mark'), target: id }),
  z.strictObject({ type: z.literal('drink'), target: z.enum(['bowl', 'fountain']) }),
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
})
const dog = z.strictObject({
  ...statuses,
  id,
  kind: recruit,
  defender: side,
  neutral: z.boolean(),
  speed: number,
  yard: z.boolean(),
  path: z.array(point),
  immune: int,
  lure: int,
  lurePath: z.array(point),
  used: z.boolean(),
  squirrel: int,
  distraction: int,
})
const tower = z.strictObject({
  id,
  side,
  kind: defence,
  pos: tile,
  up: z.boolean(),
  uses: id,
  spent: id,
  readyAt: int,
  off: int,
})
const place = z.strictObject({
  id,
  kind: z.enum(PLACES),
  pos: point,
  owner: side.nullable(),
  xpAt: z.tuple([int, int]),
})
const player = z.strictObject({
  name: nick,
  seq: id,
  bot: z.boolean(),
  ready: z.boolean(),
  rematch: z.boolean(),
  hero,
  patience: id,
  coins: id,
  earned: id,
  income: id,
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
  puppies: id,
  sprinklers: id,
})
const boss = z.strictObject({
  id: z.literal(2),
  pos: point,
  hp: number,
  maxHp: number,
  hit: int,
  stun: int,
  slow: int,
  slowFactor: number,
  damage: z.tuple([number, number]),
  lastHit: z.tuple([int, int]),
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
    'disable',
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
  players: z.tuple([player, player]),
  traits: z.array(trait).length(3),
  places: z.array(place),
  dogs: z.array(dog),
  towers: z.array(tower),
  nextId: id,
  effects: z.array(effect),
  nextEffect: id,
  events: z.array(event),
  park: park.nullable(),
  boss: boss.nullable(),
  result: result.nullable(),
})
export const frameSchema = z.strictObject({
  v: z.literal(VERSION),
  side,
  connected: z.tuple([z.boolean(), z.boolean()]),
  departed: z.tuple([z.boolean(), z.boolean()]),
  match: matchSchema,
})
export type Frame = z.infer<typeof frameSchema>
export type Match = z.infer<typeof matchSchema>
export type Hero = z.infer<typeof hero>
export type Player = z.infer<typeof player>
export type Dog = z.infer<typeof dog>
export type Tower = z.infer<typeof tower>
export type Place = z.infer<typeof place>
export type Boss = z.infer<typeof boss>
export type Effect = z.infer<typeof effect>
export type Intent = z.infer<typeof intent>
export type Fighter = Hero | Dog | Boss
export type Outcome = z.infer<typeof result>
