import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type Props = Omit<PressableProps, 'style'> & {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  scaleTo?: number
}

export function PressableScale({ children, style, scaleTo = 0.97, disabled, ...rest }: Props) {
  const scale = useSharedValue(1)
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={() => {
        if (!disabled) scale.value = withSpring(scaleTo, { damping: 20, stiffness: 320 })
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 16, stiffness: 260 })
      }}
      style={[animatedStyle, style]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  )
}
