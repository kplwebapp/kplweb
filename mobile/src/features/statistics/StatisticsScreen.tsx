import { View } from 'react-native'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn, StaggerList } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageIntro } from '@/components/ui/PageIntro'
import { Screen } from '@/components/ui/Screen'
import { pageContent } from '@/content/pages'
import { usePlayerStats } from '@/hooks/useKplData'
import { useTheme } from '@/theme/ThemeProvider'
import { spacing } from '@/theme/spacing'

const copy = pageContent.statistics

export function StatisticsScreen() {
  const { theme } = useTheme()
  const statsQuery = usePlayerStats()
  const rows = statsQuery.data ?? []

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={copy.title} />
      <Screen scroll refreshing={statsQuery.isRefetching} onRefresh={() => statsQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={copy.description} />
        </FadeSlideIn>
        {statsQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load player statistics.</AppText>
        ) : null}
        {rows.length === 0 && !statsQuery.isLoading ? (
          <EmptyState art="standings" title={copy.emptyTitle} description={copy.emptyMessage} />
        ) : (
          <StaggerList startDelay={70} step={45} style={{ gap: spacing.sm, marginTop: spacing.sm }}>
            {rows.map((row, index) => {
              const name = String(row.player_name || row.full_name || `Player ${index + 1}`)
              return (
                <Card key={`${name}-${index}`}>
                  <AppText weight="700">{name}</AppText>
                  {row.team_name ? (
                    <AppText muted variant="caption">
                      {String(row.team_name)}
                    </AppText>
                  ) : null}
                  <AppText muted variant="caption">
                    Matches {Number(row.matches ?? 0)} · Runs {Number(row.runs ?? 0)} · Wickets{' '}
                    {Number(row.wickets ?? 0)}
                  </AppText>
                </Card>
              )
            })}
          </StaggerList>
        )}
      </Screen>
    </View>
  )
}
