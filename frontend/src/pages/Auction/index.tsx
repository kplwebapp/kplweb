import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Badge,
  Button,
  Card,
  Col,
  Container,
  FloatingLabel,
  Form,
  Modal,
  Pagination,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarDays, faCompress, faExpand, faLocationDot } from '@fortawesome/free-solid-svg-icons'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import PageShell from '@/components/common/PageShell'
import { auctionContent } from '@/content'
import EmptyState from '@/components/tournament/EmptyState'
import TeamBadge from '@/components/tournament/TeamBadge'
import { useAuctionLive } from '@/hooks/useAuctionLive'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  auctionPublicApi,
  type AuctionSnapshot,
  type LiveBid,
  type PublicAuctionSummary,
  type PublicLot,
  type PublicTeam,
} from '@/services/api/auctionApi'
import defaultTournamentImage from '@/assets/default-tournament.svg'
import { getUploadUrl } from '@/utils/activityImage'
import { formatAuctionDate, formatPoints, truncateAuctionText } from '@/utils/auctionText'
import { getProfilePhotoUrl, handleProfilePhotoError } from '@/utils/profilePhoto'
import './Auction.scss'

type ListState = { auctions: PublicAuctionSummary[]; error: string } | null

const CARD_BADGE: Record<PublicAuctionSummary['phase'], string> = {
  live: 'success',
  completed: 'secondary',
  upcoming: 'primary',
}

const LOT_BADGE: Record<string, string> = {
  ON_BLOCK: 'primary',
  SOLD: 'success',
  UNSOLD: 'secondary',
  PENDING: 'light',
}

function auctionImageSrc(path: string | null | undefined) {
  return path?.trim() ? getUploadUrl(path) : defaultTournamentImage
}

function auctionImageFallback(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.onerror = null
  event.currentTarget.src = defaultTournamentImage
}

function formatBirthDate(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function yesNo(value: string | null | undefined) {
  if (value === 'true' || value === 'Yes' || value === 'yes') return 'Yes'
  if (value === 'false' || value === 'No' || value === 'no') return 'No'
  return value?.trim() || '—'
}

function lotBadge(lot: PublicLot) {
  return LOT_BADGE[lot.status] ?? 'light'
}

export default function AuctionPage() {
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<ListState>(null)
  const selectedId = Number(params.get('id')) || null

  useEffect(() => {
    auctionPublicApi
      .list()
      .then((res) => setList({ auctions: res.data, error: '' }))
      .catch((err) => setList({ auctions: [], error: err instanceof Error ? err.message : 'Could not load auctions.' }))
  }, [])

  const { title, description, emptyMessage } = auctionContent

  if (selectedId) {
    return (
      <Container as="section" className="auction-page py-4">
        <AuctionBoard auctionId={selectedId} listError={list?.error} />
      </Container>
    )
  }

  return (
    <PageShell title={title} description={description}>
      {!list ? (
        <div className="text-center py-5"><Spinner animation="border" /></div>
      ) : list.error ? (
        <Card className="shadow-sm border-0">
          <Card.Body className="text-center text-danger py-5">{list.error}</Card.Body>
        </Card>
      ) : list.auctions.length === 0 ? (
        <EmptyState art="auction" title="No auctions yet" compact>
          {emptyMessage}
        </EmptyState>
      ) : (
        <Row xs={1} md={2} lg={3} className="g-4">
          {list.auctions.map((auction) => (
            <Col key={auction.auction_id}>
              <AuctionCard auction={auction} onOpen={() => setParams({ id: String(auction.auction_id) })} />
            </Col>
          ))}
        </Row>
      )}
    </PageShell>
  )
}

function AuctionCard({ auction, onOpen }: { auction: PublicAuctionSummary; onOpen: () => void }) {
  const blurb = truncateAuctionText(auction.description)
  const dateLabel = formatAuctionDate(auction.auction_date)

  return (
    <Card className="h-100 border-0 shadow-sm auction-card">
      <div className="auction-card__media">
        <Card.Img
          src={auctionImageSrc(auction.image_url)}
          onError={auctionImageFallback}
          alt=""
          className="auction-card__image"
        />
        <Badge bg={CARD_BADGE[auction.phase]} className="auction-card__status">{auction.status_label}</Badge>
      </div>
      <Card.Body className="d-flex flex-column">
        <Card.Title as="h2" className="h5 mb-2">{auction.title}</Card.Title>
        {(dateLabel || auction.venue) && (
          <div className="small text-muted mb-2">
            {[dateLabel, auction.venue].filter(Boolean).join(' · ')}
          </div>
        )}
        {blurb ? (
          <Card.Text className="text-muted small flex-grow-1">{blurb}</Card.Text>
        ) : (
          <div className="flex-grow-1" />
        )}
        <Button
          variant={auction.phase === 'completed' ? 'outline-primary' : 'primary'}
          className="w-100 mt-3"
          disabled={!auction.cta_enabled}
          onClick={onOpen}
        >
          {auction.cta_label}
        </Button>
      </Card.Body>
    </Card>
  )
}

function AuctionBoard({ auctionId, listError }: { auctionId: number; listError?: string }) {
  const live = useAuctionLive(auctionId)
  const boardRef = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const { emptyMessage } = auctionContent
  usePageTitle(live.snapshot?.auction.title ?? 'Auction')

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === boardRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen()
    else boardRef.current?.requestFullscreen?.()
  }, [])

  if (live.loading) {
    return <div className="text-center py-5"><Spinner animation="border" /></div>
  }

  if (!live.snapshot) {
    return (
      <Card className="shadow-sm border-0">
        <Card.Body className="text-center text-muted py-5">
          {live.error || listError || emptyMessage}
        </Card.Body>
      </Card>
    )
  }

  return (
    <div ref={boardRef} className={`auction-live${fullscreen ? ' auction-live--fullscreen' : ''}`}>
      <Board snapshot={live.snapshot} fullscreen={fullscreen} onToggleFullscreen={toggleFullscreen} />
    </div>
  )
}

