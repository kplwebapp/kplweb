import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn, StaggerList } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageIntro } from '@/components/ui/PageIntro'
import { PreviewBanner } from '@/components/ui/PreviewBanner'
import { Screen } from '@/components/ui/Screen'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { pageContent } from '@/content/pages'
import { useEvents, useGallery, useSponsors } from '@/hooks/useKplData'
import { useAuth } from '@/services/AuthProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { resolveMediaUrl } from '@/utils/mediaUrl'
import { radii, spacing } from '@/theme/spacing'

function InfoShell({
  title,
  body,
  children,
}: {
  title: string
  body: string
  children?: ReactNode
}) {
  const { theme } = useTheme()
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={title} />
      <Screen scroll>
        <FadeSlideIn>
          <PreviewBanner />
          <Card>
            <AppText muted>{body}</AppText>
            {children}
          </Card>
        </FadeSlideIn>
      </Screen>
    </View>
  )
}

export function GalleryScreen() {
  const { theme } = useTheme()
  const galleryQuery = useGallery()
  const copy = pageContent.gallery

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={copy.title} />
      <Screen scroll refreshing={galleryQuery.isRefetching} onRefresh={() => galleryQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={copy.description} />
        </FadeSlideIn>
        {galleryQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load gallery.</AppText>
        ) : null}
        {(galleryQuery.data ?? []).length === 0 && !galleryQuery.isLoading ? (
          <EmptyState art="photos" title={copy.emptyTitle} description={copy.emptyMessage} />
        ) : (
          <StaggerList startDelay={60} step={50} style={{ gap: spacing.md }}>
            {(galleryQuery.data ?? []).map((item) => {
              const uri = resolveMediaUrl(item.image_url)
              return (
                <Card key={item.gallery_id}>
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={{ width: '100%', height: 180, borderRadius: 8, marginBottom: spacing.sm }}
                      resizeMode="cover"
                    />
                  ) : null}
                  <AppText weight="700">{item.title || 'Untitled'}</AppText>
                  {item.caption ? <AppText muted>{item.caption}</AppText> : null}
                  <AppText muted variant="caption">
                    {item.category}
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

type EventTab = 'upcoming' | 'ongoing' | 'completed'

const EVENT_TABS: { key: EventTab; label: string; status: string }[] = [
  { key: 'upcoming', label: 'Upcoming', status: 'UPCOMING' },
  { key: 'ongoing', label: 'Ongoing', status: 'ONGOING' },
  { key: 'completed', label: 'Completed', status: 'PAST' },
]

export function EventsScreen() {
  const { theme } = useTheme()
  const [tab, setTab] = useState<EventTab>('upcoming')
  const eventsQuery = useEvents('EVENT')
  const copy = pageContent.events

  const byTab = useMemo(() => {
    const items = eventsQuery.data ?? []
    return {
      upcoming: items.filter((item) => item.status === 'UPCOMING'),
      ongoing: items.filter((item) => item.status === 'ONGOING'),
      completed: items.filter((item) => item.status === 'PAST'),
    }
  }, [eventsQuery.data])

  const list = byTab[tab]
  const empty =
    tab === 'upcoming'
      ? { title: copy.emptyUpcomingTitle, message: copy.emptyUpcomingMessage, art: 'events' as const }
      : tab === 'ongoing'
        ? { title: copy.emptyOngoingTitle, message: copy.emptyOngoingMessage, art: 'events' as const }
        : { title: copy.emptyCompletedTitle, message: copy.emptyCompletedMessage, art: 'standings' as const }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={copy.title} />
      <Screen scroll refreshing={eventsQuery.isRefetching} onRefresh={() => eventsQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={copy.description} />
        </FadeSlideIn>
        <FadeSlideIn delay={50}>
          <View style={styles.tabs}>
            {EVENT_TABS.map((item) => {
              const selected = item.key === tab
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  style={[
                    styles.tab,
                    {
                      backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <AppText weight="600" color={selected ? '#FFFFFF' : theme.colors.text} variant="caption">
                    {item.label}
                    {!eventsQuery.isLoading ? ` (${byTab[item.key].length})` : ''}
                  </AppText>
                </Pressable>
              )
            })}
          </View>
        </FadeSlideIn>
        {eventsQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load events.</AppText>
        ) : null}
        {list.length === 0 && !eventsQuery.isLoading ? (
          <EmptyState art={empty.art} title={empty.title} description={empty.message} />
        ) : (
          <StaggerList startDelay={70} step={45} style={{ gap: spacing.md }}>
            {list.map((item) => (
              <Card key={item.event_id}>
                <StatusBadge
                  label={
                    item.status === 'ONGOING'
                      ? 'Happening now'
                      : item.status === 'PAST'
                        ? 'Completed'
                        : 'Upcoming'
                  }
                  tone={item.status === 'ONGOING' ? 'live' : item.status === 'PAST' ? 'neutral' : 'gold'}
                />
                <AppText weight="700">{item.title}</AppText>
                <AppText muted variant="caption">
                  {[item.event_date, item.venue].filter(Boolean).join(' · ')}
                </AppText>
                {item.description ? <AppText muted>{item.description}</AppText> : null}
              </Card>
            ))}
          </StaggerList>
        )}
      </Screen>
    </View>
  )
}

export function SponsorsScreen() {
  const { theme } = useTheme()
  const sponsorsQuery = useSponsors()
  const copy = pageContent.sponsors

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title={copy.title} />
      <Screen scroll refreshing={sponsorsQuery.isRefetching} onRefresh={() => sponsorsQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={copy.description} />
        </FadeSlideIn>
        {sponsorsQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load sponsors.</AppText>
        ) : null}
        {(sponsorsQuery.data ?? []).length === 0 && !sponsorsQuery.isLoading ? (
          <EmptyState art="sponsors" title={copy.emptyTitle} description={copy.emptyMessage} />
        ) : (
          <StaggerList startDelay={60} step={40} style={{ gap: spacing.md }}>
            {(sponsorsQuery.data ?? []).map((s) => (
              <Card key={s.sponsor_id}>
                <AppText weight="700">{s.sponsor_name}</AppText>
                {s.tier ? (
                  <AppText muted variant="caption">
                    {s.tier}
                  </AppText>
                ) : null}
                {s.website_url ? (
                  <AppText muted variant="caption">
                    {s.website_url}
                  </AppText>
                ) : null}
              </Card>
            ))}
          </StaggerList>
        )}
      </Screen>
    </View>
  )
}

export function AboutScreen() {
  return (
    <InfoShell
      title="About KPL"
      body="Kansara Premier League is a community cricket tournament platform bringing teams, auctions, and match-day energy together."
    />
  )
}

export function ContactScreen() {
  return (
    <InfoShell
      title="Contact"
      body="Have a question about registration, fixtures, or sponsorship? Reach out to the KPL team through the website contact form."
    />
  )
}

export function LegalScreen() {
  return (
    <InfoShell
      title="Legal"
      body="Privacy Policy and Terms placeholders. Publish official copy before store release."
    />
  )
}

export function SettingsScreen() {
  const { theme, toggleTheme } = useTheme()
  return (
    <InfoShell title="Settings" body="Theme preference and future notification toggles.">
      <View style={{ marginTop: 12 }}>
        <Button label={theme.dark ? 'Switch to light theme' : 'Switch to dark theme'} onPress={toggleTheme} />
      </View>
    </InfoShell>
  )
}

export function AccountScreen() {
  const { theme } = useTheme()
  const { user, signOut } = useAuth()
  const router = useRouter()

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="inner" title="Account" />
      <Screen scroll>
        <FadeSlideIn>
          <Card>
            <AppText weight="700" variant="subtitle">
              {user?.full_name || 'Member'}
            </AppText>
            <AppText muted>{user?.email}</AppText>
            <AppText muted>{user?.mobile || 'No mobile on file'}</AppText>
            <AppText muted variant="caption" style={{ marginTop: 8 }}>
              Community membership. Privileged admin tools remain on the website.
            </AppText>
            <View style={{ marginTop: 16 }}>
              <Button
                label="Sign out"
                variant="secondary"
                onPress={async () => {
                  await signOut()
                  router.replace('/login')
                }}
              />
            </View>
          </Card>
        </FadeSlideIn>
      </Screen>
    </View>
  )
}

export function NotificationsScreen() {
  return (
    <InfoShell
      title="Notifications"
      body="Push delivery is not implemented yet. Preferences and triggers need explicit approval before launch."
    />
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' },
  tab: {
    flexGrow: 1,
    minHeight: 40,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
})
