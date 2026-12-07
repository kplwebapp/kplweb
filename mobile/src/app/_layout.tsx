import { useEffect } from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { NavigationBar } from 'expo-navigation-bar'
import * as SystemUI from 'expo-system-ui'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  useFonts,
} from '@expo-google-fonts/poppins'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'
import { SeasonProvider } from '@/services/SeasonProvider'
import { AuthProvider } from '@/services/AuthProvider'
import { DrawerProvider } from '@/services/DrawerProvider'
import { queryClient } from '@/services/queryClient'

function RootNavigator() {
  const { theme } = useTheme()

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.colors.background)
    if (Platform.OS === 'android') {
      NavigationBar.setHidden(true)
      NavigationBar.setStyle(theme.dark ? 'light' : 'dark')
    }
  }, [theme.colors.background, theme.dark])

  return (
    <>
      <StatusBar style="light" />
      {Platform.OS === 'android' ? (
        <NavigationBar hidden style={theme.dark ? 'light' : 'dark'} />
      ) : null}
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="pending-approval" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="match/[id]" />
        <Stack.Screen name="team/[id]" />
        <Stack.Screen name="auction/[id]" />
        <Stack.Screen name="points-table" />
        <Stack.Screen name="statistics" />
        <Stack.Screen name="gallery" />
        <Stack.Screen name="events" />
        <Stack.Screen name="sponsors" />
        <Stack.Screen name="about" />
        <Stack.Screen name="contact" />
        <Stack.Screen name="legal" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="account" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="+not-found" />
        <Stack.Screen name="error" />
      </Stack>
    </>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
  })

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF8EC' }}>
        <ActivityIndicator size="large" color="#7c0061" />
      </View>
    )
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#FFF8EC' }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider>
              <SeasonProvider>
                <DrawerProvider>
                  <RootNavigator />
                </DrawerProvider>
              </SeasonProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
