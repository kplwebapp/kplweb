import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Accordion, Alert, Badge, Container, Spinner, Table } from 'react-bootstrap'
import PageShell from '@/components/common/PageShell'
import TeamBadge from '@/components/tournament/TeamBadge'
import { CRICKET_CATEGORY_SLUG } from '@/constants/cricketSkills'
import { activitiesApi } from '@/services/api/activitiesApi'
import {
  STAGE_LABELS,
  tournamentPublicApi,
  type CricketInningsScore,
  type TournamentMatch,
  type TournamentTeam,
} from '@/services/api/tournamentApi'
import {
  economy,
  formatInningsScore,
  scoreboardFromMatch,
  strikeRate,
} from '@/utils/cricketScoreboard'
import { MATCH_STATUS_BADGE, matchStatusLabel, matchWhenText } from './matchDisplay'
import './TournamentScores.scss'

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'not-cricket'; title: string }
  | {
      status: 'ready'
      title: string
      match: TournamentMatch
      teamsById: Map<number, TournamentTeam>
    }

function teamLogo(teamsById: Map<number, TournamentTeam>, teamId: number) {
  return teamsById.get(teamId)?.team_logo ?? null
}

function InningsTables({ innings }: { innings: CricketInningsScore }) {
  const batters = innings.batting.filter((row) => row.name.trim())
  const bowlers = innings.bowling.filter((row) => row.name.trim())
  const notStarted = innings.status === 'NOT_STARTED' && innings.runs === 0 && batters.length === 0

  if (notStarted) {
    return <p className="text-muted mb-0">Scorecard not available yet for this innings.</p>
  }

  return (
    <div className="d-grid gap-3">
      <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2">
        <span className="tournament-scores__innings-total">{formatInningsScore(innings)}</span>
        {innings.status === 'IN_PROGRESS' && <Badge bg="danger">In progress</Badge>}
      </div>

      <div>
        <h3 className="h6 mb-2">Batting</h3>
        {batters.length === 0 ? (
          <p className="text-muted small mb-0">No batting details recorded yet.</p>
        ) : (
          <Table responsive size="sm" className="tournament-scores__table bg-white rounded">
            <thead>
              <tr>
                <th>Batter</th>
                <th>Dismissal</th>
                <th className="text-end">R</th>
                <th className="text-end">B</th>
                <th className="text-end">4s</th>
                <th className="text-end">6s</th>
                <th className="text-end">SR</th>
              </tr>
            </thead>
            <tbody>
              {batters.map((row, index) => (
                <tr key={`${row.name}-${index}`}>
                  <td className="fw-semibold">{row.name}</td>
                  <td className="text-muted">{row.dismissal || '—'}</td>
                  <td className="text-end">{row.runs}</td>
                  <td className="text-end">{row.balls}</td>
                  <td className="text-end">{row.fours}</td>
                  <td className="text-end">{row.sixes}</td>
                  <td className="text-end">{strikeRate(row.runs, row.balls)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2} className="fw-semibold">Extras</td>
                <td className="text-end fw-semibold" colSpan={5}>
                  {innings.extras.total}
                  <span className="text-muted fw-normal ms-1">
                    (wd {innings.extras.wides}, nb {innings.extras.noballs}, b {innings.extras.byes}, lb{' '}
                    {innings.extras.legbyes})
                  </span>
                </td>
              </tr>
              <tr>
                <td colSpan={2} className="fw-semibold">Total</td>
                <td className="text-end fw-semibold" colSpan={5}>
                  {innings.runs}/{innings.wickets} ({innings.overs} ov)
                </td>
              </tr>
            </tbody>
          </Table>
        )}
      </div>

      <div>
        <h3 className="h6 mb-2">Bowling</h3>
        {bowlers.length === 0 ? (
          <p className="text-muted small mb-0">No bowling details recorded yet.</p>
        ) : (
          <Table responsive size="sm" className="tournament-scores__table bg-white rounded">
            <thead>
              <tr>
                <th>Bowler</th>
                <th className="text-end">O</th>
                <th className="text-end">M</th>
                <th className="text-end">R</th>
                <th className="text-end">W</th>
                <th className="text-end">Econ</th>
              </tr>
            </thead>
            <tbody>
              {bowlers.map((row, index) => (
                <tr key={`${row.name}-${index}`}>
                  <td className="fw-semibold">{row.name}</td>
                  <td className="text-end">{row.overs}</td>
                  <td className="text-end">{row.maidens}</td>
                  <td className="text-end">{row.runs}</td>
                  <td className="text-end">{row.wickets}</td>
                  <td className="text-end">{economy(row.runs, row.overs)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      {innings.fall_of_wickets.length > 0 && (
        <p className="small mb-0">
          <span className="fw-semibold">Fall of wickets:</span>{' '}
          <span className="text-muted">{innings.fall_of_wickets.join(', ')}</span>
        </p>
      )}
    </div>
  )
}

export default function MatchScorecard() {
  const { slug = '', matchId = '' } = useParams()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })

    Promise.all([activitiesApi.getBySlug(slug), tournamentPublicApi.getDetails(slug)])
      .then(([activityRes, detailsRes]) => {
        if (cancelled) return
        const activity = activityRes.data
        if (!activity || activity.kind !== 'TOURNAMENT') {
          setState({ status: 'missing' })
          return
        }
        const sport = (detailsRes.data.category_slug ?? activity.category_slug ?? '').toLowerCase()
        if (sport !== CRICKET_CATEGORY_SLUG) {
          setState({ status: 'not-cricket', title: activity.title })
          return
        }
        const id = Number(matchId)
        const match = detailsRes.data.matches.find((m) => m.match_id === id)
        if (!match) {
          setState({ status: 'missing' })
          return
        }
        setState({
          status: 'ready',
          title: activity.title,
          match,
          teamsById: new Map(detailsRes.data.teams.map((team) => [team.team_id, team])),
        })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'missing' })
      })

    return () => {
      cancelled = true
    }
  }, [slug, matchId])

  const board = useMemo(
    () => (state.status === 'ready' ? scoreboardFromMatch(state.match) : null),
    [state],
  )

  if (state.status === 'loading') {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" />
      </Container>
    )
  }

  if (state.status === 'missing') {
    return (
      <PageShell title="Match not found">
        <Alert variant="warning">This match scorecard could not be found.</Alert>
        <Link to={`/tournaments/${slug}/scores`} className="btn btn-outline-primary btn-sm">
          Back to scores
        </Link>
      </PageShell>
    )
  }

  if (state.status === 'not-cricket') {
    return (
      <PageShell title={state.title}>
        <Alert variant="info">Scorecards are available for cricket tournaments only.</Alert>
        <Link to={`/tournaments/${slug}`} className="btn btn-outline-primary btn-sm">
          Back to tournament
        </Link>
      </PageShell>
    )
  }

  const { match, teamsById, title } = state
  const teamPanels = [
    { id: match.team1_id, name: match.team1_name },
    { id: match.team2_id, name: match.team2_name },
  ]

  return (
    <PageShell
      title={`${match.team1_name} vs ${match.team2_name}`}
      description={`${title} · ${STAGE_LABELS[match.stage]} · ${matchWhenText(match)}`}
    >
      <div className="tournament-scores">
        <div className="mb-3">
          <Link to={`/tournaments/${slug}/scores`} className="btn btn-outline-primary btn-sm">
            ← All scores
          </Link>
        </div>

        <div className="tournament-scores__scorecard-header">
          <div className="tournament-scores__scorecard-teams">
            <TeamBadge name={match.team1_name} logo={teamLogo(teamsById, match.team1_id)} size={56} />
            <div>
              <div className="fw-bold">{match.team1_name}</div>
              <div className="text-muted small">vs</div>
              <div className="fw-bold">{match.team2_name}</div>
            </div>
            <TeamBadge name={match.team2_name} logo={teamLogo(teamsById, match.team2_id)} size={56} />
          </div>
          <div className="text-end">
            <Badge bg={MATCH_STATUS_BADGE[match.status]} className="mb-2">
              {matchStatusLabel(match)}
            </Badge>
            <div className="tournament-scores__meta">
              {STAGE_LABELS[match.stage]}
              {match.venue ? ` · ${match.venue}` : ''}
            </div>
            {match.summary && <div className="small mt-1">{match.summary}</div>}
          </div>
        </div>

        <Accordion defaultActiveKey={String(match.team1_id)} className="tournament-scores__accordion">
          {teamPanels.map((team) => {
            const inningsList = board?.innings.filter((inn) => inn.batting_team_id === team.id) ?? []
            const headline =
              inningsList.length > 0
                ? inningsList.map((inn) => formatInningsScore(inn)).join(' & ')
                : '—'
            return (
              <Accordion.Item eventKey={String(team.id)} key={team.id}>
                <Accordion.Header>
                  <TeamBadge name={team.name} logo={teamLogo(teamsById, team.id)} size={36} />
                  <span className="me-auto">{team.name}</span>
                  <span className="text-muted small me-2">{headline}</span>
                </Accordion.Header>
                <Accordion.Body>
                  {inningsList.length === 0 ? (
                    <p className="text-muted mb-0">No innings recorded for this team yet.</p>
                  ) : (
                    <div className="d-grid gap-4">
                      {inningsList.map((inn) => (
                        <InningsTables key={inn.number} innings={inn} />
                      ))}
                    </div>
                  )}
                </Accordion.Body>
              </Accordion.Item>
            )
          })}
        </Accordion>
      </div>
    </PageShell>
  )
}
