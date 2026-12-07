import { useEffect, useState } from 'react'
import { Badge, Card, Col, Row, Spinner } from 'react-bootstrap'
import PageShell from '@/components/common/PageShell'
import EmptyState from '@/components/tournament/EmptyState'
import { competitionApi, type LiveMatchScore, type Match } from '@/services/api/competitionApi'
import { statsApi } from '@/services/api/publicApi'
import { pickDefaultSeason } from '@/utils/season'

type LiveCard = {
  match: Match
  score: LiveMatchScore | null
}

function formatInnings(score: LiveMatchScore | null, teamId: number) {
  const innings = score?.innings?.find((row) => row.batting_team_id === teamId)
  if (!innings) return '—'
  return `${innings.total_runs}/${innings.total_wickets} (${innings.total_overs})`
}

export default function LiveScores() {
  const [cards, setCards] = useState<LiveCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const seasonsRes = await statsApi.getSeasons()
        const season = pickDefaultSeason(seasonsRes.data ?? [])
        if (!season) {
          if (!cancelled) {
            setCards([])
            setLoading(false)
          }
          return
        }

        const matchesRes = await competitionApi.listMatches(season.season_id)
        const live = (matchesRes.data ?? []).filter((match) => {
          const status = match.status.toUpperCase()
          return status === 'LIVE' || status === 'IN_PROGRESS' || status === 'ONGOING'
        })

        const withScores = await Promise.all(
          live.map(async (match) => {
            try {
              const scoreRes = await competitionApi.getLiveScore(match.match_id)
              return { match, score: scoreRes.data ?? null }
            } catch {
              return { match, score: null }
            }
          }),
        )

        if (!cancelled) {
          setCards(withScores)
          setError('')
        }
      } catch {
        if (!cancelled) {
          setCards([])
          setError('Unable to load live scores from the API.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    const timer = window.setInterval(load, 10000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  return (
    <PageShell title="Live Scores" description="Live matches from the same season fixtures API used by the mobile app.">
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : error ? (
        <EmptyState art="scores" title="Could not load live scores" compact>
          {error}
        </EmptyState>
      ) : cards.length === 0 ? (
        <EmptyState art="scores" title="No live matches right now" compact>
          Scores will appear here when a match is live. Check Fixtures for upcoming games.
        </EmptyState>
      ) : (
        <Row className="g-3">
          {cards.map(({ match, score }) => (
            <Col xs={12} key={match.match_id}>
              <Card className="border-0 shadow-sm">
                <Card.Header className="d-flex justify-content-between align-items-center">
                  <span>{match.venue || 'Live Match'}</span>
                  <Badge bg="danger">{match.status}</Badge>
                </Card.Header>
                <Card.Body>
                  <Row>
                    <Col sm={5}>
                      <strong>{match.team1_name}</strong>
                      <div className="text-muted">{formatInnings(score, match.team1_id)}</div>
                    </Col>
                    <Col sm={2} className="text-center text-muted">
                      vs
                    </Col>
                    <Col sm={5}>
                      <strong>{match.team2_name}</strong>
                      <div className="text-muted">{formatInnings(score, match.team2_id)}</div>
                    </Col>
                  </Row>
                  {match.result_summary ? (
                    <Card.Text className="small text-muted mt-2 mb-0">{match.result_summary}</Card.Text>
                  ) : null}
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </PageShell>
  )
}
