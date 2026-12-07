import { Children, type ReactNode } from 'react'
import { View, type ViewProps } from 'react-native'
import { FadeSlideIn } from './FadeSlideIn'

type Props = ViewProps & {
  children: ReactNode
  /** Base delay before the first child animates. */
  startDelay?: number
  /** Extra delay between each child. */
  step?: number
}

export function StaggerList({ children, startDelay = 40, step = 55, style, ...rest }: Props) {
  const items = Children.toArray(children)
  return (
    <View style={style} {...rest}>
      {items.map((child, index) => (
        <FadeSlideIn key={index} delay={startDelay + index * step}>
          {child}
        </FadeSlideIn>
      ))}
    </View>
  )
}
