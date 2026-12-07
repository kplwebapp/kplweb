import type { ComponentProps } from 'react'
import type { Ionicons } from '@expo/vector-icons'

type IconName = ComponentProps<typeof Ionicons>['name']

export type NavLink = {
  label: string
  href: string
  icon: IconName
}

/** Shared destinations for More tab + side drawer. */
export const MORE_NAV_LINKS: NavLink[] = [
  { label: 'Points Table', href: '/points-table', icon: 'podium-outline' },
  { label: 'Statistics', href: '/statistics', icon: 'stats-chart-outline' },
  { label: 'Gallery', href: '/gallery', icon: 'images-outline' },
  { label: 'Events', href: '/events', icon: 'calendar-outline' },
  { label: 'Sponsors', href: '/sponsors', icon: 'ribbon-outline' },
  { label: 'About KPL', href: '/about', icon: 'information-circle-outline' },
  { label: 'Contact', href: '/contact', icon: 'mail-outline' },
  { label: 'Legal', href: '/legal', icon: 'document-text-outline' },
  { label: 'Settings', href: '/settings', icon: 'settings-outline' },
  { label: 'Account', href: '/account', icon: 'person-outline' },
]

export const PRIMARY_NAV_LINKS: NavLink[] = [
  { label: 'Home', href: '/(tabs)', icon: 'home-outline' },
  { label: 'Matches', href: '/(tabs)/matches', icon: 'baseball-outline' },
  { label: 'Teams', href: '/(tabs)/teams', icon: 'people-outline' },
  { label: 'Auction', href: '/(tabs)/auction', icon: 'pricetag-outline' },
]