type BoardProps = {
  snapshot: AuctionSnapshot
  fullscreen: boolean
  onToggleFullscreen: () => void
}

type LiveAuctionInfo = {
  highest: { amount: number; team_id: number; team_name: string } | null
  next_min_bid: number
  points_spent: number | null
  bids: LiveBid[]
}

function PlayerDetailPanel({
  player,
  title,
  live,
}: {
  player: PublicLot
  title?: string
  live?: LiveAuctionInfo | null
}) {
  const pointsValue =
    live?.points_spent != null
      ? live.points_spent
      : player.points_spent != null
        ? player.points_spent
        : player.sold_price

  return (
    <>
      <Card.Header className="bg-transparent">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <h2 className="h4 mb-0">{player.player_name}</h2>
          {title ? <Badge bg={live ? 'success' : 'info'}>{title}</Badge> : null}
        </div>
      </Card.Header>
      <Card.Body>
        <Row className="g-3 align-items-start">
          <Col sm={9}>
            {live ? (
              <div className="auction-live__bid-hero mb-3">
                <div className="auction-live__bid-label">
                  {live.highest ? 'Current bid' : 'Opening bid'}
                </div>
                <div className="auction-live__bid-value">
                  {formatPoints(live.highest ? live.highest.amount : pointsValue ?? 0)}
                </div>
                {live.highest ? (
                  <div className="small mt-1">
                    Leading: <strong>{live.highest.team_name}</strong>
                    <span className="text-muted"> · Next min {formatPoints(live.next_min_bid)}</span>
                  </div>
                ) : (
                  <div className="small text-muted mt-1">
                    Waiting for the first bid · Min {formatPoints(live.next_min_bid)}
                  </div>
                )}
              </div>
            ) : null}
            <Row className="g-3">
              <Col xs={12} md={6}>
                <dl className="auction-live__details mb-0">
                  <div>
                    <dt>Vibhaag</dt>
                    <dd>{player.vibhaag || '—'}</dd>
                  </div>
                  <div>
                    <dt>Birthdate</dt>
                    <dd>{formatBirthDate(player.date_of_birth)}</dd>
                  </div>
                  <div>
                    <dt>Batting style</dt>
                    <dd>{player.batting_style || '—'}</dd>
                  </div>
                  <div>
                    <dt>Bowling style</dt>
                    <dd>{player.bowling_style || '—'}</dd>
                  </div>
                </dl>
              </Col>
              <Col xs={12} md={6}>
                <dl className="auction-live__details mb-0">
                  <div>
                    <dt>Is wicketkeeper?</dt>
                    <dd>{yesNo(player.is_wicketkeeper)}</dd>
                  </div>
                  {live ? (
                    player.category ? (
                      <div>
                        <dt>Category</dt>
                        <dd>{player.category}</dd>
                      </div>
                    ) : null
                  ) : (
                    <div>
                      <dt>No. of points spent</dt>
                      <dd>{pointsValue != null ? formatPoints(pointsValue) : '—'}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Status</dt>
                    <dd>
                      <Badge bg={lotBadge(player)} text={player.status === 'PENDING' ? 'dark' : undefined}>
                        {player.status_label}
                      </Badge>
                      {player.status === 'SOLD' && player.team_name ? (
                        <span className="ms-2 small text-muted">to {player.team_name}</span>
                      ) : null}
                    </dd>
                  </div>
                  {!live && player.category ? (
                    <div>
                      <dt>Category</dt>
                      <dd>{player.category}</dd>
                    </div>
                  ) : null}
                </dl>
              </Col>
            </Row>
            {live && live.bids.length > 0 ? (
              <div className="auction-live__recent-bids mt-3">
                <div className="fw-semibold mb-2">Recent bids</div>
                <Table size="sm" responsive className="mb-0 align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Team</th>
                      <th className="text-end">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {live.bids.slice(0, 8).map((bid, index) => (
                      <tr key={`${bid.team_id}-${bid.amount}-${bid.placed_at}-${index}`}>
                        <td>{bid.team_name}</td>
                        <td className="text-end fw-semibold">{formatPoints(bid.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : null}
          </Col>
          <Col sm={3} className="text-center">
            <img
              src={getProfilePhotoUrl(player.profile_photo)}
              onError={handleProfilePhotoError}
              alt={player.player_name}
              className="auction-live__photo"
            />
          </Col>
        </Row>
      </Card.Body>
    </>
  )
}

const PLAYERS_PAGE_SIZE = 10

function RegisteredPlayersPanel({
  players,
  categories,
  activeLotId,
}: {
  players: PublicLot[]
  categories: AuctionSnapshot['categories']
  activeLotId: number | null
}) {
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)

  const categoryOptions = useMemo(() => {
    const names = new Set<string>()
    categories.forEach((c) => {
      if (c.name.trim()) names.add(c.name.trim())
    })
    players.forEach((p) => {
      if (p.category?.trim()) names.add(p.category.trim())
    })
    return Array.from(names).sort((a, b) => a.localeCompare(b))
  }, [categories, players])

  const filtered = useMemo(() => {
    if (category === 'all') return players
    if (category === 'uncategorised') return players.filter((p) => !p.category?.trim())
    return players.filter((p) => (p.category || '').trim() === category)
  }, [players, category])

  useEffect(() => {
    setPage(1)
  }, [category])

  const hasUncategorised = players.some((p) => !p.category?.trim())
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PLAYERS_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const rangeStart = total === 0 ? 0 : (safePage - 1) * PLAYERS_PAGE_SIZE + 1
  const rangeEnd = Math.min(safePage * PLAYERS_PAGE_SIZE, total)
  const pageRows = filtered.slice((safePage - 1) * PLAYERS_PAGE_SIZE, safePage * PLAYERS_PAGE_SIZE)

  const pageItems = useMemo(() => {
    const window = 5
    const start = Math.max(1, safePage - Math.floor(window / 2))
    const end = Math.min(totalPages, start + window - 1)
    const from = Math.max(1, end - window + 1)
    return Array.from({ length: end - from + 1 }, (_, i) => from + i)
  }, [safePage, totalPages])

  return (
    <Card className="border-0 shadow-sm auction-live__card auction-live__players-col w-100">
      <Card.Header className="bg-transparent">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <span className="fw-semibold">Registered players</span>
          <span className="small text-muted">
            {total === 0 ? '0 players' : `${rangeStart}–${rangeEnd} of ${total}`}
          </span>
        </div>
        <FloatingLabel controlId="auction-player-category" label="Category">
          <Form.Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter players by category"
          >
            <option value="all">All categories</option>
            {categoryOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {hasUncategorised && <option value="uncategorised">Uncategorised</option>}
          </Form.Select>
        </FloatingLabel>
      </Card.Header>
      <Card.Body className="p-0 auction-live__players-body">
        <div className="auction-live__player-table">
          <Table responsive hover className="mb-0 align-middle">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Player</th>
                <th>Vibhaag</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-3">
                    <EmptyState
                      art="auction"
                      title={players.length === 0 ? 'No players left in the list' : 'No players in this category'}
                      compact
                    >
                      {players.length === 0
                        ? 'The pool is empty for now — check back when more players are added.'
                        : 'Try another category to see more registered players.'}
                    </EmptyState>
                  </td>
                </tr>
              ) : (
                pageRows.map((lot) => (
                  <tr
                    key={lot.lot_id}
                    className={activeLotId === lot.lot_id ? 'auction-live__row--active' : undefined}
                  >
                    <td>{lot.lot_number}</td>
                    <td className="fw-semibold">{lot.player_name}</td>
                    <td>{lot.vibhaag || '—'}</td>
                    <td>
                      <Badge
                        bg={lotBadge(lot)}
                        text={lot.status === 'PENDING' ? 'dark' : undefined}
                      >
                        {lot.status_label}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
        {totalPages > 1 && (
          <div className="auction-live__players-pager d-flex justify-content-center p-2 border-top">
            <Pagination size="sm" className="mb-0">
              <Pagination.Prev
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              />
              {pageItems[0] > 1 && (
                <>
                  <Pagination.Item onClick={() => setPage(1)}>{1}</Pagination.Item>
                  {pageItems[0] > 2 && <Pagination.Ellipsis disabled />}
                </>
              )}
              {pageItems.map((p) => (
                <Pagination.Item key={p} active={p === safePage} onClick={() => setPage(p)}>
                  {p}
                </Pagination.Item>
              ))}
              {pageItems[pageItems.length - 1] < totalPages && (
                <>
                  {pageItems[pageItems.length - 1] < totalPages - 1 && <Pagination.Ellipsis disabled />}
                  <Pagination.Item onClick={() => setPage(totalPages)}>{totalPages}</Pagination.Item>
                </>
              )}
              <Pagination.Next
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              />
            </Pagination>
          </div>
        )}
      </Card.Body>
    </Card>
  )
}

function Board({ snapshot, fullscreen, onToggleFullscreen }: BoardProps) {
  const { auction, teams, pool, categories } = snapshot
  const listedPlayers = pool ?? snapshot.lots.filter((l) => l.status !== 'SOLD')
  // Prefer the SSE/API current lot; fall back to any ON_BLOCK row if the snapshot is briefly out of sync.
  const liveCurrent =
    snapshot.current ??
    snapshot.lots.find((l) => l.status === 'ON_BLOCK') ??
    null
  const liveInfo: LiveAuctionInfo | null =
    snapshot.current && liveCurrent && snapshot.current.lot_id === liveCurrent.lot_id
      ? {
          highest: snapshot.current.highest,
          next_min_bid: snapshot.current.next_min_bid,
          points_spent: snapshot.current.points_spent,
          bids: snapshot.current.bids ?? [],
        }
      : null
  // Live section shows only the one player currently on the block.
  const livePlayer = liveCurrent
  const liveTitle = liveCurrent ? 'Live auction' : undefined
  const activeLotId = liveCurrent?.lot_id ?? null
  const dateLabel = formatAuctionDate(auction.auction_date)

  return (
    <>
      <div className="auction-live__header">
        <h1 className="page-heading__title mb-0">{auction.title}</h1>
        {document.fullscreenEnabled && (
          <Button
            variant="link"
            className="auction-live__fullscreen"
            onClick={onToggleFullscreen}
            aria-label={fullscreen ? 'Exit full screen' : 'View full screen'}
          >
            <FontAwesomeIcon icon={fullscreen ? faCompress : faExpand} />
          </Button>
        )}
      </div>

      <div className="auction-live__meta">
        {dateLabel && (
          <span>
            <FontAwesomeIcon icon={faCalendarDays} className="me-2" aria-hidden />
            {dateLabel}
          </span>
        )}
        {auction.venue && (
          <span>
            <FontAwesomeIcon icon={faLocationDot} className="me-2" aria-hidden />
            {auction.venue}
          </span>
        )}
      </div>

      {auction.status === 'PAUSED' && (
        <div className="auction-live__paused mb-3">The auction is paused</div>
      )}

      <Row className="g-3 mb-4 auction-live__board-row">
        <Col lg={5} className="d-flex">
          <RegisteredPlayersPanel
            players={listedPlayers}
            categories={categories}
            activeLotId={activeLotId}
          />
        </Col>

        <Col lg={7} className="d-flex">
          <Card
            key={livePlayer ? `live-${livePlayer.lot_id}-${livePlayer.status}` : 'live-empty'}
            className="border-0 shadow-sm auction-live__card auction-live__spotlight auction-live__stage w-100"
          >
            {livePlayer ? (
              <PlayerDetailPanel player={livePlayer} title={liveTitle} live={liveInfo} />
            ) : (
              <Card.Body className="py-4 d-flex align-items-center justify-content-center">
                <EmptyState art="auction" title="Waiting for the next player" compact>
                  When the auctioneer puts a player on the block, their details appear here.
                </EmptyState>
              </Card.Body>
            )}
          </Card>
        </Col>
      </Row>

      <section className="mb-2">
        <h2 className="h5 mb-3">Teams</h2>
        <Row xs={1} md={2} lg={3} className="g-3">
          {teams.map((team) => (
            <Col key={team.team_id}>
              <TeamCard team={team} />
            </Col>
          ))}
          {teams.length === 0 && (
            <Col xs={12}>
              <EmptyState art="teams" title="No teams in this auction yet" compact>
                Participating teams will appear here once they are added to the auction.
              </EmptyState>
            </Col>
          )}
        </Row>
      </section>
    </>
  )
}

function TeamCard({ team }: { team: PublicTeam }) {
  const [showPlayers, setShowPlayers] = useState(false)
  const selected = team.players_bought
  const remaining = Math.max(0, team.slots_left)
  const chartData = [
    { name: 'Selected', value: selected || 0 },
    { name: 'Remaining', value: remaining || 0 },
  ]
  const hasSquad = selected + remaining > 0

  return (
    <>
      <Card className="border-0 shadow-sm h-100 auction-live__team-card">
        <Card.Body className="d-flex flex-column">
          <div className="d-flex align-items-center gap-2 mb-3">
            <TeamBadge name={team.team_name} logo={team.team_logo} size={40} />
            <div className="fw-semibold text-truncate">{team.team_name}</div>
          </div>
          <div className="d-flex align-items-center gap-3">
            <div className="auction-live__donut" aria-hidden={!hasSquad}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={hasSquad ? chartData : [{ name: 'Empty', value: 1 }]}
                    dataKey="value"
                    innerRadius="68%"
                    outerRadius="95%"
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {hasSquad ? (
                      <>
                        <Cell fill="#1e5bb8" />
                        <Cell fill="#d9e4f5" />
                      </>
                    ) : (
                      <Cell fill="#e9ecef" />
                    )}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="list-unstyled small mb-0 auction-live__team-stats">
              <li>
                <span className="text-muted">Points remaining</span>
                <strong>{formatPoints(team.remaining)}</strong>
              </li>
              <li>
                <span className="text-muted">Players selected</span>
                <strong>{selected}</strong>
              </li>
              <li>
                <span className="text-muted">Players remaining</span>
                <strong>{remaining}</strong>
              </li>
            </ul>
          </div>
          <Button
            size="sm"
            variant="outline-primary"
            className="mt-3 align-self-start"
            onClick={() => setShowPlayers(true)}
          >
            View team players
          </Button>
        </Card.Body>
      </Card>

      <Modal show={showPlayers} onHide={() => setShowPlayers(false)} centered>
        <Modal.Header closeButton className="align-items-center">
          <Modal.Title as="h5" className="d-flex align-items-center gap-2 mb-0">
            <TeamBadge name={team.team_name} logo={team.team_logo} size={40} />
            <span>{team.team_name}</span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-0">
          {team.players.length === 0 ? (
            <div className="p-3">
              <EmptyState art="teams" title="No players selected yet" compact>
                Bought players for this team will show up here.
              </EmptyState>
            </div>
          ) : (
            <Table responsive hover className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Player</th>
                  <th>Category</th>
                  <th className="text-end">Points spent</th>
                </tr>
              </thead>
              <tbody>
                {team.players.map((player) => (
                  <tr key={player.lot_id}>
                    <td className="fw-semibold">{player.player_name}</td>
                    <td>{player.category || '—'}</td>
                    <td className="text-end">{formatPoints(player.sold_price)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Modal.Body>
      </Modal>
    </>
  )
}
