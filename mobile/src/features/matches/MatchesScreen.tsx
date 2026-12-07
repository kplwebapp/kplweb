import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { MatchCard } from '@/components/match/MatchCard'
import { FadeSlideIn, StaggerList } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageIntro } from '@/components/ui/PageIntro'
import { Screen } from '@/components/ui/Screen'
import { pageContent } from '@/content/pages'
import { useMatches } from '@/hooks/useKplData'
import { useSeason } from '@/services/SeasonProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'

const tabs = [
  { key: 'live', label: 'Live', empty: pageContent.liveScores, art: 'scores' as const },
  { key: 'upcoming', label: 'Upcoming', empty: pageContent.fixtures, art: 'fixtures' as const },
  { key: 'completed', label: 'Results', empty: pageContent.results, art: 'standings' as const },
] as const

type TabKey = (typeof tabs)[number]['key']

export function MatchesScreen() {
  const [tab, setTab] = useState<TabKey>('upcoming')
  const router = useRouter()
  const { theme } = useTheme()
  const { seasonId, seasonLabel } = useSeason()
  const matchesQuery = useMatches(seasonId)
  const active = tabs.find((item) => item.key === tab) ?? tabs[1]
  const list = useMemo(
    () => (matchesQuery.data ?? []).filter((m) => m.status === tab),
    [matchesQuery.data, tab],
  )

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="home" showMenu />
      <Screen
        scroll
        refreshing={matchesQuery.isRefetching}
        onRefresh={() => matchesQuery.refetch()}
      >
        <FadeSlideIn>
          <PageIntro
            title={pageContent.matches.title}
            description={`${pageContent.matches.description} ${seasonLabel}.`}
          />
        </FadeSlideIn>
        <FadeSlideIn delay={60}>
          <View style={styles.tabs}>
            {tabs.map((item) => {
              const selected = item.key === tab
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  style={[
                    styles.tab,
                    {
                      backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                      borderColor: selected ? theme.colors.primary : theme.colors.border,
                    },
                  ]}
                >
                  <AppText weight="600" color={selected ? '#FFFFFF' : theme.colors.text} variant="caption">
                    {item.label}
                  </AppText>
                </Pressable>
              )
            })}
          </View>
        </FadeSlideIn>
        {matchesQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load matches.</AppText>
        ) : null}
        {list.length === 0 && !matchesQuery.isLoading ? (
          <EmptyState
            art={active.art}
            title={active.empty.emptyTitle}
            description={active.empty.emptyMessage}
          />
        ) : (
          <StaggerList startDelay={80} step={50} style={{ gap: spacing.md }}>
            {list.map((match) => (
              <MatchCard key={match.id} match={match} onPress={() => router.push(`/match/${match.id}`)} />
            ))}
          </StaggerList>
        )}
      </Screen>
    </View>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  tab: {
    flex: 1,
    minHeight: 42,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
