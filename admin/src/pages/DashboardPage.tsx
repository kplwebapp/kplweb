import { Link, useOutletContext } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, Col, Row } from 'react-bootstrap'
import { api, type DashboardData } from '../api'
import type { ShellContext } from '../layout/AdminShell'
import { ErrorText, Loading, PageHeader } from '../components'

const CARDS: { key: string; label: string }[] = [
  { key: 'totalPlayers', label: 'Total players' },
  { key: 'verifiedPlayers', label: 'Verified players' },
  { key: 'registeredPlayers', label: 'Registered players' },
  { key: 'pendingApprovals', label: 'Pending approvals' },
  { key: 'approvedPlayers', label: 'Approved players' },
  { key: 'rejectedPlayers', label: 'Rejected players' },
  { key: 'activeSeasons', label: 'Active seasons' },
  { key: 'activeTournaments', label: 'Active tournaments' },
  { key: 'registeredTeams', label: 'Registered teams' },
  { key: 'upcomingMatches', label: 'Upcoming matches' },
  { key: 'liveMatches', label: 'Live matches' },
  { key: 'completedMatches', label: 'Completed matches' },
  { key: 'upcomingAuctions', label: 'Upcoming auctions' },
  { key: 'liveAuctions', label: 'Live auctions' },
  { key: 'pendingResultApprovals', label: 'Pending result approvals' },
  { key: 'pendingTeamAllocations', label: 'Pending team allocations' },
]

export function DashboardPage() {
  const { organizationId } = useOutletContext<ShellContext>()
  const query = useQuery({
    queryKey: ['dashboard', organizationId],
    queryFn: () => api<DashboardData>(`/api/v1/admin/dashboard${organizationId ? `?organizationId=${organizationId}` : ''}`),
  })
  const data = query.data?.data

  return (
    <section>
      <PageHeader eyebrow="Overview" title="Dashboard">
        <Link className="btn btn-primary" to="/seasons">Create season</Link>
        <Link className="btn btn-outline-primary" to="/registrations?workflowStatus=PENDING_REVIEW">Approve registrations</Link>
        <Link className="btn btn-outline-primary" to="/organizations">Organizations</Link>
      </PageHeader>
      {query.isLoading && <Loading label="Loading dashboard…" />}
      {query.isError && <ErrorText error={query.error} />}
      {data && (
        <>
          <Row className="g-3">
            {CARDS.map((card) => (
              <Col key={card.key} xs={6} lg={3}>
                <Card className="h-100">
                  <Card.Body>
                    <Card.Text className="text-secondary small mb-1">{card.label}</Card.Text>
                    <Card.Title className="display-6 mb-0">{data.totals[card.key] ?? 0}</Card.Title>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
          <Row className="g-3 mt-1">
            <Chart title="Registration trend" data={data.registrationTrend} x="month" y="count" />
            <Chart title="Category registrations" data={data.categoryRegistrations} x="category" y="count" />
            <Chart title="Gender participation" data={data.genderParticipation} x="gender" y="count" />
            <Chart title="Tournament participation" data={data.tournamentParticipation} x="tournament" y="count" />
            <Chart title="Team distribution" data={data.teamDistribution} x="team" y="players" />
            <Chart title="Match completion" data={data.matchCompletion} x="status" y="count" />
            <Chart title="Auction spending" data={data.auctionSpending} x="team" y="spent" />
            <Chart title="Tournament performance" data={data.tournamentPerformance} x="tournament" y="completed" />
          </Row>
        </>
      )}
    </section>
  )
}

function Chart({ title, data, x, y }: { title: string; data: object[]; x: string; y: string }) {
  return (
    <Col md={6}>
      <Card className="h-100">
        <Card.Body>
          <Card.Title as="h2" className="h6">{title}</Card.Title>
          {data.length === 0 ? <p className="text-secondary mb-0">No records yet.</p> : (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey={x} hide={data.length > 8} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey={y} fill="var(--kpl-chart)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card.Body>
      </Card>
    </Col>
  )
}
