import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Badge, Breadcrumb, Button, Container, Dropdown, FloatingLabel, Form, ListGroup, Nav, Navbar, Stack } from 'react-bootstrap'
import { api, can, session, type AdminContext, type AuthUser } from '../api'

const NAV = [
  { to: '/', label: 'Dashboard', end: true, permission: 'dashboard:read' },
  { to: '/organizations', label: 'Organizations', end: false, permission: 'organizations:read' },
  { to: '/seasons', label: 'Seasons', end: false, permission: 'seasons:read' },
  { to: '/registrations', label: 'Registrations', end: false, permission: 'registrations:read' },
]

const stored = (key: string) => sessionStorage.getItem(key) || ''

export function AdminShell({ user }: { user: AuthUser }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(localStorage.getItem('kpl.admin.sidebar') === 'collapsed')
  const [theme, setTheme] = useState(document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light')
  const [organizationId, setOrganizationId] = useState(stored('kpl.admin.organizationId'))
  const [seasonId, setSeasonId] = useState(stored('kpl.admin.seasonId'))
  const [eventId, setEventId] = useState(stored('kpl.admin.eventId'))
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const context = useQuery({
    queryKey: ['admin-context'],
    queryFn: () => api<AdminContext>('/api/v1/admin/context'),
  })
  const results = useQuery({
    queryKey: ['admin-search', search, organizationId],
    queryFn: () => api<{
      registrations: { registration_id: number; registration_number: string; full_name: string }[]
      tournaments: { event_id: number; title: string }[]
      teams: { team_id: number; team_name: string }[]
      players: { user_id: number; full_name: string }[]
    }>(`/api/v1/admin/search?q=${encodeURIComponent(search)}${organizationId ? `&organizationId=${organizationId}` : ''}`),
    enabled: search.trim().length >= 2,
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    document.documentElement.style.colorScheme = theme
    localStorage.setItem('kpl.admin.theme', theme)
  }, [theme])

  const data = context.data?.data
  const crumbs = location.pathname.split('/').filter(Boolean)
  const legacy = import.meta.env.VITE_LEGACY_ADMIN_URL || 'http://localhost:5173/admin'
  const found = results.data?.data

  const chooseOrg = (value: string) => {
    setOrganizationId(value)
    sessionStorage.setItem('kpl.admin.organizationId', value)
  }

  const signOut = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
    session.clear()
    navigate('/login')
  }

  return (
    <div className="d-flex min-vh-100 admin-frame">
      <aside className={`admin-sidebar text-white p-3 ${collapsed ? 'collapsed' : ''}`}>
        <Stack direction="horizontal" gap={2} className="mb-3">
          <Badge bg="warning" text="dark">KPL</Badge>
          <strong className="brand-name">Administration</strong>
        </Stack>
        <Nav className="flex-column gap-1">
          {NAV.filter((item) => can(user, item.permission)).map((item) => (
            <Nav.Link key={item.to} as={NavLink} to={item.to} end={item.end} className="d-flex justify-content-between align-items-center">
              <span className="nav-label">{item.label}</span>
              {item.to === '/registrations' && data?.pendingApprovals ? <Badge bg="warning" text="dark">{data.pendingApprovals}</Badge> : null}
            </Nav.Link>
          ))}
          <Nav.Link href={legacy} className="nav-label">Tournament desk</Nav.Link>
        </Nav>
      </aside>
      <div className="flex-grow-1 min-w-0">
        <Navbar className="admin-topbar border-bottom px-3 py-2 gap-2 flex-wrap">
          <Button variant="outline-secondary" size="sm" aria-label="Collapse sidebar" onClick={() => {
            const next = !collapsed
            setCollapsed(next)
            localStorage.setItem('kpl.admin.sidebar', next ? 'collapsed' : 'open')
          }}>Menu</Button>
          <FloatingLabel controlId="shell-organization" label="Organization">
            <Form.Select value={organizationId} onChange={(event) => chooseOrg(event.target.value)}>
              <option value="">All in scope</option>
              {data?.organizations.map((org) => <option key={org.organization_id} value={org.organization_id}>{org.name}</option>)}
            </Form.Select>
          </FloatingLabel>
          <FloatingLabel controlId="shell-season" label="Season">
            <Form.Select value={seasonId} onChange={(event) => {
              setSeasonId(event.target.value)
              sessionStorage.setItem('kpl.admin.seasonId', event.target.value)
            }}>
              <option value="">All seasons</option>
              {data?.seasons.filter((season) => !organizationId || String(season.organization_id) === organizationId).map((season) => (
                <option key={season.competition_season_id} value={season.competition_season_id}>{season.name}</option>
              ))}
            </Form.Select>
          </FloatingLabel>
          <FloatingLabel controlId="shell-tournament" label="Tournament">
            <Form.Select value={eventId} onChange={(event) => {
              setEventId(event.target.value)
              sessionStorage.setItem('kpl.admin.eventId', event.target.value)
            }}>
              <option value="">All tournaments</option>
              {data?.tournaments.filter((item) => !organizationId || String(item.organization_id) === organizationId).map((item) => (
                <option key={item.event_id} value={item.event_id}>{item.title}</option>
              ))}
            </Form.Select>
          </FloatingLabel>
          <div className="position-relative flex-grow-1" style={{ minWidth: 220 }}>
            <FloatingLabel controlId="shell-search" label="Search players, registrations, teams">
              <Form.Control
                value={search}
                placeholder="Search players, registrations, teams"
                onChange={(event) => { setSearch(event.target.value); setSearchOpen(true) }}
                onFocus={() => setSearchOpen(true)}
              />
            </FloatingLabel>
            {searchOpen && search.trim().length >= 2 && found && (
              <ListGroup className="search-panel shadow">
                {found.registrations.map((item) => (
                  <ListGroup.Item key={item.registration_id} action onClick={() => { setSearchOpen(false); navigate(`/registrations/${item.registration_id}`) }}>
                    {item.registration_number} · {item.full_name}
                  </ListGroup.Item>
                ))}
                {found.tournaments.map((item) => <ListGroup.Item key={item.event_id}>{item.title}</ListGroup.Item>)}
                {found.teams.map((item) => <ListGroup.Item key={item.team_id}>{item.team_name}</ListGroup.Item>)}
                {found.players.map((item) => <ListGroup.Item key={item.user_id}>{item.full_name}</ListGroup.Item>)}
                {!found.registrations.length && !found.teams.length && !found.tournaments.length && !found.players.length && (
                  <ListGroup.Item>No matches</ListGroup.Item>
                )}
              </ListGroup>
            )}
          </div>
          <Dropdown>
            <Dropdown.Toggle variant="outline-secondary" size="sm">
              {data?.unreadNotifications ? `${data.unreadNotifications} alerts` : 'Alerts'}
            </Dropdown.Toggle>
            <Dropdown.Menu align="end" style={{ minWidth: 280 }}>
              {(data?.notifications || []).map((item) => (
                <Dropdown.ItemText key={item.notification_id}>
                  <strong>{item.title}</strong>
                  <div className="small text-secondary">{item.message}</div>
                </Dropdown.ItemText>
              ))}
              {!data?.notifications.length && <Dropdown.ItemText>No notifications</Dropdown.ItemText>}
            </Dropdown.Menu>
          </Dropdown>
          <Button variant="outline-primary" size="sm" onClick={() => navigate('/registrations?workflowStatus=PENDING_REVIEW')}>
            {data?.pendingApprovals ?? 0} pending
          </Button>
          <Button variant="outline-secondary" size="sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
          <Dropdown>
            <Dropdown.Toggle variant="outline-secondary" size="sm">{user.full_name || user.email}</Dropdown.Toggle>
            <Dropdown.Menu align="end">
              <Dropdown.Header>{user.email}<br />{user.roles?.join(', ')}</Dropdown.Header>
              <Dropdown.Item onClick={signOut}>Sign out</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </Navbar>
        <Breadcrumb className="px-3 pt-3 mb-0">
          <Breadcrumb.Item active={!crumbs.length}>Administration</Breadcrumb.Item>
          {crumbs.map((crumb) => <Breadcrumb.Item key={crumb} active>{crumb}</Breadcrumb.Item>)}
        </Breadcrumb>
        <Container fluid className="py-3">
          <Outlet context={{ user, organizationId, seasonId, eventId }} />
        </Container>
      </div>
    </div>
  )
}

export type ShellContext = { user: AuthUser; organizationId: string; seasonId: string; eventId: string }
