import type {
  CricketBattingRow,
  CricketBowlingRow,
  CricketInningsScore,
  CricketScoreboardData,
  TournamentMatch,
} from '@/services/api/tournamentApi'

const emptyBatsman = (): CricketBattingRow => ({
  name: '',
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  dismissal: 'not out',
})

const emptyBowler = (): CricketBowlingRow => ({
  name: '',
  overs: 0,
  maidens: 0,
  runs: 0,
  wickets: 0,
})

const emptyExtras = () => ({
  total: 0,
  wides: 0,
  noballs: 0,
  byes: 0,
  legbyes: 0,
})

function emptyInnings(
  number: 1 | 2,
  battingTeamId: number,
  bowlingTeamId: number,
): CricketInningsScore {
  return {
    number,
    batting_team_id: battingTeamId,
    bowling_team_id: bowlingTeamId,
    runs: 0,
    wickets: 0,
    overs: 0,
    status: 'NOT_STARTED',
    extras: emptyExtras(),
    batting: [emptyBatsman(), emptyBatsman()],
    bowling: [emptyBowler(), emptyBowler()],
    fall_of_wickets: [],
  }
}

export function isCricketScoreboard(data: TournamentMatch['score_data']): data is CricketScoreboardData {
  return Boolean(data && data.sport === 'cricket' && Array.isArray((data as CricketScoreboardData).innings))
}

/** Build a cricket scoreboard from full score_data or flat team totals. */
export function scoreboardFromMatch(match: TournamentMatch): CricketScoreboardData {
  if (isCricketScoreboard(match.score_data) && match.score_data.innings.length > 0) {
    return {
      sport: 'cricket',
      innings: match.score_data.innings.map((inn) => ({
        ...emptyInnings(inn.number, inn.batting_team_id, inn.bowling_team_id),
        ...inn,
        extras: { ...emptyExtras(), ...inn.extras },
        batting: inn.batting?.length ? inn.batting.map((b) => ({ ...emptyBatsman(), ...b })) : [emptyBatsman()],
        bowling: inn.bowling?.length ? inn.bowling.map((b) => ({ ...emptyBowler(), ...b })) : [emptyBowler()],
        fall_of_wickets: inn.fall_of_wickets ?? [],
      })),
      live: match.score_data.live ?? null,
    }
  }

  const inn1 = emptyInnings(1, match.team1_id, match.team2_id)
  const inn2 = emptyInnings(2, match.team2_id, match.team1_id)

  if (match.team1_runs != null) {
    inn1.runs = match.team1_runs
    inn1.wickets = match.team1_wickets ?? 0
    inn1.overs = match.team1_overs ?? 0
    inn1.status = match.status === 'SCHEDULED' ? 'NOT_STARTED' : 'COMPLETED'
  }
  if (match.team2_runs != null) {
    inn2.runs = match.team2_runs
    inn2.wickets = match.team2_wickets ?? 0
    inn2.overs = match.team2_overs ?? 0
    inn2.status = match.status === 'COMPLETED' ? 'COMPLETED' : match.status === 'LIVE' ? 'IN_PROGRESS' : 'NOT_STARTED'
  }

  return {
    sport: 'cricket',
    innings: [inn1, inn2],
    live:
      match.status === 'LIVE'
        ? {
            batting_team_id: match.team2_runs != null ? match.team2_id : match.team1_id,
            current_innings: match.team2_runs != null ? 2 : 1,
          }
        : null,
  }
}

export function formatInningsScore(inn: CricketInningsScore): string {
  if (inn.status === 'NOT_STARTED' && inn.runs === 0 && inn.wickets === 0) return '—'
  return `${inn.runs}/${inn.wickets} (${inn.overs} ov)`
}

export function strikeRate(runs: number, balls: number): string {
  if (!balls) return '—'
  return ((runs / balls) * 100).toFixed(1)
}

export function economy(runs: number, overs: number): string {
  if (!overs) return '—'
  const whole = Math.floor(overs)
  const balls = Math.round((overs - whole) * 10)
  const totalBalls = whole * 6 + balls
  if (!totalBalls) return '—'
  return ((runs * 6) / totalBalls).toFixed(2)
}
