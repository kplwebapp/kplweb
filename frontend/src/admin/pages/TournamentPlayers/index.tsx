import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Badge, Button, Spinner, Table } from 'react-bootstrap'
import PageHeader, { AdminSection } from '@/admin/components/common/PageHeader'
import { ADMIN_BASE, playersPath } from '@/admin/config/sidebar'
import { useAdminContext } from '@/admin/context'
import EmptyState from '@/components/tournament/EmptyState'
import { adminActivitiesApi, type Activity, type RegisteredPlayer } from '@/services/api/activitiesApi'
import { formatEventDateRange } from '@/utils/eventDate'
import { CRICKET_CATEGORY_SLUG, CRICKET_SKILL_LABELS } from '@/constants/cricketSkills'

const STATUS_BADGE: Record<Activity['status'], string> = {
  UPCOMING: 'primary',
  ONGOING: 'success',
  PAST: 'secondary',
}

const registrationBadge = (status: string) => {
  if (status === 'CONFIRMED' || status === 'REGISTERED') return 'success'
  if (status === 'REJECTED') return 'danger'
  return 'warning'
}

const paymentBadge = (status?: string) => {
  if (status === 'PAYMENT_CONFIRMED' || status === 'NOT_REQUIRED') return 'success'
  if (status === 'PAYMENT_SUBMITTED') return 'info'
  if (status === 'PAYMENT_REJECTED') return 'danger'
  if (status === 'AWAITING_PAYMENT') return 'warning'
  return 'secondary'
}

