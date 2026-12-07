import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Screen } from '@/components/ui/Screen'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { TeamMark } from '@/components/ui/TeamMark'
import { useMatch } from '@/hooks/useKplData'
import { formatMatchWhen } from '@/utils/datetime'
import { useTheme } from '@/theme/ThemeProvider'
import { spacing } from '@/theme/spacing'

export function MatchDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { theme } = useTheme()
  const matchQuery = useMatch(id)
  const match = matchQuery.data

  if (matchQuery.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Match" />
        <Screen>
          <AppText muted>Loading match…</AppText>
        </Screen>
      </View>
    )
  }

  if (!match) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <AppHeader variant="inner" title="Match" />
        <Screen>
          <EmptyState title="Match not found" description="This match is not available from the API." />
        </Screen>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title="Match" />
      <Screen scroll>
        <FadeSlideIn>
          <StatusBadge
            label={match.status}
            tone={match.status === 'live' ? 'live' : match.status === 'completed' ? 'success' : 'gold'}
          />
        </FadeSlideIn>
        <FadeSlideIn delay={80}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ alignItems: 'center', gap: 8, flex: 1 }}>
                <TeamMark code={match.team1.code} color={match.team1.color} name={match.team1.name} size={64} />
                <AppText weight="700" style={{ textAlign: 'center' }} numberOfLines={2}>
                  {match.team1.name}
                </AppText>
              </View>
              <AppText muted weight="700">
                vs
              </AppText>
              <View style={{ alignItems: 'center', gap: 8, flex: 1 }}>
                <TeamMark code={match.team2.code} color={match.team2.color} name={match.team2.name} size={64} />
                <AppText weight="700" style={{ textAlign: 'center' }} numberOfLines={2}>
                  {match.team2.name}
                </AppText>
              </View>
            </View>
          </Card>
        </FadeSlideIn>
        <FadeSlideIn delay={140}>
          <Card>
            <AppText weight="700" variant="subtitle">
              Overview
            </AppText>
            <AppText muted>{formatMatchWhen(match.startsAt)}</AppText>
            <AppText muted>{match.venue}</AppText>
            {match.resultSummary ? <AppText weight="600">{match.resultSummary}</AppText> : null}
          </Card>
        </FadeSlideIn>
        <FadeSlideIn delay={200}>
          <Card>
            <AppText weight="700">Scorecard</AppText>
            <AppText muted>
              Detailed batting/bowling tables use the same match records as the website when scoring data is available.
            </AppText>
          </Card>
        </FadeSlideIn>
      </Screen>
    </View>
  )
}
