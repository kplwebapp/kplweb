import { ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FeaturedMatch } from '@/components/match/FeaturedMatch'
import { MatchCard } from '@/components/match/MatchCard'
import { FadeSlideIn, PressableScale, StaggerList } from '@/components/motion'
import { StandingsTable } from '@/components/standings/StandingsTable'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Screen } from '@/components/ui/Screen'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useMatches, usePointsTable, useSponsors } from '@/hooks/useKplData'
import { useSeason } from '@/services/SeasonProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'
import { palette } from '@/theme/types'

const quickLinks = [
  { label: 'Fixtures', href: '/(tabs)/matches', bg: palette.magenta, fg: '#FFFFFF' },
  { label: 'Points Table', href: '/points-table', bg: palette.rose, fg: '#FFFFFF' },
  { label: 'Teams', href: '/(tabs)/teams', bg: palette.coral, fg: '#FFFFFF' },
  { label: 'Auction', href: '/(tabs)/auction', bg: palette.gold, fg: palette.indigo },
] as const

export function HomeScreen() {
  const router = useRouter()
  const { theme } = useTheme()
  const { seasonId, seasonLabel } = useSeason()
  const matchesQuery = useMatches(seasonId)
  const standingsQuery = usePointsTable(seasonId)
  const sponsorsQuery = useSponsors()

  const matches = matchesQuery.data ?? []
  const featured =
    matches.find((m) => m.status === 'live') ?? matches.find((m) => m.status === 'upcoming') ?? matches[0]
  const upcoming = matches.filter((m) => m.status === 'upcoming').slice(0, 6)
  const results = matches.filter((m) => m.status === 'completed').slice(0, 4)
  const refreshing = matchesQuery.isRefetching || standingsQuery.isRefetching

  const onRefresh = () => {
    matchesQuery.refetch()
    standingsQuery.refetch()
    sponsorsQuery.refetch()
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="home" />
      <Screen scroll refreshing={refreshing} onRefresh={onRefresh}>
        <FadeSlideIn>
          <AppText muted variant="caption">
            {seasonLabel}
          </AppText>
          <AppText variant="title" weight="700">
            Welcome to KPL
          </AppText>
          <AppText muted>Live fixtures, standings, and auction action in one place.</AppText>
        </FadeSlideIn>

        {matchesQuery.isError || standingsQuery.isError ? (
          <Card>
            <AppText color={theme.colors.danger}>
              Could not load league data. Check API URL and that the backend is running.
            </AppText>
          </Card>
        ) : null}

        <FadeSlideIn delay={80}>
          {featured ? (
            <FeaturedMatch match={featured} />
          ) : !matchesQuery.isLoading ? (
            <EmptyState
              art="fixtures"
              title="No fixtures scheduled yet"
              description="The match schedule will show up here once fixtures are published for this season."
            />
          ) : null}
        </FadeSlideIn>

        <FadeSlideIn delay={140}>
          <View style={styles.quickRow}>
            {quickLinks.map((item) => (
              <PressableScale
                key={item.label}
                accessibilityRole="button"
                onPress={() => router.push(item.href)}
                style={[styles.quick, { backgroundColor: item.bg, borderColor: item.bg }]}
              >
                <AppText weight="600" variant="caption" color={item.fg}>
                  {item.label}
                </AppText>
              </PressableScale>
            ))}
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={180}>
          <SectionHeader title="Upcoming" actionLabel="All" onAction={() => router.push('/(tabs)/matches')} />
        </FadeSlideIn>
        {upcoming.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontal}>
            {upcoming.map((match, index) => (
              <FadeSlideIn key={match.id} delay={200 + index * 40}>
                <View style={styles.horizontalCard}>
                  <MatchCard match={match} onPress={() => router.push(`/match/${match.id}`)} />
                </View>
              </FadeSlideIn>
            ))}
          </ScrollView>
        ) : (
          <EmptyState
            art="fixtures"
            title="No fixtures scheduled yet"
            description="The match schedule will show up here once fixtures are published for this season."
          />
        )}

        <FadeSlideIn delay={260}>
          <SectionHeader title="Recent results" />
        </FadeSlideIn>
        {results.length > 0 ? (
          <StaggerList startDelay={280} step={45}>
            {results.map((match) => (
              <MatchCard key={match.id} match={match} onPress={() => router.push(`/match/${match.id}`)} />
            ))}
          </StaggerList>
        ) : (
          <EmptyState
            art="standings"
            title="No results yet"
            description="Match results and summaries will appear here after games are completed."
          />
        )}

        <FadeSlideIn delay={320}>
          <SectionHeader title="Points table" actionLabel="Full table" onAction={() => router.push('/points-table')} />
          {(standingsQuery.data?.length ?? 0) > 0 ? (
            <StandingsTable rows={standingsQuery.data ?? []} compact />
          ) : !standingsQuery.isLoading ? (
            <EmptyState
              art="standings"
              title="No standings for this season yet"
              description="Team standings will show here after matches are played."
            />
          ) : null}
        </FadeSlideIn>

        <FadeSlideIn delay={360}>
          <SectionHeader title="Sponsors" actionLabel="All" onAction={() => router.push('/sponsors')} />
          <View style={styles.sponsors}>
            {(sponsorsQuery.data ?? []).length > 0 ? (
              (sponsorsQuery.data ?? []).slice(0, 6).map((s) => (
                <View
                  key={s.sponsor_id}
                  style={[styles.sponsor, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
                >
                  <AppText variant="caption" weight="600" muted>
                    {s.sponsor_name}
                  </AppText>
                </View>
              ))
            ) : !sponsorsQuery.isLoading ? (
              <EmptyState art="sponsors" title="No sponsors listed yet" description="No sponsors listed yet." />
            ) : null}
          </View>
        </FadeSlideIn>
      </Screen>
    </View>
  )
}

const styles = StyleSheet.create({
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quick: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    minWidth: '47%',
    alignItems: 'center',
    shadowColor: '#03015e',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  horizontal: { gap: spacing.md, paddingRight: spacing.lg },
  horizontalCard: { width: 300 },
  sponsors: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sponsor: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    minWidth: '30%',
    flexGrow: 1,
    alignItems: 'center',
  },
})
