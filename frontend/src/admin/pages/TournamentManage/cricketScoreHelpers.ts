import type {
  CricketBattingRow,
  CricketBowlingRow,
  CricketInningsScore,
  CricketScoreboardData,
  MatchInput,
  TournamentMatch,
} from '@/services/api/tournamentApi'

export {
  formatInningsScore,
  isCricketScoreboard,
  scoreboardFromMatch,
} from '@/utils/cricketScoreboard'

export const emptyBatsman = (): CricketBattingRow => ({
  name: '',
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  dismissal: 'not out',
})

export const emptyBowler = (): CricketBowlingRow => ({
  name: '',
  overs: 0,
  maidens: 0,
  runs: 0,
  wickets: 0,
})

export const emptyExtras = () => ({
  total: 0,
  wides: 0,
  noballs: 0,
  byes: 0,
  legbyes: 0,
})

export function emptyInnings(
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

/** Map scoreboard totals onto flat match columns used by points/public views. */
export function matchPayloadFromScoreboard(
  match: TournamentMatch,
  board: CricketScoreboardData,
  status: TournamentMatch['status'],
  result: TournamentMatch['result'],
  summary: string | null,
): MatchInput {
  const byTeam = (teamId: number) => board.innings.find((i) => i.batting_team_id === teamId)

  const t1 = byTeam(match.team1_id)
  const t2 = byTeam(match.team2_id)

  return {
    team1_id: match.team1_id,
    team2_id: match.team2_id,
    match_date: match.match_date,
    match_time: match.match_time,
    venue: match.venue,
    stage: match.stage,
    status,
    result,
    team1_runs: t1 && (t1.status !== 'NOT_STARTED' || status !== 'SCHEDULED') ? t1.runs : null,
    team1_wickets: t1 && (t1.status !== 'NOT_STARTED' || status !== 'SCHEDULED') ? t1.wickets : null,
    team1_overs: t1 && (t1.status !== 'NOT_STARTED' || status !== 'SCHEDULED') ? t1.overs : null,
    team2_runs: t2 && (t2.status !== 'NOT_STARTED' || status !== 'SCHEDULED') ? t2.runs : null,
    team2_wickets: t2 && (t2.status !== 'NOT_STARTED' || status !== 'SCHEDULED') ? t2.wickets : null,
    team2_overs: t2 && (t2.status !== 'NOT_STARTED' || status !== 'SCHEDULED') ? t2.overs : null,
    team1_points: null,
    team2_points: null,
    score_data: board,
    summary,
  }
}
