import { useState, type FormEvent } from 'react'
import { Alert, Button, Col, FloatingLabel, Form, Modal, Row } from 'react-bootstrap'
import {
  STAGE_LABELS,
  tournamentAdminApi,
  type MatchInput,
  type MatchResult,
  type MatchStage,
  type MatchStatus,
  type TournamentMatch,
  type TournamentTeam,
} from '@/services/api/tournamentApi'

type Sport = 'cricket' | 'carrom' | 'chess'

type Props = {
  tournamentId: number
  categorySlug?: string | null
  teams: TournamentTeam[]
  editing: TournamentMatch | null
  onClose: () => void
  onSaved: () => void
}

type Innings = { runs: string; wickets: string; overs: string }

const toText = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))
const toNumber = (value: string) => (value.trim() === '' ? null : Number(value))

const sportOf = (slug?: string | null): Sport => {
  const value = String(slug || '').toLowerCase()
  if (value === 'carrom') return 'carrom'
  if (value === 'chess') return 'chess'
  return 'cricket'
}

const inningsOf = (m: TournamentMatch | null, side: 1 | 2): Innings => ({
  runs: toText(m ? (side === 1 ? m.team1_runs : m.team2_runs) : null),
  wickets: toText(m ? (side === 1 ? m.team1_wickets : m.team2_wickets) : null),
  overs: toText(m ? (side === 1 ? m.team1_overs : m.team2_overs) : null),
})

const pointsOf = (m: TournamentMatch | null, side: 1 | 2) => {
  const data = m?.score_data
  if (!data || data.sport === 'cricket') return ''
  return toText(side === 1 ? data.team1_points : data.team2_points)
}

