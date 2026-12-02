import { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Card, Col, FloatingLabel, Form, ListGroup, Row } from 'react-bootstrap'
import { api, can, WORKFLOW_LABELS, type RegistrationRow } from '../api'
import type { ShellContext } from '../layout/AdminShell'
import { Dialog, ErrorText, Loading, PageHeader, StatusBadge } from '../components'

const ACTIONS = [
  { action: 'approve', label: 'Approve registration', needsReason: false },
  { action: 'reject', label: 'Reject registration', needsReason: true },
  { action: 'request_info', label: 'Request information', needsReason: true },
  { action: 'waitlist', label: 'Place on waiting list', needsReason: false },
  { action: 'verify_identity', label: 'Verify identity', needsReason: false },
  { action: 'set_eligibility', label: 'Review eligibility', needsReason: false },
  { action: 'set_auction_eligibility', label: 'Auction eligibility', needsReason: false },
  { action: 'assign_category', label: 'Assign category', needsReason: false },
  { action: 'add_note', label: 'Add internal note', needsReason: false },
]

export function RegistrationDetailPage() {
  const { id } = useParams()
  const { user } = useOutletContext<ShellContext>()
  const [action, setAction] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [override, setOverride] = useState(false)
  const [category, setCategory] = useState('')
  const [identityStatus, setIdentityStatus] = useState('VERIFIED')
  const [eligibilityStatus, setEligibilityStatus] = useState('ELIGIBLE')
  const [auctionEligibility, setAuctionEligibility] = useState('APPROVED')
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['registration', id],
    queryFn: () => api<RegistrationRow>(`/api/v1/admin/registrations/${id}`),
  })
  const decide = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/api/v1/admin/registrations/${id}/decision`, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: async () => {
      setAction(null)
      setReason('')
      setNotes('')
      setOverride(false)
      await client.invalidateQueries({ queryKey: ['registration', id] })
      await client.invalidateQueries({ queryKey: ['registrations'] })
      await client.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
  const row = query.data?.data
  const current = ACTIONS.find((item) => item.action === action)
  const categories = row?.categories || []

  return (
    <section>
      <Link to="/registrations" className="btn btn-link px-0 mb-2">Back to registrations</Link>
      {query.isLoading && <Loading label="Loading registration…" />}
      {query.isError && <ErrorText error={query.error} />}
      {row && (
        <>
          <PageHeader eyebrow={row.registration_number || ''} title={row.full_name || 'Registration'}>
            <StatusBadge status={row.workflow_status} />
          </PageHeader>
          <Row className="g-3">
            <Col lg={7}>
              <Card>
                <Card.Body>
                  <div className="d-flex gap-3 align-items-center mb-3">
                    {row.profile_photo
                      ? <img src={row.profile_photo} alt="" width={72} height={72} className="rounded-circle object-fit-cover" />
                      : <div className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center" style={{ width: 72, height: 72 }}>{row.full_name?.slice(0, 1)}</div>}
                    <Card.Title as="h2" className="h5 mb-0">Registration</Card.Title>
                  </div>
                  <dl className="row mb-0">
                    <Field label="Tournament" value={row.tournament_title} />
                    <Field label="Season" value={row.season_name || 'Not attached'} />
                    <Field label="Organization" value={row.organization_name || '—'} />
                    <Field label="Date of birth" value={row.dob || '—'} />
                    <Field label="Age at cutoff" value={row.age_at_cutoff ?? 'Set a season cutoff to calculate age'} />
                    <Field label="Gender" value={row.gender || '—'} />
                    <Field label="Mobile" value={row.mobile || '—'} />
                    <Field label="City" value={row.city || '—'} />
                    <Field label="Role" value={row.player_role || (row.is_wicketkeeper === 'Yes' ? 'Wicketkeeper' : '—')} />
                    <Field label="Batting" value={row.batting_style || '—'} />
                    <Field label="Bowling" value={row.bowling_style || '—'} />
                    <Field label="Preferred category" value={row.preferred_category || '—'} />
                    <Field label="Assigned category" value={row.assigned_category || 'Not assigned'} />
                    <Field label="Eligibility" value={row.eligibility_status} />
                    <Field label="Identity" value={row.identity_status} />
                    <Field label="Auction eligibility" value={row.auction_eligibility} />
                    <Field label="Payment" value={row.payment_required ? row.payment_status : 'Not required'} />
                    <Field label="Reviewer" value={row.reviewer_name || 'Unassigned'} />
                  </dl>
                  <p className="text-secondary mt-3 mb-0">{row.category_hint ? `Configured rule hint: ${row.category_hint}. ${row.category_hint_note}` : row.category_hint_note}</p>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={5}>
              <Card>
                <Card.Body>
                  <Card.Title as="h2" className="h5">Actions</Card.Title>
                  <p className="text-secondary">Approving a registration does not approve auction entry or place the player on a team.</p>
                  {can(user, 'registrations:approve') && (
                    <div className="d-flex flex-wrap gap-2">
                      {ACTIONS.map((item) => (
                        <Button key={item.action} size="sm" variant="outline-primary" onClick={() => { setAction(item.action); setCategory(categories[0]?.name || '') }}>{item.label}</Button>
                      ))}
                    </div>
                  )}
                  {row.rejection_reason && <p className="mt-3 mb-0"><strong>Reason:</strong> {row.rejection_reason}</p>}
                  {row.internal_notes && <pre className="mt-3 mb-0 text-secondary">{row.internal_notes}</pre>}
                </Card.Body>
              </Card>
            </Col>
          </Row>
          <Card className="mt-3">
            <Card.Body>
              <Card.Title as="h2" className="h5">History</Card.Title>
              {(row.decisions || []).length === 0 && <p className="text-secondary">No decisions recorded yet.</p>}
              <ListGroup variant="flush" className="mb-3">
                {(row.decisions || []).map((item) => (
                  <ListGroup.Item key={item.decision_id}>
                    <strong>{item.actor_name || 'Administrator'}</strong> · {WORKFLOW_LABELS[item.previous_status || ''] || item.previous_status || '—'} → {WORKFLOW_LABELS[item.new_status] || item.new_status}
                    <div className="small text-secondary">{new Date(item.created_at).toLocaleString()}</div>
                    {item.reason && <div>Reason: {item.reason}</div>}
                    {item.eligibility_decision && <div>Decision: {item.eligibility_decision}</div>}
                    {item.internal_notes && <div>Note: {item.internal_notes}</div>}
                  </ListGroup.Item>
                ))}
              </ListGroup>
              <Card.Title as="h2" className="h5">Previous registrations</Card.Title>
              {(row.previous_registrations || []).length === 0 && <p className="text-secondary mb-0">No earlier registrations.</p>}
              <ListGroup variant="flush">
                {(row.previous_registrations || []).map((item) => (
                  <ListGroup.Item key={item.registration_id}>
                    <Link to={`/registrations/${item.registration_id}`}>{item.registration_number}</Link> · {item.tournament_title} · {WORKFLOW_LABELS[item.workflow_status] || item.workflow_status}
                    {item.assigned_category ? ` · ${item.assigned_category}` : ''}
                  </ListGroup.Item>
                ))}
              </ListGroup>
            </Card.Body>
          </Card>
        </>
      )}
      {action && current && (
        <Dialog title={current.label} onClose={() => setAction(null)}>
          <Form onSubmit={(event) => {
            event.preventDefault()
            decide.mutate({ action, reason, notes, override, category, identityStatus, eligibilityStatus, auctionEligibility })
          }}>
            {action === 'assign_category' && (
              <FloatingLabel controlId="decision-category" label="Category" className="mb-3">
                <Form.Select value={category} onChange={(event) => setCategory(event.target.value)} required>
                  <option value="">Choose</option>
                  {categories.map((item) => <option key={item.name}>{item.name}</option>)}
                </Form.Select>
              </FloatingLabel>
            )}
            {action === 'verify_identity' && (
              <FloatingLabel controlId="decision-identity" label="Identity" className="mb-3">
                <Form.Select value={identityStatus} onChange={(event) => setIdentityStatus(event.target.value)}>
                  <option value="VERIFIED">Verified</option>
                  <option value="UNVERIFIED">Unverified</option>
                  <option value="REJECTED">Rejected</option>
                </Form.Select>
              </FloatingLabel>
            )}
            {action === 'set_eligibility' && (
              <FloatingLabel controlId="decision-eligibility" label="Eligibility" className="mb-3">
                <Form.Select value={eligibilityStatus} onChange={(event) => setEligibilityStatus(event.target.value)}>
                  <option value="ELIGIBLE">Eligible</option>
                  <option value="INELIGIBLE">Ineligible</option>
                  <option value="NOT_REVIEWED">Not reviewed</option>
                </Form.Select>
              </FloatingLabel>
            )}
            {action === 'set_auction_eligibility' && (
              <FloatingLabel controlId="decision-auction" label="Auction eligibility" className="mb-3">
                <Form.Select value={auctionEligibility} onChange={(event) => setAuctionEligibility(event.target.value)}>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="NOT_REVIEWED">Not reviewed</option>
                </Form.Select>
              </FloatingLabel>
            )}
            <FloatingLabel controlId="decision-reason" label={current.needsReason ? 'Reason' : 'Reason (optional for most actions)'} className="mb-3">
              <Form.Control as="textarea" placeholder="Reason" style={{ height: 96 }} value={reason} onChange={(event) => setReason(event.target.value)} required={current.needsReason || override || (auctionEligibility === 'REJECTED' && action === 'set_auction_eligibility')} />
            </FloatingLabel>
            <FloatingLabel controlId="decision-note" label="Internal note" className="mb-3">
              <Form.Control as="textarea" placeholder="Internal note" style={{ height: 80 }} value={notes} onChange={(event) => setNotes(event.target.value)} required={action === 'add_note'} />
            </FloatingLabel>
            <Form.Check className="mb-3" label="Exceptional override" checked={override} onChange={(event) => setOverride(event.target.checked)} />
            {decide.isError && <ErrorText error={decide.error} />}
            <Button type="submit" disabled={decide.isPending}>{decide.isPending ? 'Saving…' : 'Confirm'}</Button>
          </Form>
        </Dialog>
      )}
    </section>
  )
}

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <>
      <dt className="col-sm-4 text-secondary">{label}</dt>
      <dd className="col-sm-8">{value ?? '—'}</dd>
    </>
  )
}
