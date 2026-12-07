import { Image, Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText } from '@/components/ui/AppText'
import { useDrawer } from '@/services/DrawerProvider'
import { spacing } from '@/theme/spacing'
import { palette } from '@/theme/types'
import logoWhite from '@/assets/kpl-logo-white.png'

type Props = {
  /** Screen title — shown in inner mode; ignored in home mode. */
  title?: string
  /** home = hamburger + logo; inner = back + title. Default: home when no title, else inner. */
  variant?: 'home' | 'inner'
  onBack?: () => void
  showMenu?: boolean
}

export function AppHeader({ title, variant, onBack, showMenu }: Props) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { openDrawer } = useDrawer()
  const mode = variant ?? (title ? 'inner' : 'home')
  const menuVisible = showMenu ?? mode === 'home'

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }
    if (router.canGoBack()) router.back()
    else router.replace('/(tabs)')
  }

  return (
    <View style={styles.shell}>
      <LinearGradient
        colors={[palette.indigo, palette.magenta, palette.rose]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.wrap, { paddingTop: Math.max(insets.top, spacing.sm) + spacing.sm }]}
      >
        <View style={styles.left}>
          {mode === 'inner' ? (
            <Pressable
              accessibilityLabel="Go back"
              hitSlop={8}
              onPress={handleBack}
              style={styles.iconBtn}
            >
              <Ionicons name="arrow-back" size={22} color="#FFF8EC" />
            </Pressable>
          ) : null}

          {menuVisible ? (
            <Pressable
              accessibilityLabel="Open menu"
              hitSlop={8}
              onPress={openDrawer}
              style={styles.iconBtn}
            >
              <Ionicons name="menu" size={22} color="#FFF8EC" />
            </Pressable>
          ) : null}

          {mode === 'home' ? (
            <Image source={logoWhite} style={styles.logo} accessibilityLabel="Kansara Premier League" />
          ) : (
            <AppText weight="700" color="#FFF8EC" variant="subtitle" numberOfLines={1} style={styles.title}>
              {title}
            </AppText>
          )}
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityLabel="Notifications"
            hitSlop={8}
            onPress={() => router.push('/notifications')}
            style={styles.iconBtn}
          >
            <Ionicons name="notifications-outline" size={20} color="#FFF8EC" />
          </Pressable>
          <Pressable
            accessibilityLabel="Account"
            hitSlop={8}
            onPress={() => router.push('/account')}
            style={styles.iconBtn}
          >
            <Ionicons name="person-circle-outline" size={24} color="#FFF8EC" />
          </Pressable>
        </View>
      </LinearGradient>
      <LinearGradient
        colors={[palette.coral, palette.gold, palette.highlight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.accentRule}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  shell: {
    zIndex: 10,
    elevation: 8,
    shadowColor: palette.indigo,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    marginBottom: spacing.sm,
  },
  wrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 0,
  },
  title: { flex: 1, marginLeft: spacing.xs },
  accentRule: { height: 4 },
  logo: { width: 52, height: 52, resizeMode: 'contain', marginLeft: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 248, 236, 0.16)',
    marginLeft: 4,
  },
})
