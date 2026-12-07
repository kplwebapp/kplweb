import { useEffect, useState } from 'react'
import { Row, Col, Card, Spinner, Alert } from 'react-bootstrap'
import PageShell from '@/components/common/PageShell'
import EmptyState from '@/components/tournament/EmptyState'
import { statsApi } from '@/services/api/publicApi'

type PlayerStat = {
  player_id?: number
  player_name?: string
  full_name?: string
  team_name?: string | null
  matches?: number
  runs?: number
  wickets?: number
}

export default function Statistics() {
  const [rows, setRows] = useState<PlayerStat[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    statsApi
      .getPlayerStats()
      .then((res) => {
        if (!cancelled) {
          setRows((res.data as PlayerStat[]) ?? [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([])
          setError(err instanceof Error ? err.message : 'Could not load statistics.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PageShell title="Statistics" description="Leaderboards, batting and bowling stats.">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {rows == null ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState art="standings" title="No stats yet" compact>
          Leaderboards appear once match scoring data is published.
        </EmptyState>
      ) : (
        <Row className="g-3">
          {rows.map((row, index) => {
            const name = row.player_name || row.full_name || `Player ${index + 1}`
            return (
              <Col key={`${name}-${index}`} md={4}>
                <Card className="border-0 shadow-sm h-100">
                  <Card.Body>
                    <Card.Title as="h3" className="h5">
                      {name}
                    </Card.Title>
                    {row.team_name ? <Card.Subtitle className="text-muted mb-2">{row.team_name}</Card.Subtitle> : null}
                    <Card.Text className="mb-0 text-muted small">
                      Matches {Number(row.matches ?? 0)} · Runs {Number(row.runs ?? 0)} · Wickets{' '}
                      {Number(row.wickets ?? 0)}
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
            )
          })}
        </Row>
      )}
    </PageShell>
  )
}
