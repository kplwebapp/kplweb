import { View } from 'react-native'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageIntro } from '@/components/ui/PageIntro'
import { Screen } from '@/components/ui/Screen'
import { StandingsTable } from '@/components/standings/StandingsTable'
import { pageContent } from '@/content/pages'
import { usePointsTable } from '@/hooks/useKplData'
import { useSeason } from '@/services/SeasonProvider'
import { useTheme } from '@/theme/ThemeProvider'

const copy = pageContent.pointsTable

export function PointsTableScreen() {
  const { theme } = useTheme()
  const { seasonId, seasonLabel } = useSeason()
  const standingsQuery = usePointsTable(seasonId)

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title="Points Table" />
      <Screen scroll refreshing={standingsQuery.isRefetching} onRefresh={() => standingsQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={`${copy.description} ${seasonLabel}.`} />
        </FadeSlideIn>
        {standingsQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load standings.</AppText>
        ) : null}
        <FadeSlideIn delay={80}>
          {(standingsQuery.data?.length ?? 0) > 0 ? (
            <StandingsTable rows={standingsQuery.data ?? []} />
          ) : !standingsQuery.isLoading ? (
            <EmptyState
              art="standings"
              title={seasonId == null ? copy.emptySeasonsTitle : copy.emptyTitle}
              description={seasonId == null ? copy.emptySeasonsMessage : copy.emptyMessage}
            />
          ) : null}
        </FadeSlideIn>
      </Screen>
    </View>
  )
}
