import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Screen } from '@/components/ui/Screen'
import { TeamMark } from '@/components/ui/TeamMark'
import { useTeams } from '@/hooks/useKplData'
import { useTheme } from '@/theme/ThemeProvider'

export function TeamDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { theme } = useTheme()
  const teamsQuery = useTeams()
  const team = (teamsQuery.data ?? []).find((t) => t.id === id)

  if (teamsQuery.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Team" />
        <Screen>
          <AppText muted>Loading team…</AppText>
        </Screen>
      </View>
    )
  }

  if (!team) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Team" />
        <Screen>
          <EmptyState art="teams" title="Team not found" />
        </Screen>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={team.name} />
      <Screen scroll>
        <FadeSlideIn>
          <Card style={{ alignItems: 'center', gap: 12 }}>
            <TeamMark code={team.code} color={team.color} name={team.name} size={96} />
            <AppText variant="title" weight="700" style={{ textAlign: 'center' }}>
              {team.name}
            </AppText>
            {team.code ? (
              <AppText muted variant="caption">
                {team.code}
              </AppText>
            ) : null}
            <AppText muted style={{ textAlign: 'center' }}>
              Team profile from the shared KPL database.
            </AppText>
          </Card>
        </FadeSlideIn>
      </Screen>
    </View>
  )
}
