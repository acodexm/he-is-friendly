import { ChevronRight, PawPrint, UsersRound, UserRound } from 'lucide-react'
import type { Command, Frame, Lineup, Match } from '@friendly/protocol'
import { botLineup, lineupName, numTeams, teamScore } from '@friendly/sim'
import { Team } from './Art'
import { colours } from '../scene/dog'
import '../teams.css'

export const teamNames = ['Łapki', 'Kostki', 'Fioletowi', 'Złoci', 'Zieloni']
const formats: Lineup[] = [
  { size: 2, slots: 4 },
  { size: 3, slots: 6 },
  { size: 4, slots: 8 },
  { size: 5, slots: 10 },
  { size: 2, slots: 6 },
  { size: 3, slots: 9 },
  { size: 2, slots: 8 },
  { size: 2, slots: 10 },
]

export function botLabel(n: number) {
  return n === 1 ? '1 bot' : n + (n > 1 && n < 5 ? ' boty' : ' botów')
}
export function FormatButton({ frame: { match: m, side }, open }: { frame: Frame; open: () => void }) {
  const teams = m.lineup.size > 1
  const bots = Math.max(0, m.lineup.slots - m.players.length)
  return (
    <button className="game-format" aria-label="Tryb i drużyny" onClick={open}>
      <UsersRound size={20} strokeWidth={2.6} />
      <span>{teams ? lineupName(m.lineup) : bots ? botLabel(bots) : 'Każdy na każdego'}</span>
      {teams ? (
        <b>
          <Team side={m.players[side].team} />
          {teamNames[m.players[side].team]}
        </b>
      ) : (
        <b>Tryb i drużyny</b>
      )}
      <ChevronRight size={19} strokeWidth={3} />
    </button>
  )
}

export function TeamTitle({ m, team, own }: { m: Match; team: number; own: number }) {
  return (
    <div className="squad-title" style={{ borderColor: colours[team] }}>
      <Team side={team} />
      <b>
        {teamNames[team]}
        {team === own ? ' · twoja drużyna' : ''}
      </b>
      <strong>{teamScore(m, team)} ♥</strong>
    </div>
  )
}

export function LineupOptions({
  frame: { match: m, side },
  online,
  send,
}: {
  frame: Frame
  online: boolean
  send: (cmd: Command) => void
}) {
  const host = side === m.host
  const { slots, size } = m.lineup
  const count = m.players.length
  const options = formats.filter((f) => f.slots <= m.capacity && f.slots >= count)
  const teams = Array.from({ length: numTeams(m.lineup) }, (_, i) => i)
  const dogs = botLineup(m)
  const squad = m.players[side].team
  const format = (lineup: Lineup) => send({ type: 'format', lineup })
  const join = (player: number, team: number) => send({ type: 'team', player, team })
  return (
    <div className="lineup-options">
      {host ? (
        <>
          <div className="game-types">
            <button
              aria-pressed={size === 1}
              onClick={() => size > 1 && format({ slots: online ? 0 : 2, size: 1 })}
            >
              <UserRound size={20} />
              Każdy na każdego
            </button>
            <button
              aria-pressed={size > 1}
              disabled={!options.length}
              onClick={() => size === 1 && format(options[0])}
            >
              <UsersRound size={21} />
              Drużyny
            </button>
          </div>
          {!options.length && (
            <p>Do gry drużynowej potrzeba co najmniej czterech miejsc i równych składów.</p>
          )}
          {size === 1 ? (
            online ? (
              <label className="bot-count">
                Wolne miejsca
                <select
                  aria-label="Wolne miejsca"
                  value={slots}
                  onChange={(e) => format({ slots: Number(e.target.value), size: 1 })}
                >
                  <option value="0">Bez botów</option>
                  {Array.from(
                    { length: m.capacity - Math.max(2, count) + 1 },
                    (_, i) => i + Math.max(2, count),
                  ).map((n) => (
                    <option value={n} key={n}>
                      Uzupełnij do {n}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="bot-picker">
                <h3>Ilu przeciwników?</h3>
                <div className="bot-values" aria-label="Liczba botów">
                  {Array.from({ length: m.capacity - 1 }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      aria-label={botLabel(n)}
                      aria-pressed={slots === n + 1}
                      onClick={() => format({ slots: n + 1, size: 1 })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="formation-grid">
              {options.map((f) => (
                <button
                  key={lineupName(f)}
                  className={numTeams(f) > 2 ? 'many-teams' : ''}
                  aria-pressed={f.size === size && f.slots === slots}
                  onClick={() => format(f)}
                >
                  {lineupName(f)}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <h3>{lineupName(m.lineup)}</h3>
      )}
      {size > 1 ? (
        <>
          <div className={count === 1 ? 'rosters one-human' : 'rosters'}>
            {teams.map((team) => {
              const players = m.players.filter((p) => p.team === team)
              const friends = dogs.filter((p) => p.team === team)
              return (
                <section
                  className={'squad' + (team === squad ? ' mine' : '')}
                  key={team}
                  style={{ borderLeftColor: colours[team] }}
                  aria-label={teamNames[team]}
                >
                  <div className="squad-heading">
                    <Team side={team} />
                    <b>{teamNames[team]}</b>
                    {team === squad ? (
                      <span>Twoja drużyna</span>
                    ) : (
                      <button
                        aria-label={'Dołącz do drużyny ' + teamNames[team]}
                        disabled={players.length === size && !host}
                        onClick={() => join(side, team)}
                      >
                        {players.length === size ? (host ? 'Zamień' : 'Pełna') : 'Dołącz'}
                      </button>
                    )}
                  </div>
                  {players.map((p) => (
                    <div
                      className="squad-member"
                      data-self={side === p.hero.id ? 'yes' : undefined}
                      key={p.hero.id}
                    >
                      <UserRound size={16} />
                      <b>
                        {p.name}
                        {side === p.hero.id ? ' (ty)' : ''}
                      </b>
                      {host && side !== p.hero.id && (
                        <select
                          aria-label={'Drużyna gracza ' + p.name}
                          value={team}
                          onChange={(e) => join(p.hero.id, Number(e.target.value))}
                        >
                          {teams.map((i) => (
                            <option key={i} value={i}>
                              {teamNames[i]}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                  {friends.length > 0 && (
                    <div className="squad-member cpu">
                      <PawPrint size={16} />
                      <span>
                        {friends.map((p) => p.name.split(' •')[0]).join(', ')} ·{' '}
                        {botLabel(friends.length)}
                      </span>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
          <p>
            Wspólnie zajmujecie park i otwieracie furtki. Na koniec liczy się suma cierpliwości waszych
            właścicieli.
          </p>
        </>
      ) : (
        <p className="lineup-summary">
          {slots ? (
            <>
              {slots === 2
                ? 'Pojedynek'
                : slots < 5
                  ? slots + ' psy na spacerze'
                  : slots + ' psów na spacerze'}{' '}
              · {botLabel(dogs.length)}. Każdy gra dla siebie.
            </>
          ) : (
            'Tylko gracze z linku. Każdy gra dla siebie.'
          )}
        </p>
      )}
      {online && (
        <p>
          {!host ? 'Tryb wybiera gospodarz. ' : ''}
          {slots ? 'Przy starcie boty zajmą wolne miejsca.' : 'Potrzeba co najmniej dwóch graczy.'}{' '}
          {host &&
            m.players.some((p) => p.ready) &&
            'Po zmianie trybu gracze ponownie potwierdzają gotowość.'}
        </p>
      )}
    </div>
  )
}
