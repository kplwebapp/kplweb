import { View } from 'react-native'
import { AppText } from './AppText'
import { spacing } from '@/theme/spacing'

/** Matches website PageShell title + short description. */
export function PageIntro({ title, description }: { title: string; description?: string }) {
  return (
    <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
      <AppText variant="title" weight="700">
        {title}
      </AppText>
      {description ? <AppText muted>{description}</AppText> : null}
    </View>
  )
}