export default function MatchFormModal({
  tournamentId,
  categorySlug,
  teams,
  editing,
  onClose,
  onSaved,
}: Props) {
  const sport = sportOf(categorySlug)
  const [team1, setTeam1] = useState(String(editing?.team1_id ?? teams[0]?.team_id ?? ''))
  const [team2, setTeam2] = useState(String(editing?.team2_id ?? teams[1]?.team_id ?? ''))
  const [date, setDate] = useState(editing?.match_date ?? '')
  const [time, setTime] = useState(editing?.match_time ?? '')
  const [venue, setVenue] = useState(editing?.venue ?? '')
  const [stage, setStage] = useState<MatchStage>(editing?.stage ?? 'LEAGUE')
  const [status, setStatus] = useState<MatchStatus>(editing?.status ?? 'SCHEDULED')
  const [result, setResult] = useState<MatchResult | ''>(editing?.result ?? '')
  const [innings1, setInnings1] = useState(inningsOf(editing, 1))
  const [innings2, setInnings2] = useState(inningsOf(editing, 2))
  const [points1, setPoints1] = useState(pointsOf(editing, 1))
  const [points2, setPoints2] = useState(pointsOf(editing, 2))
  const [summary, setSummary] = useState(editing?.summary ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const teamName = (id: string) => teams.find((t) => String(t.team_id) === id)?.team_name ?? 'Team'
  const sameTeams = team1 !== '' && team1 === team2
  const showScores = status === 'COMPLETED' || status === 'LIVE'
  const completed = status === 'COMPLETED'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (sameTeams) return setError('Choose two different teams.')
    if (completed && !result) return setError('Choose who won (or draw/tie) for a completed match.')
    setSaving(true)
    setError('')

    const body: MatchInput = {
      team1_id: Number(team1),
      team2_id: Number(team2),
      match_date: date || null,
      match_time: time || null,
      venue: venue.trim() || null,
      stage,
      status,
      result: completed ? (result as MatchResult) : null,
      team1_runs: sport === 'cricket' ? toNumber(innings1.runs) : null,
      team1_wickets: sport === 'cricket' ? toNumber(innings1.wickets) : null,
      team1_overs: sport === 'cricket' ? toNumber(innings1.overs) : null,
      team2_runs: sport === 'cricket' ? toNumber(innings2.runs) : null,
      team2_wickets: sport === 'cricket' ? toNumber(innings2.wickets) : null,
      team2_overs: sport === 'cricket' ? toNumber(innings2.overs) : null,
      team1_points: sport === 'cricket' ? null : toNumber(points1),
      team2_points: sport === 'cricket' ? null : toNumber(points2),
      score_data:
        sport === 'cricket'
          ? // Keep live/full scoreboard JSON written from the Scores tab.
            editing?.score_data?.sport === 'cricket'
              ? editing.score_data
              : null
          : {
              sport,
              team1_points: toNumber(points1),
              team2_points: toNumber(points2),
            },
      summary: summary.trim() || null,
    }

    try {
      if (editing) await tournamentAdminApi.updateMatch(tournamentId, editing.match_id, body)
      else await tournamentAdminApi.createMatch(tournamentId, body)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the match.')
      setSaving(false)
    }
  }

  const inningsFields = (label: string, value: Innings, onChange: (v: Innings) => void) => (
    <Row className="g-2 mb-2">
      <Col xs={12} className="fw-semibold small text-truncate">{label}</Col>
      <Col xs={4} sm={4}>
        <FloatingLabel label="Runs" controlId={`${label}-runs`}>
          <Form.Control
            type="number" min={0} placeholder="Runs" aria-label={`${label} runs`}
            value={value.runs} onChange={(e) => onChange({ ...value, runs: e.target.value })}
          />
        </FloatingLabel>
      </Col>
      <Col xs={4} sm={4}>
        <FloatingLabel label="Wkts" controlId={`${label}-wkts`}>
          <Form.Control
            type="number" min={0} max={10} placeholder="Wkts" aria-label={`${label} wickets`}
            value={value.wickets} onChange={(e) => onChange({ ...value, wickets: e.target.value })}
          />
        </FloatingLabel>
      </Col>
      <Col xs={4} sm={4}>
        <FloatingLabel label="Overs" controlId={`${label}-overs`}>
          <Form.Control
            type="number" min={0} step={0.1} placeholder="Overs" aria-label={`${label} overs`}
            value={value.overs} onChange={(e) => onChange({ ...value, overs: e.target.value })}
          />
        </FloatingLabel>
      </Col>
    </Row>
  )

  const pointsFields = () => (
    <Row className="g-3 mb-2">
      <Col md={6}>
        <FloatingLabel
          controlId="match-points1"
          label={`${teamName(team1)} ${sport === 'chess' ? 'score' : 'points'}`}
        >
          <Form.Control
            type="number"
            min={0}
            step={sport === 'chess' ? 0.5 : 1}
            value={points1}
            onChange={(e) => setPoints1(e.target.value)}
            placeholder={sport === 'chess' ? 'e.g. 1, 0.5 or 0' : 'e.g. 25'}
          />
        </FloatingLabel>
      </Col>
      <Col md={6}>
        <FloatingLabel
          controlId="match-points2"
          label={`${teamName(team2)} ${sport === 'chess' ? 'score' : 'points'}`}
        >
          <Form.Control
            type="number"
            min={0}
            step={sport === 'chess' ? 0.5 : 1}
            value={points2}
            onChange={(e) => setPoints2(e.target.value)}
            placeholder={sport === 'chess' ? 'e.g. 0, 0.5 or 1' : 'e.g. 18'}
          />
        </FloatingLabel>
      </Col>
    </Row>
  )

  const scoreLegend =
    sport === 'cricket'
      ? 'Cricket scores (optional; used for net run rate)'
      : sport === 'carrom'
        ? 'Carrom points'
        : 'Chess scores (1 / 0.5 / 0)'

  return (
    <Modal show onHide={onClose} centered size="lg">
      <Form onSubmit={(e) => void handleSubmit(e)}>
        <Modal.Header closeButton>
          <Modal.Title>{editing ? 'Edit match' : 'Add match'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Row className="g-3 mb-3">
            <Col md={6}>
              <FloatingLabel controlId="match-team1" label="Team 1">
                <Form.Select value={team1} onChange={(e) => setTeam1(e.target.value)} required>
                  {teams.map((t) => <option key={t.team_id} value={t.team_id}>{t.team_name}</option>)}
                </Form.Select>
              </FloatingLabel>
            </Col>
            <Col md={6}>
              <FloatingLabel controlId="match-team2" label="Team 2">
                <Form.Select value={team2} onChange={(e) => setTeam2(e.target.value)} isInvalid={sameTeams} required>
                  {teams.map((t) => <option key={t.team_id} value={t.team_id}>{t.team_name}</option>)}
                </Form.Select>
              </FloatingLabel>
              {sameTeams && <div className="invalid-feedback d-block">Choose a different team.</div>}
            </Col>
            <Col md={4}>
              <FloatingLabel controlId="match-date" label="Match date">
                <Form.Control type="date" placeholder="Match date" value={date} onChange={(e) => setDate(e.target.value)} />
              </FloatingLabel>
            </Col>
            <Col md={4}>
              <FloatingLabel controlId="match-time" label="Match time">
                <Form.Control type="time" placeholder="Match time" value={time} onChange={(e) => setTime(e.target.value)} />
              </FloatingLabel>
            </Col>
            <Col md={4}>
              <FloatingLabel controlId="match-venue" label="Venue">
                <Form.Control
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  maxLength={200}
                  placeholder="Venue"
                />
              </FloatingLabel>
            </Col>
            <Col md={4}>
              <FloatingLabel controlId="match-stage" label="Stage">
                <Form.Select value={stage} onChange={(e) => setStage(e.target.value as MatchStage)}>
                  {(Object.keys(STAGE_LABELS) as MatchStage[]).map((s) => (
                    <option key={s} value={s}>{STAGE_LABELS[s]}</option>
                  ))}
                </Form.Select>
              </FloatingLabel>
              <Form.Text muted>Only league matches count in the points table.</Form.Text>
            </Col>
            <Col md={4}>
              <FloatingLabel controlId="match-status" label="Status">
                <Form.Select value={status} onChange={(e) => setStatus(e.target.value as MatchStatus)}>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="LIVE">Live</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="NO_RESULT">No result / abandoned</option>
                </Form.Select>
              </FloatingLabel>
            </Col>
          </Row>

          {completed && (
            <FloatingLabel controlId="match-result" label="Result" className="mb-3">
              <Form.Select value={result} onChange={(e) => setResult(e.target.value as MatchResult | '')} required>
                <option value="">Choose…</option>
                <option value="TEAM1">{teamName(team1)} won</option>
                <option value="TEAM2">{teamName(team2)} won</option>
                <option value="TIE">{sport === 'chess' ? 'Draw' : 'Tie'}</option>
              </Form.Select>
            </FloatingLabel>
          )}

          {showScores && (
            <fieldset className="mb-3">
              <legend className="fs-6 mb-2">{scoreLegend}</legend>
              {sport === 'cricket' ? (
                <>
                  {inningsFields(teamName(team1), innings1, setInnings1)}
                  {inningsFields(teamName(team2), innings2, setInnings2)}
                  <Form.Text muted>
                    Overs as overs.balls, e.g. 19.3. If a team was all out, enter the full quota of overs.
                  </Form.Text>
                </>
              ) : (
                <>
                  {pointsFields()}
                  <Form.Text muted>
                    {sport === 'chess'
                      ? 'Use 1 for a win, 0.5 for a draw, 0 for a loss.'
                      : 'Enter the points each side scored in this carrom match.'}
                  </Form.Text>
                </>
              )}
            </fieldset>
          )}

          <FloatingLabel controlId="match-summary" label="Summary (optional)">
            <Form.Control
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={300}
              placeholder={
                sport === 'cricket'
                  ? 'e.g. Warriors won by 5 wickets'
                  : sport === 'carrom'
                    ? 'e.g. Navsari won 25–18'
                    : 'e.g. Draw in 42 moves'
              }
            />
          </FloatingLabel>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving || sameTeams}>{saving ? 'Saving…' : 'Save'}</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
