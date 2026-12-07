import { useEffect } from 'react'
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { AppText } from '@/components/ui/AppText'
import { MORE_NAV_LINKS, PRIMARY_NAV_LINKS } from '@/constants/navLinks'
import { useDrawer } from '@/services/DrawerProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'
import { palette } from '@/theme/types'

const DRAWER_WIDTH = 300

export function DrawerMenu() {
  const { open, closeDrawer } = useDrawer()
  const { theme } = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const progress = useSharedValue(0)

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    })
  }, [open, progress])

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1]),
    pointerEvents: progress.value > 0.05 ? 'auto' : 'none',
  }))

  const panelStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(progress.value, [0, 1], [-DRAWER_WIDTH - 24, 0]),
      },
    ],
  }))

  const go = (href: string) => {
    closeDrawer()
    // Slight delay so the drawer can start closing before navigation.
    requestAnimationFrame(() => router.push(href as never))
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'box-none' : 'none'}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeDrawer} accessibilityLabel="Close menu" />
      </Animated.View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: Math.min(DRAWER_WIDTH, width * 0.86),
            paddingTop: insets.top + spacing.md,
            paddingBottom: insets.bottom + spacing.lg,
            backgroundColor: theme.colors.surface,
          },
          panelStyle,
        ]}
      >
        <View style={styles.brandRow}>
          <View style={[styles.brandMark, { backgroundColor: theme.colors.primary }]}>
            <AppText weight="700" color="#FFF8EC" variant="caption">
              KPL
            </AppText>
          </View>
          <View style={{ flex: 1 }}>
            <AppText weight="700">Kansara Premier League</AppText>
            <AppText muted variant="caption">
              Menu
            </AppText>
          </View>
          <Pressable onPress={closeDrawer} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={theme.colors.text} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <AppText muted variant="caption" style={styles.sectionLabel}>
            Browse
          </AppText>
          {PRIMARY_NAV_LINKS.map((item) => (
            <Pressable
              key={item.href}
              onPress={() => go(item.href)}
              style={[styles.row, { borderColor: theme.colors.border }]}
            >
              <Ionicons name={item.icon} size={20} color={theme.colors.magenta} />
              <AppText weight="600" style={{ flex: 1 }}>
                {item.label}
              </AppText>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} />
            </Pressable>
          ))}

          <AppText muted variant="caption" style={[styles.sectionLabel, { marginTop: spacing.lg }]}>
            More
          </AppText>
          {MORE_NAV_LINKS.map((item) => (
            <Pressable
              key={item.href}
              onPress={() => go(item.href)}
              style={[styles.row, { borderColor: theme.colors.border }]}
            >
              <Ionicons name={item.icon} size={20} color={theme.colors.primary} />
              <AppText weight="600" style={{ flex: 1 }}>
                {item.label}
              </AppText>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} />
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(3, 1, 94, 0.45)',
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: spacing.md,
    shadowColor: palette.indigo,
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.xs,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingBottom: spacing.xxl, gap: spacing.xs },
  sectionLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  row: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
})
