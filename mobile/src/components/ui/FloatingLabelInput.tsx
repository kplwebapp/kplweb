import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { radii, spacing, typography } from '@/theme/spacing'

type Props = Omit<TextInputProps, 'placeholder' | 'style'> & {
  label: string
  value: string
  onChangeText: (value: string) => void
  containerStyle?: StyleProp<ViewStyle>
  helper?: string
  error?: boolean
}

export function FloatingLabelInput({
  label,
  value,
  onChangeText,
  containerStyle,
  helper,
  error,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const { theme } = useTheme()
  const inputRef = useRef<TextInput>(null)
  const [focused, setFocused] = useState(false)
  const progress = useSharedValue(value.trim().length > 0 ? 1 : 0)
  const accent = useSharedValue(0)

  const floated = focused || value.trim().length > 0

  useEffect(() => {
    progress.value = withTiming(floated ? 1 : 0, { duration: 180 })
  }, [floated, progress])

  useEffect(() => {
    accent.value = withTiming(focused ? 1 : 0, { duration: 160 })
  }, [focused, accent])

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.magenta
      : theme.colors.border

  const labelColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.magenta
      : theme.colors.textSecondary

  const labelAnim = useAnimatedStyle(() => ({
    top: interpolate(progress.value, [0, 1], [18, -9]),
    fontSize: interpolate(progress.value, [0, 1], [typography.body, typography.caption]),
    color: interpolateColor(
      accent.value,
      [0, 1],
      [theme.colors.textSecondary, error ? theme.colors.danger : theme.colors.magenta],
    ),
  }))

  return (
    <View style={containerStyle}>
      <Pressable
        accessibilityRole="none"
        disabled={editable === false}
        onPress={() => inputRef.current?.focus()}
        style={[
          styles.field,
          {
            borderColor,
            backgroundColor: theme.colors.surface,
            opacity: editable === false ? 0.7 : 1,
          },
        ]}
      >
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.label,
            {
              backgroundColor: theme.colors.surface,
              color: labelColor,
            },
            labelAnim,
          ]}
        >
          {label}
        </Animated.Text>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          placeholder=""
          placeholderTextColor="transparent"
          onFocus={(e) => {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          style={[styles.input, { color: theme.colors.text }]}
          {...rest}
        />
      </Pressable>
      {helper ? (
        <Animated.Text style={[styles.helper, { color: error ? theme.colors.danger : theme.colors.textSecondary }]}>
          {helper}
        </Animated.Text>
      ) : null}
    </View>
  )
}

/** Outlined container with a floated label for non-text controls (chip rows, etc.). */
export function FloatingLabelGroup({
  label,
  children,
  style,
  active,
}: {
  label: string
  children: ReactNode
  style?: StyleProp<ViewStyle>
  active?: boolean
}) {
  const { theme } = useTheme()
  return (
    <View
      style={[
        styles.group,
        {
          borderColor: active ? theme.colors.magenta : theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
        style,
      ]}
    >
      <Animated.Text
        style={[
          styles.groupLabel,
          {
            backgroundColor: theme.colors.surface,
            color: active ? theme.colors.magenta : theme.colors.textSecondary,
          },
        ]}
      >
        {label}
      </Animated.Text>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    borderWidth: 1.5,
    borderRadius: radii.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    left: spacing.md,
    paddingHorizontal: 4,
    fontFamily: 'Poppins_500Medium',
    zIndex: 1,
  },
  input: {
    fontFamily: 'Poppins_400Regular',
    fontSize: typography.body,
    padding: 0,
    margin: 0,
    minHeight: 24,
  },
  helper: {
    marginTop: spacing.xs,
    marginLeft: spacing.sm,
    fontFamily: 'Poppins_400Regular',
    fontSize: typography.caption,
  },
  group: {
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  groupLabel: {
    position: 'absolute',
    top: -9,
    left: spacing.md,
    paddingHorizontal: 4,
    fontSize: typography.caption,
    fontFamily: 'Poppins_500Medium',
    zIndex: 1,
  },
})
