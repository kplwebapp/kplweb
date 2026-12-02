import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Badge, Card, Col, Container, Row, Spinner } from 'react-bootstrap'
import PageShell from '@/components/common/PageShell'
import EmptyState from '@/components/tournament/EmptyState'
import TeamBadge from '@/components/tournament/TeamBadge'
import { CRICKET_CATEGORY_SLUG } from '@/constants/cricketSkills'
import { activitiesApi } from '@/services/api/activitiesApi'
import {
  MATCH_STAGE_ORDER,
  SCORE_STAGE_SECTION_TITLES,
  tournamentPublicApi,
  type MatchStage,
  type TournamentMatch,
  type TournamentTeam,
} from '@/services/api/tournamentApi'
import { MATCH_STATUS_BADGE, matchStatusLabel, matchWhenText } from './matchDisplay'
import './TournamentScores.scss'

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'not-cricket'; title: string }
  | {
      status: 'ready'
      title: string
      matches: TournamentMatch[]
      teamsById: Map<number, TournamentTeam>
    }

function MatchCard({
  match,
  slug,
  teamsById,
}: {
  match: TournamentMatch
  slug: string
  teamsById: Map<number, TournamentTeam>
}) {
  const team1Logo = teamsById.get(match.team1_id)?.team_logo ?? null
  const team2Logo = teamsById.get(match.team2_id)?.team_logo ?? null

  return (
    <Card className="tournament-scores__match-card">
      <Card.Body className="d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
          <div className="tournament-scores__meta">{matchWhenText(match)}</div>
          <Badge bg={MATCH_STATUS_BADGE[match.status]}>{matchStatusLabel(match)}</Badge>
        </div>
        {match.venue && <div className="tournament-scores__meta mb-2">{match.venue}</div>}

        <div className="tournament-scores__vs">
          <div className="tournament-scores__side">
            <TeamBadge name={match.team1_name} logo={team1Logo} size={72} />
            <div className="tournament-scores__team-name">{match.team1_name}</div>
          </div>
          <div className="tournament-scores__divider">vs</div>
          <div className="tournament-scores__side">
            <TeamBadge name={match.team2_name} logo={team2Logo} size={72} />
            <div className="tournament-scores__team-name">{match.team2_name}</div>
          </div>
        </div>

        {match.summary && <p className="small text-muted mb-3">{match.summary}</p>}

        <Link
          to={`/tournaments/${slug}/scores/${match.match_id}`}
          className="btn btn-primary mt-auto w-100"
        >
          View score
        </Link>
      </Card.Body>
    </Card>
  )
}

export default function TournamentScores() {
  const { slug = '' } = useParams()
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
        setState({
          status: 'ready',
          title: activity.title,
          matches: detailsRes.data.matches,
          teamsById: new Map(detailsRes.data.teams.map((team) => [team.team_id, team])),
        })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'missing' })
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  const staged = useMemo(() => {
    if (state.status !== 'ready') return [] as { stage: MatchStage; matches: TournamentMatch[] }[]
    return MATCH_STAGE_ORDER.map((stage) => ({
      stage,
      matches: state.matches.filter((match) => match.stage === stage),
    })).filter((group) => group.matches.length > 0)
  }, [state])

  if (state.status === 'loading') {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" />
      </Container>
    )
  }

  if (state.status === 'missing') {
    return (
      <PageShell title="Tournament not found">
        <Alert variant="warning">This tournament could not be found.</Alert>
        <Link to="/tournaments" className="btn btn-outline-primary btn-sm">
          Back to tournaments
        </Link>
      </PageShell>
    )
  }

  if (state.status === 'not-cricket') {
    return (
      <PageShell title={state.title}>
        <Alert variant="info">Scores pages are available for cricket tournaments only.</Alert>
        <Link to={`/tournaments/${slug}`} className="btn btn-outline-primary btn-sm">
          Back to tournament
        </Link>
      </PageShell>
    )
  }

  return (
    <PageShell title="Scores" description={`Match scores for ${state.title}.`}>
      <div className="tournament-scores">
        <div className="mb-3">
          <Link to={`/tournaments/${slug}`} className="btn btn-outline-primary btn-sm">
            ← Back to tournament
          </Link>
        </div>

        {staged.length === 0 ? (
          <EmptyState art="scores" title="No matches scheduled yet" compact>
            Fixtures will appear here once matches are added for this tournament.
          </EmptyState>
        ) : (
          staged.map(({ stage, matches }) => (
            <section key={stage} className="mb-4">
              <h2 className="tournament-scores__section-title">{SCORE_STAGE_SECTION_TITLES[stage]}</h2>
              <Row className="g-3">
                {matches.map((match) => (
                  <Col key={match.match_id} md={6} lg={4}>
                    <MatchCard match={match} slug={slug} teamsById={state.teamsById} />
                  </Col>
                ))}
              </Row>
            </section>
          ))
        )}
      </div>
    </PageShell>
  )
}
