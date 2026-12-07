import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn, PressableScale, StaggerList } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { PageIntro } from '@/components/ui/PageIntro'
import { PreviewBanner } from '@/components/ui/PreviewBanner'
import { Screen } from '@/components/ui/Screen'
import { MORE_NAV_LINKS } from '@/constants/navLinks'
import { useTheme } from '@/theme/ThemeProvider'
import { spacing } from '@/theme/spacing'

export function MoreScreen() {
  const router = useRouter()
  const { theme } = useTheme()
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="home" showMenu />
      <Screen scroll>
        <FadeSlideIn>
          <PageIntro title="More" description="League info, media, and your account." />
        </FadeSlideIn>
        <PreviewBanner />
        <FadeSlideIn delay={60}>
          <Card padded={false}>
            <StaggerList startDelay={80} step={35}>
              {MORE_NAV_LINKS.map((item, index) => (
                <PressableScale
                  key={item.href}
                  onPress={() => router.push(item.href as never)}
                  style={[
                    styles.row,
                    {
                      borderBottomColor: theme.colors.border,
                      borderBottomWidth: index === MORE_NAV_LINKS.length - 1 ? 0 : StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <View style={[styles.iconWrap, { backgroundColor: `${theme.colors.primary}12` }]}>
                    <Ionicons name={item.icon} size={20} color={theme.colors.primary} />
                  </View>
                  <AppText weight="600" style={{ flex: 1 }}>
                    {item.label}
                  </AppText>
                  <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                </PressableScale>
              ))}
            </StaggerList>
          </Card>
        </FadeSlideIn>
      </Screen>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
