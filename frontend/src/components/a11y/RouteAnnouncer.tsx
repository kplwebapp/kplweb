import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * On route changes: announce the new page title and move focus to main content
 * so keyboard/screen-reader users land in the destination, not the old chrome.
 */
export default function RouteAnnouncer() {
  const location = useLocation()
  const announceRef = useRef<HTMLDivElement>(null)
  const isFirst = useRef(true)

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }

    const title = document.title.replace(/\s*[|–-]\s*Kansara Premier League$/i, '').trim() || document.title
    if (announceRef.current) announceRef.current.textContent = title

    const main = document.getElementById('main-content')
    if (main) {
      if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
      main.focus({ preventScroll: true })
    }
  }, [location.pathname])

  return (
    <div
      ref={announceRef}
      className="visually-hidden"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    />
  )
}
