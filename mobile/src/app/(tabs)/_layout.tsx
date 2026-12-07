import type { ComponentProps } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '@/theme/ThemeProvider'
import { useAuth } from '@/services/AuthProvider'
import { palette } from '@/theme/types'

function tabIcon(name: keyof typeof Ionicons.glyphMap, color: string, size: number) {
  return <Ionicons name={name} color={color} size={size} />
}

export default function TabsLayout() {
  const { theme } = useTheme()
  const { status } = useAuth()
  const inactive = theme.colors.textSecondary

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    )
  }
  if (status !== 'authenticated') return <Redirect href="/login" />

  return (
    <Tabs
      screenOptions={
        {
          headerShown: false,
          tabBarActiveTintColor: theme.colors.magenta,
          tabBarInactiveTintColor: inactive,
          // Flush tab bar to device bottom (Android immersive nav).
          safeAreaInsets: { bottom: 0 },
          tabBarStyle: {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.gold,
            borderTopWidth: 2,
            elevation: 12,
            shadowColor: palette.indigo,
            shadowOpacity: 0.12,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: -2 },
            height: 60,
            paddingBottom: 4,
            paddingTop: 4,
          },
          tabBarItemStyle: {
            paddingVertical: 2,
          },
          tabBarLabelStyle: { fontFamily: 'Poppins_600SemiBold', fontSize: 11 },
        } as ComponentProps<typeof Tabs>['screenOptions']
      }
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) =>
            tabIcon('home', typeof color === 'string' ? color : inactive, size),
        }}
      />
      <Tabs.Screen
        name="matches"
        options={{
          title: 'Matches',
          tabBarIcon: ({ color, size }) =>
            tabIcon('baseball-outline', typeof color === 'string' ? color : inactive, size),
        }}
      />
      <Tabs.Screen
        name="teams"
        options={{
          title: 'Teams',
          tabBarIcon: ({ color, size }) =>
            tabIcon('people-outline', typeof color === 'string' ? color : inactive, size),
        }}
      />
      <Tabs.Screen
        name="auction"
        options={{
          title: 'Auction',
          tabBarIcon: ({ color, size }) =>
            tabIcon('pricetag-outline', typeof color === 'string' ? color : inactive, size),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) =>
            tabIcon('grid-outline', typeof color === 'string' ? color : inactive, size),
        }}
      />
    </Tabs>
  )
}