/** /admin/players/:category — tournaments in a category, each with a "View Players" button. */
export function TournamentsForPlayersPage() {
  const { category: slug = '' } = useParams()
  const { categories, categoriesLoaded } = useAdminContext()
  const category = categories.TOURNAMENT.find((c) => c.slug === slug)
  const categoryId = category?.category_id

  const [result, setResult] = useState<{ categoryId: number; items: Activity[]; error: string } | null>(null)

  useEffect(() => {
    if (!categoryId) return
    let cancelled = false
    adminActivitiesApi
      .list({ kind: 'TOURNAMENT', categoryId })
      .then((res) => { if (!cancelled) setResult({ categoryId, items: res.data, error: '' }) })
      .catch((err) => {
        if (!cancelled) setResult({ categoryId, items: [], error: err instanceof Error ? err.message : 'Failed to load.' })
      })
    return () => { cancelled = true }
  }, [categoryId])

  if (!categoriesLoaded) return <div className="text-center py-5"><Spinner animation="border" /></div>
  if (!category) {
    return <AdminSection><Alert variant="warning">This tournament category doesn't exist or has been hidden.</Alert></AdminSection>
  }

  const current = result?.categoryId === categoryId ? result : null

  return (
    <AdminSection>
      <PageHeader
        title={`${category.name} Players`}
        description={`Choose a ${category.name.toLowerCase()} tournament to see the players who registered for it.`}
      />

      {!current ? (
        <div className="text-center py-5"><Spinner animation="border" /></div>
      ) : current.error ? (
        <Alert variant="danger">{current.error}</Alert>
      ) : current.items.length === 0 ? (
        <EmptyState
          art="standings"
          title={`No ${category.name.toLowerCase()} tournaments yet`}
          compact
          className="tournament-empty--admin"
        >
          Add one under Tournaments → {category.name}.
        </EmptyState>
      ) : (
        <Table responsive hover className="bg-white shadow-sm align-middle">
          <thead className="table-light">
            <tr>
              <th>Tournament Title</th>
              <th>Tournament Date</th>
              <th>Venue</th>
              <th className="text-end">Action</th>
            </tr>
          </thead>
          <tbody>
            {current.items.map((item) => (
              <tr key={item.event_id}>
                <td className="fw-semibold">
                  {item.title}{' '}
                  <Badge bg={STATUS_BADGE[item.status]} className="ms-1 fw-normal">{item.status.toLowerCase()}</Badge>
                  {item.requires_payment && (
                    <Badge bg="warning" text="dark" className="ms-1 fw-normal">
                      Paid{item.registration_fee != null ? ` · ₹${Number(item.registration_fee)}` : ''}
                    </Badge>
                  )}
                </td>
                <td className="text-nowrap">{formatEventDateRange(item.event_date, item.end_date) || 'Date TBA'}</td>
                <td>{item.venue || '—'}</td>
                <td className="text-end">
                  <Link to={`${playersPath(category.slug)}/${item.event_id}`} className="btn btn-sm btn-primary">
                    View Players
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </AdminSection>
  )
}

const playerName = (p: RegisteredPlayer) =>
  p.full_name?.trim() || [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email

/** /admin/players/:category/:tournamentId — players registered for one tournament. */
export function TournamentRegistrationsPage() {
  const { category: slug = '', tournamentId = '' } = useParams()
  const id = Number(tournamentId)

  const [result, setResult] = useState<
    { id: number; tournament: Activity | null; players: RegisteredPlayer[]; error: string } | null
  >(null)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const reload = () => {
    if (!id) return
    adminActivitiesApi
      .listRegistrations(id)
      .then((res) => setResult({ id, ...res.data, error: '' }))
      .catch((err) => {
        setResult({
          id,
          tournament: result?.tournament ?? null,
          players: result?.players ?? [],
          error: err instanceof Error ? err.message : 'Failed to load.',
        })
      })
  }

  useEffect(() => {
    if (!id) return
    let cancelled = false
    adminActivitiesApi
      .listRegistrations(id)
      .then((res) => { if (!cancelled) setResult({ id, ...res.data, error: '' }) })
      .catch((err) => {
        if (!cancelled) {
          setResult({ id, tournament: null, players: [], error: err instanceof Error ? err.message : 'Failed to load.' })
        }
      })
    return () => { cancelled = true }
  }, [id])

  const runAction = async (registrationId: number, action: 'confirm' | 'reject') => {
    const player = result?.players.find((p) => p.registration_id === registrationId)
    if (!player) return
    const needsPaymentCheck =
      action === 'confirm' &&
      player.payment_required &&
      player.payment_status === 'PAYMENT_SUBMITTED'
    const message =
      action === 'confirm'
        ? needsPaymentCheck
          ? `Confirm that payment from ${playerName(player)} (ref: ${player.payment_reference || '—'}) appears in your account, and approve this registration?`
          : `Confirm registration for ${playerName(player)}?`
        : `Reject registration for ${playerName(player)}?`
    if (!window.confirm(message)) return

    setBusyId(registrationId)
    setActionError('')
    try {
      if (action === 'confirm') await adminActivitiesApi.confirmRegistration(id, registrationId)
      else await adminActivitiesApi.rejectRegistration(id, registrationId)
      reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusyId(null)
    }
  }

  const backLink = (
    <Link to={slug ? playersPath(slug) : ADMIN_BASE} className="btn btn-sm btn-outline-secondary">
      ← Back to tournaments
    </Link>
  )

  if (!id || (result?.id === id && !result.tournament)) {
    return (
      <AdminSection>
        <Alert variant="warning">{result?.error || 'Tournament not found.'}</Alert>
        {backLink}
      </AdminSection>
    )
  }

  if (result?.id !== id) return <div className="text-center py-5"><Spinner animation="border" /></div>

  const { tournament, players } = result
  const isCricket = tournament?.category_slug === CRICKET_CATEGORY_SLUG
  const showPayment = Boolean(tournament?.requires_payment) || players.some((p) => p.payment_required)
  const columnCount = (isCricket ? 6 + CRICKET_SKILL_LABELS.length : 6) + (showPayment ? 2 : 1)
  const meta = [
    tournament?.category_name,
    formatEventDateRange(tournament?.event_date, tournament?.end_date),
    tournament?.venue,
  ].filter(Boolean).join(' · ')

  return (
    <AdminSection>
      <PageHeader
        title="Players"
        description={[tournament?.title, meta].filter(Boolean).join(' · ')}
        actions={backLink}
      />

      {showPayment && (
        <Alert variant="light" className="border mb-3">
          For paid tournaments, verify the payment in your account first, then use <strong>Confirm payment &amp; approve</strong>.
          Registration stays pending until you confirm.
        </Alert>
      )}
      {actionError && <Alert variant="danger" onClose={() => setActionError('')} dismissible>{actionError}</Alert>}

      <Table responsive hover className="bg-white shadow-sm align-middle">
        <thead className="table-light">
          <tr>
            <th style={{ width: 60 }}>#</th>
            <th>Player</th>
            <th>Email</th>
            <th>Mobile</th>
            <th>Vibhaag</th>
            {isCricket && CRICKET_SKILL_LABELS.map(({ key, label }) => <th key={key}>{label}</th>)}
            <th>Status</th>
            {showPayment && <th>Payment</th>}
            <th>Registered On</th>
            <th className="text-end">Action</th>
          </tr>
        </thead>
        <tbody>
          {players.length === 0 ? (
            <tr>
              <td colSpan={columnCount + 1} className="p-3">
                <EmptyState art="teams" title="No players registered yet" compact className="tournament-empty--admin">
                  Registrations for this tournament will appear here.
                </EmptyState>
              </td>
            </tr>
          ) : (
            players.map((p, index) => {
              const canConfirm =
                p.status !== 'CONFIRMED' &&
                p.status !== 'REJECTED' &&
                (!p.payment_required ||
                  p.payment_status === 'PAYMENT_SUBMITTED' ||
                  p.payment_status === 'PAYMENT_CONFIRMED' ||
                  p.payment_status === 'NOT_REQUIRED')
              const canReject = p.status !== 'CONFIRMED' && p.status !== 'REJECTED'
              return (
                <tr key={p.registration_id}>
                  <td>{index + 1}</td>
                  <td className="fw-semibold">{playerName(p)}</td>
                  <td>{p.email}</td>
                  <td>{p.mobile || '—'}</td>
                  <td>{p.vibhaag || '—'}</td>
                  {isCricket && CRICKET_SKILL_LABELS.map(({ key }) => (
                    <td key={key} className="text-nowrap">{p.cricket_skills?.[key] ?? '—'}</td>
                  ))}
                  <td>
                    <Badge bg={registrationBadge(p.status)} className="fw-normal text-uppercase">
                      {p.status.replace(/_/g, ' ').toLowerCase()}
                    </Badge>
                  </td>
                  {showPayment && (
                    <td>
                      <div>
                        <Badge bg={paymentBadge(p.payment_status)} className="fw-normal text-uppercase">
                          {(p.payment_status || '—').replace(/_/g, ' ').toLowerCase()}
                        </Badge>
                      </div>
                      {p.payment_amount != null && (
                        <div className="small text-muted">₹{Number(p.payment_amount).toFixed(2)}</div>
                      )}
                      {p.payment_method && <div className="small text-muted">{p.payment_method}</div>}
                      {p.payment_reference && (
                        <div className="small"><code>{p.payment_reference}</code></div>
                      )}
                    </td>
                  )}
                  <td>{new Date(p.registered_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-2">
                      {canConfirm && (
                        <Button
                          size="sm"
                          variant="success"
                          disabled={busyId === p.registration_id}
                          onClick={() => void runAction(p.registration_id, 'confirm')}
                        >
                          {p.payment_required ? 'Confirm payment & approve' : 'Approve'}
                        </Button>
                      )}
                      {canReject && (
                        <Button
                          size="sm"
                          variant="outline-danger"
                          disabled={busyId === p.registration_id}
                          onClick={() => void runAction(p.registration_id, 'reject')}
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </Table>
    </AdminSection>
  )
}
