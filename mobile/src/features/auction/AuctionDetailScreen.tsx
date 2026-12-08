import { useEffect, useMemo, useState } from 'react'
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Screen } from '@/components/ui/Screen'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useAuctionAccess, useAuctionSnapshot } from '@/hooks/useKplData'
import { useAuth } from '@/services/AuthProvider'
import type { PublicAuctionTeam, PublicLot } from '@/services/api/kplApi'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'
import { formatBirthDate, formatPoints, yesNo } from '@/utils/auctionFormat'
import { resolveMediaUrl } from '@/utils/mediaUrl'

const PLAYERS_PAGE_SIZE = 10

function lotTone(status: string): 'live' | 'success' | 'neutral' | 'gold' {
  const s = status.toUpperCase()
  if (s === 'ON_BLOCK') return 'live'
  if (s === 'SOLD') return 'success'
  if (s === 'PENDING') return 'gold'
  return 'neutral'
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme()
  return (
    <View style={styles.detailRow}>
      <AppText muted variant="caption">
        {label}
      </AppText>
      <AppText weight="600">{value}</AppText>
    </View>
  )
}

function PlayerSpotlight({
  player,
  live,
}: {
  player: PublicLot
  live: {
    highest: { amount: number; team_name: string } | null
    next_min_bid: number
    points_spent: number | null
    bids: { amount: number; team_id: number; team_name: string; placed_at: string }[]
  } | null
}) {
  const { theme } = useTheme()
  const photo = resolveMediaUrl(player.profile_photo)
  const pointsValue =
    live?.points_spent != null
      ? live.points_spent
      : player.points_spent != null
        ? player.points_spent
        : player.sold_price

  return (
    <Card>
      <View style={styles.spotlightHeader}>
        <AppText weight="700" variant="subtitle" style={{ flex: 1 }}>
          {player.player_name}
        </AppText>
        <StatusBadge label={live ? 'Live auction' : player.status_label} tone={live ? 'live' : lotTone(player.status)} />
      </View>

      <View style={styles.spotlightBody}>
        <View style={{ flex: 1, gap: spacing.sm }}>
          {live ? (
            <View style={[styles.bidHero, { backgroundColor: theme.colors.primary }]}>
              <AppText variant="caption" color="#FFF8EC">
                {live.highest ? 'Current bid' : 'Opening bid'}
              </AppText>
              <AppText variant="title" weight="700" color="#FFFFFF">
                {formatPoints(live.highest ? live.highest.amount : pointsValue ?? 0)}
              </AppText>
              {live.highest ? (
                <AppText variant="caption" color="#FFF8EC">
                  Leading: {live.highest.team_name} · Next min {formatPoints(live.next_min_bid)}
                </AppText>
              ) : (
                <AppText variant="caption" color="#FFF8EC">
                  Waiting for the first bid · Min {formatPoints(live.next_min_bid)}
                </AppText>
              )}
            </View>
          ) : null}

          <View style={styles.detailsGrid}>
            <DetailRow label="Vibhaag" value={player.vibhaag || '—'} />
            <DetailRow label="Birthdate" value={formatBirthDate(player.date_of_birth)} />
            <DetailRow label="Batting" value={player.batting_style || '—'} />
            <DetailRow label="Bowling" value={player.bowling_style || '—'} />
            <DetailRow label="Wicketkeeper" value={yesNo(player.is_wicketkeeper)} />
            <DetailRow label="Category" value={player.category || '—'} />
            <DetailRow label="Status" value={player.status_label} />
            {!live ? (
              <DetailRow
                label="Points spent"
                value={pointsValue != null ? formatPoints(pointsValue) : '—'}
              />
            ) : null}
          </View>

          {live && live.bids.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <AppText weight="700">Recent bids</AppText>
              {live.bids.slice(0, 8).map((bid, index) => (
                <View key={`${bid.team_id}-${bid.amount}-${bid.placed_at}-${index}`} style={styles.bidRow}>
                  <AppText>{bid.team_name}</AppText>
                  <AppText weight="700">{formatPoints(bid.amount)}</AppText>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={[styles.photoWrap, { backgroundColor: theme.colors.border }]}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
          ) : (
            <AppText muted variant="caption">
              No photo
            </AppText>
          )}
        </View>
      </View>
    </Card>
  )
}

function RegisteredPlayers({
  players,
  categories,
  activeLotId,
}: {
  players: PublicLot[]
  categories: { auction_category_id: number; name: string }[]
  activeLotId: number | null
}) {
  const { theme } = useTheme()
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

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PLAYERS_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * PLAYERS_PAGE_SIZE, safePage * PLAYERS_PAGE_SIZE)
  const hasUncategorised = players.some((p) => !p.category?.trim())
  const rangeStart = total === 0 ? 0 : (safePage - 1) * PLAYERS_PAGE_SIZE + 1
  const rangeEnd = Math.min(safePage * PLAYERS_PAGE_SIZE, total)

  const chips = [
    { key: 'all', label: 'All' },
    ...categoryOptions.map((name) => ({ key: name, label: name })),
    ...(hasUncategorised ? [{ key: 'uncategorised', label: 'Uncategorised' }] : []),
  ]

  return (
    <Card>
      <View style={styles.playersHeader}>
        <AppText weight="700">Registered players</AppText>
        <AppText muted variant="caption">
          {total === 0 ? '0 players' : `${rangeStart}–${rangeEnd} of ${total}`}
        </AppText>
      </View>

      <View style={styles.chipRow}>
        {chips.map((chip) => {
          const active = category === chip.key
          return (
            <Pressable
              key={chip.key}
              onPress={() => setCategory(chip.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <AppText variant="caption" weight="600" color={active ? '#FFFFFF' : theme.colors.text}>
                {chip.label}
              </AppText>
            </Pressable>
          )
        })}
      </View>

      {pageRows.length === 0 ? (
        <EmptyState
          art="auction"
          title={players.length === 0 ? 'No players left in the list' : 'No players in this category'}
          description={
            players.length === 0
              ? 'The pool is empty for now — check back when more players are added.'
              : 'Try another category to see more registered players.'
          }
        />
      ) : (
        pageRows.map((lot) => {
          const active = activeLotId === lot.lot_id
          return (
            <View
              key={lot.lot_id}
              style={[
                styles.playerRow,
                {
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  backgroundColor: active ? `${theme.colors.primary}14` : 'transparent',
                },
              ]}
            >
              <AppText muted variant="caption" style={{ width: 28 }}>
                #{lot.lot_number}
              </AppText>
              <View style={{ flex: 1 }}>
                <AppText weight="700">{lot.player_name}</AppText>
                <AppText muted variant="caption">
                  {lot.vibhaag || '—'}
                </AppText>
              </View>
              <StatusBadge label={lot.status_label} tone={lotTone(lot.status)} />
            </View>
          )
        })
      )}

      {totalPages > 1 ? (
        <View style={styles.pager}>
          <Button
            label="Prev"
            variant="ghost"
            disabled={safePage <= 1}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
          />
          <AppText muted variant="caption">
            Page {safePage} / {totalPages}
          </AppText>
          <Button
            label="Next"
            variant="ghost"
            disabled={safePage >= totalPages}
            onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
          />
        </View>
      ) : null}
    </Card>
  )
}

function TeamBoardCard({ team }: { team: PublicAuctionTeam }) {
  const { theme } = useTheme()
  const [open, setOpen] = useState(false)
  const logo = resolveMediaUrl(team.team_logo)

  return (
    <>
      <Pressable onPress={() => setOpen(true)}>
        <Card>
          <View style={styles.teamHeader}>
            <View style={[styles.teamLogo, { backgroundColor: theme.colors.border }]}>
              {logo ? (
                <Image source={{ uri: logo }} style={styles.teamLogoImg} resizeMode="cover" />
              ) : (
                <AppText weight="700" variant="caption">
                  {(team.short_name || team.team_name).slice(0, 3).toUpperCase()}
                </AppText>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <AppText weight="700">{team.team_name}</AppText>
              <AppText muted variant="caption">
                {formatPoints(team.remaining)} left · {team.players_bought}/{team.max_players} players
              </AppText>
              <AppText muted variant="caption">
                Slots left {Math.max(0, team.slots_left)} · Spent {formatPoints(team.spent)}
              </AppText>
            </View>
          </View>
        </Card>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.colors.background }]}>
            <AppText weight="700" variant="subtitle">
              {team.team_name}
            </AppText>
            <AppText muted variant="caption" style={{ marginBottom: spacing.md }}>
              Squad ({team.players.length})
            </AppText>
            {team.players.length === 0 ? (
              <AppText muted>No players bought yet.</AppText>
            ) : (
              team.players.map((player) => (
                <View key={player.lot_id} style={styles.bidRow}>
                  <View style={{ flex: 1 }}>
                    <AppText weight="600">{player.player_name}</AppText>
                    <AppText muted variant="caption">
                      {player.category || '—'}
                    </AppText>
                  </View>
                  <AppText weight="700">{formatPoints(player.sold_price)}</AppText>
                </View>
              ))
            )}
            <Button label="Close" variant="secondary" onPress={() => setOpen(false)} style={{ marginTop: spacing.md }} />
          </View>
        </View>
      </Modal>
    </>
  )
}

export function AuctionDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { theme } = useTheme()
  const { status } = useAuth()
  const accessQuery = useAuctionAccess()
  const snapshotQuery = useAuctionSnapshot(id)
  const snapshot = snapshotQuery.data

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login')
  }, [router, status])

  if (status === 'loading' || status === 'anonymous') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Auction" />
        <Screen>
          <AppText muted>Checking auction access…</AppText>
        </Screen>
      </View>
    )
  }

  if (accessQuery.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Auction" />
        <Screen>
          <AppText muted>Verifying auction access…</AppText>
        </Screen>
      </View>
    )
  }

  if (accessQuery.isError || accessQuery.data?.allowed === false) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Auction" />
        <Screen>
          <EmptyState
            art="auction"
            title="Auction locked"
            description="Only players with an approved tournament registration can view the auction board."
          />
        </Screen>
      </View>
    )
  }

  if (!snapshot && snapshotQuery.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Auction" />
        <Screen>
          <AppText muted>Loading live board…</AppText>
        </Screen>
      </View>
    )
  }

  if (snapshotQuery.isError && !snapshot) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Auction" />
        <Screen>
          <EmptyState
            art="auction"
            title="Auction unavailable"
            description="Could not load the public auction board used by the website."
          />
        </Screen>
      </View>
    )
  }

  if (!snapshot) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Auction" />
        <Screen>
          <EmptyState art="auction" title="Auction not found" />
        </Screen>
      </View>
    )
  }

  const { auction, teams, categories } = snapshot
  const listedPlayers = snapshot.pool ?? snapshot.lots.filter((l) => l.status !== 'SOLD')
  const liveCurrent =
    snapshot.current ?? snapshot.lots.find((l) => l.status === 'ON_BLOCK') ?? snapshot.featured ?? null
  const liveInfo =
    snapshot.current && liveCurrent && snapshot.current.lot_id === liveCurrent.lot_id
      ? {
          highest: snapshot.current.highest,
          next_min_bid: snapshot.current.next_min_bid,
          points_spent: snapshot.current.points_spent,
          bids: snapshot.current.bids ?? [],
        }
      : null

  const dateLabel = auction.auction_date
    ? new Date(auction.auction_date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={auction.title} />
      <Screen scroll refreshing={snapshotQuery.isRefetching} onRefresh={() => snapshotQuery.refetch()}>
        <FadeSlideIn>
          <AppText muted>
            {[dateLabel, auction.venue].filter(Boolean).join(' · ') || 'Details TBA'}
          </AppText>
          <AppText muted variant="caption">
            {auction.season_name} {auction.season_year} · Sold {snapshot.counts.sold} · Remaining{' '}
            {snapshot.counts.remaining}
          </AppText>
        </FadeSlideIn>

        {auction.status === 'PAUSED' ? (
          <Card>
            <AppText weight="700" color={theme.colors.danger}>
              The auction is paused
            </AppText>
          </Card>
        ) : null}

        <FadeSlideIn delay={80}>
          {liveCurrent ? (
            <PlayerSpotlight player={liveCurrent} live={liveInfo} />
          ) : (
            <Card>
              <EmptyState
                art="auction"
                title="Waiting for the next player"
                description="When the auctioneer puts a player on the block, their details appear here."
              />
            </Card>
          )}
        </FadeSlideIn>

        <FadeSlideIn delay={140}>
          <RegisteredPlayers
            players={listedPlayers}
            categories={categories ?? []}
            activeLotId={liveCurrent?.lot_id ?? null}
          />
        </FadeSlideIn>

        <FadeSlideIn delay={200}>
          <SectionHeader title="Teams" />
          {teams.length === 0 ? (
            <EmptyState
              art="teams"
              title="No teams in this auction yet"
              description="Participating teams will appear here once they are added to the auction."
            />
          ) : (
            teams.map((team) => <TeamBoardCard key={team.team_id} team={team} />)
          )}
        </FadeSlideIn>
      </Screen>
    </View>
  )
}

const styles = StyleSheet.create({
  spotlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  spotlightBody: { flexDirection: 'row', gap: spacing.md },
  bidHero: {
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  detailsGrid: { gap: spacing.xs },
  detailRow: { gap: 2 },
  bidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  photoWrap: {
    width: 96,
    height: 120,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: { width: '100%', height: '100%' },
  playersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  chip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  teamHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  teamLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  teamLogoImg: { width: '100%', height: '100%' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    maxHeight: '80%',
  },
})
