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

export default function Results() {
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
      .then((res) => {
        const completed = (res.data ?? []).filter((match) => {
          const status = match.status.toUpperCase()
          return status === 'COMPLETED' || status === 'FINISHED' || status === 'RESULT'
        })
        setMatches(completed)
      })
      .catch(() => {
        setMatches([])
        setError('Unable to load results from the API.')
      })
      .finally(() => setLoading(false))
  }, [seasonId])

  const ordered = useMemo(
    () =>
      [...matches].sort((a, b) => {
        const aTime = a.match_date ? new Date(a.match_date).getTime() : 0
        const bTime = b.match_date ? new Date(b.match_date).getTime() : 0
        return bTime - aTime
      }),
    [matches],
  )

  return (
    <PageShell title="Results" description="Completed match results and summaries.">
      {seasons.length > 0 ? (
        <div className="mb-3" style={{ maxWidth: 320 }}>
          <FloatingLabel controlId="results-season" label="Season">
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
        <EmptyState art="standings" title="Could not load results" compact>
          {error}
        </EmptyState>
      ) : ordered.length === 0 ? (
        <EmptyState art="standings" title="No results yet" compact>
          Match results and summaries will appear here after games are completed.
        </EmptyState>
      ) : (
        <ListGroup variant="flush">
          {ordered.map((match) => (
            <ListGroup.Item key={match.match_id}>
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                <div>
                  <div className="fw-semibold">
                    {match.team1_name} vs {match.team2_name}
                  </div>
                  <small className="text-muted">
                    {match.result_summary || 'Result recorded'} · {match.venue || 'Venue TBA'}
                  </small>
                </div>
                <div className="text-end">
                  <Badge bg="secondary">{match.status}</Badge>
                  <div className="small text-muted mt-1">{formatMatchDate(match.match_date)}</div>
                </div>
              </div>
            </ListGroup.Item>
          ))}
        </ListGroup>
      )}
    </PageShell>
  )
}
