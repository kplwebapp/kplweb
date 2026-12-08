import { useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { FadeSlideIn } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FloatingLabelInput } from '@/components/ui/FloatingLabelInput'
import { Screen } from '@/components/ui/Screen'
import { palette } from '@/theme/types'
import { isMobileAllowedToLogin } from '@/constants/config'
import { authApi } from '@/services/api/authApi'
import { ApiClientError } from '@/services/api/client'
import { useAuth } from '@/services/AuthProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'

const LOGIN_BLOCKED_MESSAGE =
  'Login is temporarily limited to an approved test mobile number. Contact KPL admin if you need access.'

export function LoginScreen() {
  const { theme } = useTheme()
  const router = useRouter()
  const { signInWithTokens } = useAuth()
  const [mobile, setMobile] = useState('9726101600')
  const [otp, setOtp] = useState('123456')
  const [otpSent, setOtpSent] = useState(false)
  const [devOtp, setDevOtp] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const assertAllowedMobile = () => {
    if (!isMobileAllowedToLogin(mobile)) {
      setError(LOGIN_BLOCKED_MESSAGE)
      return false
    }
    return true
  }

  const completeLogin = async (accessToken: string, refreshToken: string, user: Parameters<typeof signInWithTokens>[2]) => {
    await signInWithTokens(accessToken, refreshToken, user)
    router.replace('/(tabs)')
  }

  /** One-step path for the allowlisted test mobile: request OTP then verify with demo/dev code. */
  const continueToDashboard = async () => {
    setError('')
    if (!assertAllowedMobile()) return
    setLoading(true)
    try {
      const requested = await authApi.requestOtp(mobile.trim())
      const code = (requested.data.devOtp || otp.trim() || '123456').trim()
      setDevOtp(requested.data.devOtp ?? code)
      setOtp(code)
      const verified = await authApi.verifyOtp(mobile.trim(), code)
      await completeLogin(verified.data.accessToken, verified.data.refreshToken, verified.data.user)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not sign in')
      setOtpSent(true)
    } finally {
      setLoading(false)
    }
  }

  const requestOtp = async () => {
    setError('')
    if (!assertAllowedMobile()) return
    setLoading(true)
    try {
      const res = await authApi.requestOtp(mobile.trim())
      setOtpSent(true)
      setDevOtp(res.data.devOtp ?? null)
      if (res.data.devOtp) setOtp(res.data.devOtp)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not send OTP')
    } finally {
      setLoading(false)
    }
  }

  const verifyOtp = async () => {
    setError('')
    if (!assertAllowedMobile()) return
    setLoading(true)
    try {
      const res = await authApi.verifyOtp(mobile.trim(), otp.trim())
      await completeLogin(res.data.accessToken, res.data.refreshToken, res.data.user)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not verify OTP')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen scroll includeTopSafeArea>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FadeSlideIn>
          <LinearGradient
            colors={[palette.indigo, palette.magenta, palette.rose]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <AppText variant="title" weight="700" color="#FFF8EC">
              Welcome back
            </AppText>
            <AppText color="#FFF8EC" style={{ opacity: 0.9 }}>
              Enter your mobile number to open the KPL dashboard.
            </AppText>
          </LinearGradient>
        </FadeSlideIn>

        <FadeSlideIn delay={100}>
          <Card style={styles.card}>
            <FloatingLabelInput
              label="Mobile number"
              value={mobile}
              onChangeText={setMobile}
              keyboardType="phone-pad"
              editable={!loading}
              autoComplete="tel"
              textContentType="telephoneNumber"
            />

            {otpSent ? (
              <FloatingLabelInput
                label="OTP"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                editable={!loading}
                helper={`Demo OTP: ${devOtp || '123456'}`}
              />
            ) : null}

            {error ? (
              <AppText color={theme.colors.danger} variant="caption">
                {error}
              </AppText>
            ) : null}

            {!otpSent ? (
              <Button
                label={loading ? 'Signing in…' : 'Continue to dashboard'}
                onPress={continueToDashboard}
                disabled={loading || !mobile.trim()}
              />
            ) : (
              <>
                <Button
                  label={loading ? 'Verifying…' : 'Verify & login'}
                  onPress={verifyOtp}
                  disabled={loading || otp.trim().length !== 6}
                />
                <Button label="Resend OTP" variant="ghost" onPress={requestOtp} disabled={loading} />
              </>
            )}
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={180}>
          <View style={styles.footer}>
            <AppText muted>Don&apos;t have an account?</AppText>
            <Link href="/register">
              <AppText weight="700" color={theme.colors.primary}>
                Register for KPL
              </AppText>
            </Link>
          </View>
        </FadeSlideIn>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  card: { gap: spacing.lg, marginTop: spacing.sm },
  footer: {
    marginTop: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
})
