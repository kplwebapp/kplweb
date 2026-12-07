import './SkipLink.scss'

type Props = {
  href?: string
  label?: string
}

/** First-focusable control that jumps past chrome into primary content. */
export default function SkipLink({ href = '#main-content', label = 'Skip to main content' }: Props) {
  return (
    <a className="kpl-skip-link" href={href}>
      {label}
    </a>
  )
}
