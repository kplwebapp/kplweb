import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { Alert, Button, Col, FloatingLabel, Form, Modal, Row, Table } from 'react-bootstrap'
import { KIND_LABELS } from '@/admin/config/sidebar'
import {
  adminActivitiesApi,
  type Activity,
  type ActivityInput,
  type ActivityKind,
  type Category,
} from '@/services/api/activitiesApi'
import {
  ACTIVITY_IMAGE_ACCEPT,
  activityImageFallback,
  getActivityImageUrl,
  validateActivityImage,
} from '@/utils/activityImage'
import {
  adminTeamsApi,
  STAGE_LABELS,
  tournamentAdminApi,
  type MatchStage,
  type Team,
} from '@/services/api/tournamentApi'
import ParticipatingTeamsPicker from './ParticipatingTeamsPicker'

type Props = {
  kind: ActivityKind
  category: Category
  editing: Activity | null
  onClose: () => void
  onSaved: () => void
}

type DraftMatch = {
  key: string
  team1_id: number
  team2_id: number
  team1_name: string
  team2_name: string
  match_date: string
  match_time: string
  venue: string
  stage: MatchStage
}

const toForm = (category: Category, item: Activity | null): ActivityInput => ({
  category_id: item?.category_id ?? category.category_id,
  title: item?.title ?? '',
  description: item?.description ?? '',
  event_date: item?.event_date ?? '',
  // single-day records store no end date; show it as the same day in the range
  end_date: item?.end_date ?? item?.event_date ?? '',
  venue: item?.venue ?? '',
  requires_auction: item?.requires_auction ?? false,
  requires_payment: item?.requires_payment ?? false,
  registration_fee: item?.registration_fee ?? null,
  payment_upi_id: item?.payment_upi_id ?? '',
  payment_account_name: item?.payment_account_name ?? '',
  payment_account_details: item?.payment_account_details ?? '',
})

