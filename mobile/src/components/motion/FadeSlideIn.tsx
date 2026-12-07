import { useEffect, type ReactNode } from 'react'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

type Props = {
  children: ReactNode
  delay?: number
  fromY?: number
  style?: object
}

export function FadeSlideIn({ children, delay = 0, fromY = 18, style }: Props) {
  const opacity = useSharedValue(0)
  const translateY = useSharedValue(fromY)

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 420 }))
    translateY.value = withDelay(
      delay,
      withSpring(0, { damping: 18, stiffness: 160, mass: 0.8 }),
    )
  }, [delay, opacity, translateY])

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }))

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>
}
