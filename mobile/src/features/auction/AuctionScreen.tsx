import { Image, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { AppHeader } from '@/components/layout/AppHeader'
import { FadeSlideIn, PressableScale, StaggerList } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageIntro } from '@/components/ui/PageIntro'
import { Screen } from '@/components/ui/Screen'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { pageContent } from '@/content/pages'
import { useAuctions } from '@/hooks/useKplData'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'
import { truncateText } from '@/utils/auctionFormat'
import { resolveMediaUrl } from '@/utils/mediaUrl'

const copy = pageContent.auction

export function AuctionScreen() {
  const router = useRouter()
  const { theme } = useTheme()
  const auctionsQuery = useAuctions()

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AppHeader variant="home" showMenu />
      <Screen scroll refreshing={auctionsQuery.isRefetching} onRefresh={() => auctionsQuery.refetch()}>
        <FadeSlideIn>
          <PageIntro title={copy.title} description={copy.description} />
        </FadeSlideIn>
        {auctionsQuery.isError ? (
          <AppText color={theme.colors.danger}>Could not load auctions.</AppText>
        ) : null}
        {(auctionsQuery.data?.length ?? 0) === 0 && !auctionsQuery.isLoading ? (
          <EmptyState art="auction" title={copy.emptyTitle} description={copy.emptyMessage} />
        ) : (
          <StaggerList startDelay={70} step={55} style={{ gap: spacing.md }}>
            {(auctionsQuery.data ?? []).map((auction) => {
              const imageUri = resolveMediaUrl(auction.imageUrl)
              const tone =
                auction.phase === 'live' ? 'live' : auction.phase === 'completed' ? 'neutral' : 'gold'
              return (
                <Card key={auction.id} style={styles.card}>
                  <View style={[styles.media, { backgroundColor: theme.colors.border }]}>
                    {imageUri ? (
                      <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
                    ) : (
                      <View style={styles.imagePlaceholder}>
                        <AppText muted variant="caption">
                          Auction
                        </AppText>
                      </View>
                    )}
                    <View style={styles.badgeWrap}>
                      <StatusBadge label={auction.statusLabel} tone={tone} />
                    </View>
                  </View>
                  <AppText weight="700" variant="subtitle">
                    {auction.title}
                  </AppText>
                  <AppText muted variant="caption">
                    {auction.dateLabel} · {auction.venue}
                  </AppText>
                  {auction.description ? (
                    <AppText muted>{truncateText(auction.description)}</AppText>
                  ) : null}
                  <PressableScale
                    disabled={!auction.ctaEnabled}
                    onPress={() => {
                      if (!auction.ctaEnabled) return
                      router.push(`/auction/${auction.id}`)
                    }}
                  >
                    <Button
                      label={auction.ctaLabel}
                      variant={auction.phase === 'completed' ? 'secondary' : 'primary'}
                      disabled={!auction.ctaEnabled}
                      onPress={() => {
                        if (!auction.ctaEnabled) return
                        router.push(`/auction/${auction.id}`)
                      }}
                      style={{ marginTop: spacing.sm }}
                    />
                  </PressableScale>
                </Card>
              )
            })}
          </StaggerList>
        )}
      </Screen>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, overflow: 'hidden' },
  media: {
    height: 150,
    borderRadius: radii.md,
    overflow: 'hidden',
    position: 'relative',
  },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badgeWrap: { position: 'absolute', top: spacing.sm, left: spacing.sm },
})
