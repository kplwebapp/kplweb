import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn, PressableScale, StaggerList } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageIntro } from '@/components/ui/PageIntro'
import { Screen } from '@/components/ui/Screen'
import { TeamMark } from '@/components/ui/TeamMark'
import { pageContent } from '@/content/pages'
import { useTeams } from '@/hooks/useKplData'
import { useTheme } from '@/theme/ThemeProvider'
import { spacing } from '@/theme/spacing'

const copy = pageContent.teams

export function TeamsScreen() {
  const router = useRouter()
  const { theme } = useTheme()
  const teamsQuery = useTeams()

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="home" showMenu />
      <Screen scroll refreshing={teamsQuery.isRefetching} onRefresh={() => teamsQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={copy.description} />
        </FadeSlideIn>
        {teamsQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load teams.</AppText>
        ) : null}
        {(teamsQuery.data?.length ?? 0) === 0 && !teamsQuery.isLoading ? (
          <EmptyState art="teams" title={copy.emptyTitle} description={copy.emptyMessage} />
        ) : (
          <StaggerList startDelay={60} step={45} style={{ gap: spacing.md }}>
            {(teamsQuery.data ?? []).map((team) => (
              <PressableScale key={team.id} onPress={() => router.push(`/team/${team.id}`)}>
                <Card style={styles.row}>
                  <TeamMark code={team.code} color={team.color} name={team.name} size={56} />
                  <View style={{ flex: 1 }}>
                    <AppText weight="700">{team.name}</AppText>
                    {team.code ? (
                      <AppText muted variant="caption">
                        {team.code}
                      </AppText>
                    ) : null}
                  </View>
                </Card>
              </PressableScale>
            ))}
          </StaggerList>
        )}
      </Screen>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
})