/** Mount with a `key` per record so the form resets when switching between records. */
export default function ActivityFormModal({ kind, category, editing, onClose, onSaved }: Props) {
  const label = KIND_LABELS[kind].singular
  const [form, setForm] = useState<ActivityInput>(() => toForm(category, editing))
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [fileInputKey, setFileInputKey] = useState(0)
  // set once a new record is created, so retrying after a failed image upload doesn't create a duplicate
  const [savedId, setSavedId] = useState<number | null>(editing?.event_id ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState<'details' | 'matches'>('details')
  const [createMatches, setCreateMatches] = useState(false)
  const [createdMatches, setCreatedMatches] = useState<DraftMatch[]>([])
  const [matchForm, setMatchForm] = useState({
    team1_id: '',
    team2_id: '',
    match_date: '',
    match_time: '',
    venue: '',
    stage: 'LEAGUE' as MatchStage,
  })
  const [matchSaving, setMatchSaving] = useState(false)
  const [matchError, setMatchError] = useState('')

  const isTournament = kind === 'TOURNAMENT'
  const isCricketTournament = isTournament && category.slug === 'cricket'
  // teams of this tournament's game, and the ids already saved on the tournament
  const [teamData, setTeamData] = useState<{ all: Team[]; joined: number[]; error: string } | null>(null)
  const [selectedTeams, setSelectedTeams] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (!isTournament) return
    let cancelled = false
    Promise.all([
      adminTeamsApi.list(category.category_id),
      editing ? tournamentAdminApi.listTeams(editing.event_id) : Promise.resolve(null),
    ])
      .then(([all, joined]) => {
        if (cancelled) return
        const joinedIds = joined?.data.map((t) => t.team_id) ?? []
        setTeamData({ all: all.data, joined: joinedIds, error: '' })
        setSelectedTeams(new Set(joinedIds))
      })
      .catch((err) => {
        if (!cancelled) setTeamData({ all: [], joined: [], error: err instanceof Error ? err.message : 'Could not load teams.' })
      })
    return () => { cancelled = true }
  }, [isTournament, category.category_id, editing])

  const pickableTeams =
    teamData && teamData.all.filter((t) => t.is_active || teamData.joined.includes(t.team_id))

  const selectedTeamList = useMemo(() => {
    if (!teamData) return []
    return teamData.all.filter((t) => selectedTeams.has(t.team_id))
  }, [teamData, selectedTeams])

  useEffect(() => {
    if (selectedTeams.size < 2 && createMatches) setCreateMatches(false)
  }, [selectedTeams, createMatches])

  useEffect(() => {
    if (step !== 'matches' || selectedTeamList.length < 2) return
    setMatchForm((f) => ({
      ...f,
      team1_id: f.team1_id || String(selectedTeamList[0].team_id),
      team2_id: f.team2_id || String(selectedTeamList[1].team_id),
      match_date: f.match_date || form.event_date || '',
      venue: f.venue || form.venue || '',
    }))
  }, [step, selectedTeamList, form.event_date, form.venue])

  const syncTeams = async (id: number) => {
    if (!isTournament || !teamData || teamData.error) return
    const joined = new Set(teamData.joined)
    const toAdd = [...selectedTeams].filter((teamId) => !joined.has(teamId))
    const toRemove = teamData.joined.filter((teamId) => !selectedTeams.has(teamId))
    if (toAdd.length) await tournamentAdminApi.addTeams(id, toAdd)
    for (const teamId of toRemove) await tournamentAdminApi.removeTeam(id, teamId)
    setTeamData((d) => d && { ...d, joined: [...selectedTeams] })
  }

  const filePreview = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : null), [imageFile])
  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview) }, [filePreview])

  const currentImage = removeImage ? null : editing?.image_url
  const previewSrc = filePreview ?? getActivityImageUrl(currentImage, kind)
  const showingDefault = !filePreview && !currentImage

  const close = () => (savedId && !editing ? onSaved() : onClose())

  const changeStart = (value: string) =>
    setForm((f) => ({ ...f, event_date: value, end_date: !f.end_date || f.end_date < value ? value : f.end_date }))

  const clearFileInput = () => setFileInputKey((k) => k + 1)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const problem = validateActivityImage(file)
    if (problem) {
      setError(problem)
      setImageFile(null)
      clearFileInput()
      return
    }
    setError('')
    setImageFile(file)
    setRemoveImage(false)
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    clearFileInput()
    setRemoveImage(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    let id = savedId
    const payload: ActivityInput = {
      ...form,
      requires_auction: isCricketTournament ? Boolean(form.requires_auction) : false,
      requires_payment: isTournament ? Boolean(form.requires_payment) : false,
      registration_fee:
        isTournament && form.requires_payment ? Number(form.registration_fee) || null : null,
      payment_upi_id: isTournament && form.requires_payment ? form.payment_upi_id || null : null,
      payment_account_name:
        isTournament && form.requires_payment ? form.payment_account_name || null : null,
      payment_account_details:
        isTournament && form.requires_payment ? form.payment_account_details || null : null,
    }
    try {
      if (id) {
        await adminActivitiesApi.update(id, payload)
      } else {
        const created = await adminActivitiesApi.create(kind, payload)
        id = created.data.event_id
        setSavedId(id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.')
      setSaving(false)
      return
    }

    try {
      if (imageFile) {
        await adminActivitiesApi.uploadImage(id, imageFile)
      } else if (removeImage && editing?.image_url) {
        await adminActivitiesApi.removeImage(id)
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Upload failed.'
      setError(`The ${label.toLowerCase()} was saved, but the image could not be uploaded: ${reason}`)
      setSaving(false)
      return
    }

    try {
      await syncTeams(id)
      if (!editing && isCricketTournament && createMatches && selectedTeams.size >= 2) {
        setStep('matches')
        setSaving(false)
        return
      }
      onSaved()
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Update failed.'
      setError(`The ${label.toLowerCase()} was saved, but its teams could not be updated: ${reason}`)
    } finally {
      setSaving(false)
    }
  }

  const teamName = (id: string | number) =>
    selectedTeamList.find((t) => t.team_id === Number(id))?.team_name ?? 'Team'

  const handleAddMatch = async (e: FormEvent) => {
    e.preventDefault()
    if (!savedId) return
    if (!matchForm.team1_id || !matchForm.team2_id) {
      setMatchError('Choose both teams.')
      return
    }
    if (matchForm.team1_id === matchForm.team2_id) {
      setMatchError('Choose two different teams.')
      return
    }

    setMatchSaving(true)
    setMatchError('')
    try {
      await tournamentAdminApi.createMatch(savedId, {
        team1_id: Number(matchForm.team1_id),
        team2_id: Number(matchForm.team2_id),
        match_date: matchForm.match_date || null,
        match_time: matchForm.match_time || null,
        venue: matchForm.venue.trim() || null,
        stage: matchForm.stage,
        status: 'SCHEDULED',
        result: null,
        team1_runs: null,
        team1_wickets: null,
        team1_overs: null,
        team2_runs: null,
        team2_wickets: null,
        team2_overs: null,
        score_data: null,
        summary: null,
      })
      setCreatedMatches((list) => [
        ...list,
        {
          key: `${matchForm.team1_id}-${matchForm.team2_id}-${Date.now()}`,
          team1_id: Number(matchForm.team1_id),
          team2_id: Number(matchForm.team2_id),
          team1_name: teamName(matchForm.team1_id),
          team2_name: teamName(matchForm.team2_id),
          match_date: matchForm.match_date,
          match_time: matchForm.match_time,
          venue: matchForm.venue,
          stage: matchForm.stage,
        },
      ])
      setMatchForm((f) => ({
        ...f,
        team1_id: String(selectedTeamList[0]?.team_id ?? ''),
        team2_id: String(selectedTeamList[1]?.team_id ?? ''),
        match_time: '',
      }))
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Could not create the match.')
    } finally {
      setMatchSaving(false)
    }
  }

  if (step === 'matches') {
    return (
      <Modal show onHide={onSaved} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            Create matches <small className="text-muted fs-6">· {form.title || category.name}</small>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small mb-3">
            Add fixtures for this cricket tournament now, or finish and manage them later from the tournament page.
          </p>
          {(matchError || error) && <Alert variant="danger">{matchError || error}</Alert>}

          {createdMatches.length > 0 && (
            <Table responsive size="sm" className="align-middle mb-4">
              <thead className="table-light">
                <tr>
                  <th>Match</th>
                  <th>When</th>
                  <th>Stage</th>
                </tr>
              </thead>
              <tbody>
                {createdMatches.map((m) => (
                  <tr key={m.key}>
                    <td className="fw-semibold">
                      {m.team1_name} vs {m.team2_name}
                      {m.venue ? <div className="small text-muted fw-normal">{m.venue}</div> : null}
                    </td>
                    <td className="text-nowrap small">
                      {[m.match_date, m.match_time].filter(Boolean).join(' · ') || 'TBA'}
                    </td>
                    <td>{STAGE_LABELS[m.stage]}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}

          <Form onSubmit={(e) => void handleAddMatch(e)}>
            <Row className="g-3">
              <Col md={6}>
                <FloatingLabel controlId="setup-team1" label="Team 1">
                  <Form.Select
                    value={matchForm.team1_id}
                    onChange={(e) => setMatchForm({ ...matchForm, team1_id: e.target.value })}
                    required
                  >
                    {selectedTeamList.map((t) => (
                      <option key={t.team_id} value={t.team_id}>{t.team_name}</option>
                    ))}
                  </Form.Select>
                </FloatingLabel>
              </Col>
              <Col md={6}>
                <FloatingLabel controlId="setup-team2" label="Team 2">
                  <Form.Select
                    value={matchForm.team2_id}
                    onChange={(e) => setMatchForm({ ...matchForm, team2_id: e.target.value })}
                    required
                  >
                    {selectedTeamList.map((t) => (
                      <option key={t.team_id} value={t.team_id}>{t.team_name}</option>
                    ))}
                  </Form.Select>
                </FloatingLabel>
              </Col>
              <Col md={4}>
                <FloatingLabel controlId="setup-date" label="Match date">
                  <Form.Control
                    type="date"
                    placeholder="Match date"
                    value={matchForm.match_date}
                    onChange={(e) => setMatchForm({ ...matchForm, match_date: e.target.value })}
                  />
                </FloatingLabel>
              </Col>
              <Col md={4}>
                <FloatingLabel controlId="setup-time" label="Match time">
                  <Form.Control
                    type="time"
                    placeholder="Match time"
                    value={matchForm.match_time}
                    onChange={(e) => setMatchForm({ ...matchForm, match_time: e.target.value })}
                  />
                </FloatingLabel>
              </Col>
              <Col md={4}>
                <FloatingLabel controlId="setup-stage" label="Stage">
                  <Form.Select
                    value={matchForm.stage}
                    onChange={(e) => setMatchForm({ ...matchForm, stage: e.target.value as MatchStage })}
                  >
                    {(Object.keys(STAGE_LABELS) as MatchStage[]).map((s) => (
                      <option key={s} value={s}>{STAGE_LABELS[s]}</option>
                    ))}
                  </Form.Select>
                </FloatingLabel>
              </Col>
              <Col xs={12}>
                <FloatingLabel controlId="setup-venue" label="Venue">
                  <Form.Control
                    value={matchForm.venue}
                    onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })}
                    maxLength={200}
                    placeholder="Venue"
                  />
                </FloatingLabel>
              </Col>
            </Row>
            <div className="d-flex justify-content-end mt-3">
              <Button type="submit" variant="outline-primary" disabled={matchSaving}>
                {matchSaving ? 'Adding…' : 'Add match'}
              </Button>
            </div>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="primary" onClick={onSaved}>
            {createdMatches.length ? 'Done' : 'Skip for now'}
          </Button>
        </Modal.Footer>
      </Modal>
    )
  }

  return (
    <Modal show onHide={close} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          {editing ? `Edit ${label}` : `Add ${label}`} <small className="text-muted fs-6">· {category.name}</small>
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSave}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <FloatingLabel controlId="activity-title" label={`${label} Title`} className="mb-3">
            <Form.Control
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              maxLength={200}
              required
              placeholder={`${label} Title`}
            />
          </FloatingLabel>
          <Row className="g-3 mb-3">
            <Col md={6}>
              <FloatingLabel controlId="activity-start" label="Start date">
                <Form.Control
                  type="date"
                  placeholder="Start date"
                  value={form.event_date}
                  onChange={(e) => changeStart(e.target.value)}
                  required
                />
              </FloatingLabel>
            </Col>
            <Col md={6}>
              <FloatingLabel controlId="activity-end" label="End date">
                <Form.Control
                  type="date"
                  placeholder="End date"
                  value={form.end_date}
                  min={form.event_date || undefined}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  required
                />
              </FloatingLabel>
            </Col>
            <Col xs={12}>
              <Form.Text muted className="d-block">
                For a single-day {label.toLowerCase()}, pick the same date for both.
              </Form.Text>
            </Col>
          </Row>
          <FloatingLabel controlId="activity-venue" label="Venue" className="mb-3">
            <Form.Control
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              maxLength={200}
              placeholder="Venue"
            />
          </FloatingLabel>
          <FloatingLabel controlId="activity-description" label="Description" className="mb-3">
            <Form.Control
              as="textarea"
              style={{ height: '120px' }}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description"
            />
          </FloatingLabel>
          {isCricketTournament && (
            <Form.Group className="mb-3">
              <Form.Check
                type="checkbox"
                id="requires-auction"
                label="Requires auction"
                checked={Boolean(form.requires_auction)}
                onChange={(e) => setForm({ ...form, requires_auction: e.target.checked })}
              />
              <Form.Text muted>
                Only tournaments with this enabled can be linked to a player auction. Leave unchecked for cricket
                events played without an auction.
              </Form.Text>
            </Form.Group>
          )}
          {isTournament && (
            <Form.Group className="mb-3">
              <Form.Check
                type="checkbox"
                id="requires-payment"
                label="Players must pay a registration fee"
                checked={Boolean(form.requires_payment)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    requires_payment: e.target.checked,
                    registration_fee: e.target.checked ? form.registration_fee : null,
                  })
                }
              />
              <Form.Text muted>
                When enabled, players pay on the registration form. You confirm the payment in your account
                before approving their registration.
              </Form.Text>
            </Form.Group>
          )}
          {isTournament && form.requires_payment && (
            <Row className="g-3 mb-3">
              <Col md={4}>
                <FloatingLabel controlId="reg-fee" label="Registration fee (₹)">
                  <Form.Control
                    type="number"
                    min={1}
                    step={0.01}
                    required
                    value={form.registration_fee ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        registration_fee: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="Registration fee (₹)"
                  />
                </FloatingLabel>
              </Col>
              <Col md={4}>
                <FloatingLabel controlId="reg-upi" label="UPI ID (optional)">
                  <Form.Control
                    value={form.payment_upi_id ?? ''}
                    onChange={(e) => setForm({ ...form, payment_upi_id: e.target.value })}
                    placeholder="name@upi"
                    maxLength={100}
                  />
                </FloatingLabel>
              </Col>
              <Col md={4}>
                <FloatingLabel controlId="reg-account" label="Account name (optional)">
                  <Form.Control
                    value={form.payment_account_name ?? ''}
                    onChange={(e) => setForm({ ...form, payment_account_name: e.target.value })}
                    placeholder="Account name"
                    maxLength={200}
                  />
                </FloatingLabel>
              </Col>
              <Col xs={12}>
                <FloatingLabel controlId="reg-instructions" label="Bank / payment instructions (optional)">
                  <Form.Control
                    as="textarea"
                    style={{ height: '80px' }}
                    value={form.payment_account_details ?? ''}
                    onChange={(e) => setForm({ ...form, payment_account_details: e.target.value })}
                    placeholder="Bank name, account number, IFSC, or other payment notes shown to players"
                    maxLength={2000}
                  />
                </FloatingLabel>
              </Col>
            </Row>
          )}
          {isTournament && (
            <ParticipatingTeamsPicker
              gameName={category.name}
              gameSlug={category.slug}
              teams={pickableTeams}
              error={teamData?.error ?? ''}
              selected={selectedTeams}
              onChange={setSelectedTeams}
            />
          )}
          {isCricketTournament && !editing && (
            <Form.Group className="mb-3">
              <Form.Check
                type="checkbox"
                id="create-matches"
                label="Create matches after saving"
                checked={createMatches}
                disabled={selectedTeams.size < 2}
                onChange={(e) => setCreateMatches(e.target.checked)}
              />
              <Form.Text muted>
                {selectedTeams.size < 2
                  ? 'Select at least two participating teams to set up fixtures now.'
                  : 'After the tournament is saved, add league or knockout fixtures between the selected teams.'}
              </Form.Text>
            </Form.Group>
          )}
          <div className="mb-1 fw-semibold small text-muted">Image</div>
          <Row className="g-3 align-items-start">
            <Col sm={5}>
              <img
                src={previewSrc}
                alt={showingDefault ? 'Default image' : 'Selected image'}
                onError={activityImageFallback(kind)}
                className="img-fluid rounded border w-100"
                style={{ aspectRatio: '3 / 2', objectFit: 'cover' }}
              />
            </Col>
            <Col sm={7}>
              <Form.Control
                key={fileInputKey}
                type="file"
                accept={ACTIVITY_IMAGE_ACCEPT}
                onChange={handleFileChange}
              />
              <Form.Text muted className="d-block mt-1">
                JPG, PNG or GIF, up to 2 MB.
                {showingDefault && ' No image yet, so the default image shown here will be used.'}
              </Form.Text>
              {(imageFile || currentImage) && (
                <Button variant="link" size="sm" className="px-0 text-danger" onClick={handleRemoveImage}>
                  Remove image (use default)
                </Button>
              )}
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : createMatches && !editing && isCricketTournament ? 'Save & create matches' : 'Save'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
