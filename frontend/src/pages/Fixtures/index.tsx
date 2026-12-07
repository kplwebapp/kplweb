import { useEffect, useMemo, useState } from 'react'
import { Badge, FloatingLabel, Form, ListGroup, Spinner } from 'react-bootstrap'
import PageShell from '@/components/common/PageShell'
import EmptyState from '@/components/tournament/EmptyState'
import { competitionApi, type Match } from '@/services/api/competitionApi'
import { statsApi, type Season } from '@/services/api/publicApi'
import { pickDefaultSeason } from '@/utils/season'

function formatMatchDate(value: string | null) {
  if (!value) return 'Date TBA'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date TBA'
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusBadge(status: string) {
  const upper = status.toUpperCase()
  if (upper === 'LIVE' || upper === 'IN_PROGRESS') return 'danger'
  if (upper === 'COMPLETED' || upper === 'FINISHED') return 'secondary'
  return 'primary'
}

export default function Fixtures() {
  const [seasons, setSeasons] = useState<Season[]>([])
  const [seasonId, setSeasonId] = useState<number | null>(null)
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    statsApi
      .getSeasons()
      .then((res) => {
        const list = res.data ?? []
        setSeasons(list)
        const defaults = pickDefaultSeason(list)
        if (defaults) setSeasonId(defaults.season_id)
      })
      .catch(() => setSeasons([]))
  }, [])

  useEffect(() => {
    if (seasonId == null) {
      setMatches([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    competitionApi
      .listMatches(seasonId)
      .then((res) => setMatches(res.data ?? []))
      .catch(() => {
        setMatches([])
        setError('Unable to load fixtures from the API.')
      })
      .finally(() => setLoading(false))
  }, [seasonId])

  const ordered = useMemo(
    () =>
      [...matches].sort((a, b) => {
        const aTime = a.match_date ? new Date(a.match_date).getTime() : 0
        const bTime = b.match_date ? new Date(b.match_date).getTime() : 0
        return aTime - bTime
      }),
    [matches],
  )

  return (
    <PageShell title="Fixtures" description="Match schedule from the same season matches API used by the mobile app.">
      {seasons.length > 0 ? (
        <div className="mb-3" style={{ maxWidth: 320 }}>
          <FloatingLabel controlId="fixtures-season" label="Season">
            <Form.Select
              aria-label="Select season"
              value={seasonId ?? ''}
              onChange={(e) => setSeasonId(Number(e.target.value))}
            >
              {seasons.map((season) => (
                <option key={season.season_id} value={season.season_id}>
                  {season.season_name}
                </option>
              ))}
            </Form.Select>
          </FloatingLabel>
        </div>
      ) : null}

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : error ? (
        <EmptyState art="fixtures" title="Could not load fixtures" compact>
          {error}
        </EmptyState>
      ) : ordered.length === 0 ? (
        <EmptyState art="fixtures" title="No fixtures scheduled yet" compact>
          The match schedule will show up here once fixtures are published for this season.
        </EmptyState>
      ) : (
        <ListGroup variant="flush">
          {ordered.map((match) => (
            <ListGroup.Item
              key={match.match_id}
              className="d-flex justify-content-between align-items-start flex-wrap gap-2"
            >
              <div>
                <strong>
                  {match.team1_name} vs {match.team2_name}
                </strong>
                <div className="text-muted small">{match.venue || 'Venue TBA'}</div>
                {match.result_summary ? (
                  <div className="text-muted small">{match.result_summary}</div>
                ) : null}
              </div>
              <div className="d-flex flex-column align-items-end gap-1">
                <Badge bg={statusBadge(match.status)}>{match.status}</Badge>
                <span className="text-muted small">{formatMatchDate(match.match_date)}</span>
              </div>
            </ListGroup.Item>
          ))}
        </ListGroup>
      )}
    </PageShell>
  )
}
