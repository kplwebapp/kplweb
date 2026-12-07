import { View, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AppText } from './AppText'
import { Button } from './Button'
import { useTheme } from '@/theme/ThemeProvider'
import { spacing } from '@/theme/spacing'

export type EmptyArt =
  | 'auction'
  | 'fixtures'
  | 'scores'
  | 'events'
  | 'teams'
  | 'standings'
  | 'photos'
  | 'sponsors'

const ART_ICON: Record<EmptyArt, keyof typeof Ionicons.glyphMap> = {
  auction: 'pricetag-outline',
  fixtures: 'calendar-outline',
  scores: 'flash-outline',
  events: 'calendar-outline',
  teams: 'shield-outline',
  standings: 'podium-outline',
  photos: 'images-outline',
  sponsors: 'ribbon-outline',
}

type Props = {
  title: string
  description?: string
  art?: EmptyArt
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({ title, description, art, actionLabel, onAction }: Props) {
  const { theme } = useTheme()
  return (
    <View style={styles.wrap}>
      {art ? (
        <View style={[styles.art, { backgroundColor: theme.colors.border }]}>
          <Ionicons name={ART_ICON[art]} size={36} color={theme.colors.primary} />
        </View>
      ) : null}
      <AppText variant="subtitle" weight="700" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      {description ? (
        <AppText muted style={{ textAlign: 'center' }}>
          {description}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.md,
  },
  art: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
})
