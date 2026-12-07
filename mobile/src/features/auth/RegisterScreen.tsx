import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native'
import { Link, useRouter } from 'expo-router'
import { FadeSlideIn } from '@/components/motion'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FloatingLabelGroup, FloatingLabelInput } from '@/components/ui/FloatingLabelInput'
import { Screen } from '@/components/ui/Screen'
import { BLOOD_GROUP_OPTIONS, VIBHAAG_OPTIONS } from '@/constants/profileOptions'
import { authApi } from '@/services/api/authApi'
import { ApiClientError } from '@/services/api/client'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing } from '@/theme/spacing'

type FormState = {
  firstName: string
  middleName: string
  lastName: string
  email: string
  mobile: string
  dateOfBirth: string
  vibhaag: string
  bloodGroup: string
  password: string
  confirmPassword: string
}

const empty: FormState = {
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  mobile: '',
  dateOfBirth: '',
  vibhaag: '',
  bloodGroup: '',
  password: '',
  confirmPassword: '',
}

export function RegisterScreen() {
  const { theme } = useTheme()
  const router = useRouter()
  const [form, setForm] = useState<FormState>(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const setField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const submit = async () => {
    setError('')
    if (!form.firstName.trim() || !form.middleName.trim() || !form.lastName.trim()) {
      setError('Enter your full name')
      return
    }
    if (!form.email.trim() || !form.mobile.trim()) {
      setError('Email and mobile are required')
      return
    }
    if (!form.dateOfBirth || !form.vibhaag || !form.bloodGroup) {
      setError('Date of birth, vibhaag, and blood group are required')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      await authApi.register({
        firstName: form.firstName.trim(),
        middleName: form.middleName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        dateOfBirth: form.dateOfBirth.trim(),
        vibhaag: form.vibhaag,
        bloodGroup: form.bloodGroup,
        password: form.password,
      })
      router.replace('/pending-approval')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen scroll includeTopSafeArea>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FadeSlideIn>
          <View style={styles.header}>
            <AppText variant="title" weight="700" color={theme.colors.primary}>
              Register
            </AppText>
            <AppText muted>
              KPL membership is for community members only. After you submit, a super admin must approve your account
              before you can sign in.
            </AppText>
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={90}>
          <Card style={styles.card}>
            <FloatingLabelInput
              label="First name"
              value={form.firstName}
              onChangeText={(v) => setField('firstName', v)}
              autoCapitalize="words"
              textContentType="givenName"
            />
            <FloatingLabelInput
              label="Middle name"
              value={form.middleName}
              onChangeText={(v) => setField('middleName', v)}
              autoCapitalize="words"
              textContentType="middleName"
            />
            <FloatingLabelInput
              label="Last name"
              value={form.lastName}
              onChangeText={(v) => setField('lastName', v)}
              autoCapitalize="words"
              textContentType="familyName"
            />
            <FloatingLabelInput
              label="Email"
              value={form.email}
              onChangeText={(v) => setField('email', v)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <FloatingLabelInput
              label="Mobile"
              value={form.mobile}
              onChangeText={(v) => setField('mobile', v)}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
            />
            <FloatingLabelInput
              label="Date of birth"
              value={form.dateOfBirth}
              onChangeText={(v) => setField('dateOfBirth', v)}
              helper="Format: YYYY-MM-DD (e.g. 1995-08-15)"
              autoCapitalize="none"
              keyboardType="numbers-and-punctuation"
            />

            <FloatingLabelGroup label="Vibhaag" active={Boolean(form.vibhaag)}>
              <ChipRow
                options={[...VIBHAAG_OPTIONS]}
                value={form.vibhaag}
                onChange={(v) => setField('vibhaag', v)}
              />
            </FloatingLabelGroup>

            <FloatingLabelGroup label="Blood group" active={Boolean(form.bloodGroup)}>
              <ChipRow
                options={[...BLOOD_GROUP_OPTIONS]}
                value={form.bloodGroup}
                onChange={(v) => setField('bloodGroup', v)}
              />
            </FloatingLabelGroup>

            <FloatingLabelInput
              label="Password"
              value={form.password}
              onChangeText={(v) => setField('password', v)}
              secureTextEntry
              textContentType="newPassword"
              helper="At least 8 characters"
            />
            <FloatingLabelInput
              label="Confirm password"
              value={form.confirmPassword}
              onChangeText={(v) => setField('confirmPassword', v)}
              secureTextEntry
              textContentType="newPassword"
            />

            {error ? (
              <AppText color={theme.colors.danger} variant="caption">
                {error}
              </AppText>
            ) : null}

            <Button label={loading ? 'Submitting…' : 'Submit registration'} onPress={submit} disabled={loading} />
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={160}>
          <View style={styles.footer}>
            <AppText muted>Already registered?</AppText>
            <Link href="/login">
              <AppText weight="700" color={theme.colors.primary}>
                Login with OTP
              </AppText>
            </Link>
          </View>
        </FadeSlideIn>
      </KeyboardAvoidingView>
    </Screen>
  )
}

function ChipRow({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  const { theme } = useTheme()
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const active = option === value
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                borderColor: active ? theme.colors.primary : theme.colors.border,
              },
            ]}
          >
            <AppText variant="caption" weight="600" color={active ? '#FFFFFF' : theme.colors.text}>
              {option}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginTop: spacing.lg },
  card: { gap: spacing.lg, marginTop: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 36,
    justifyContent: 'center',
  },
  footer: {
    marginTop: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
})
