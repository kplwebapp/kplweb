import { useId, useState } from 'react'
import { Navbar, Container, Nav, Collapse } from 'react-bootstrap'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons'
import { FONT_LEVEL_MAX, FONT_LEVEL_MIN, getFontLevel, setFontLevel } from '@/utils/fontScale'
import './Topbar.scss'

type Props = {
  onToggleTheme: () => void
  onSetTheme?: (isDark: boolean) => void
  isDark?: boolean
}

export default function Topbar({ onToggleTheme, onSetTheme, isDark }: Props) {
  const [fontLevel, setLevel] = useState(getFontLevel)
  const [a11yOpen, setA11yOpen] = useState(false)
  const panelId = useId()

  const changeFont = (level: number) => setLevel(setFontLevel(level))
  const increaseFont = () => changeFont(getFontLevel() + 1)
  const decreaseFont = () => changeFont(getFontLevel() - 1)
  const resetFont = () => changeFont(0)

  return (
    <Navbar expand="lg" className="topbar-bar py-0">
      <Container className="d-flex align-items-center flex-wrap">
        <div className="name" aria-hidden="true">
          KANSARA PREMIER LEAGUE
        </div>
        <Nav className="ms-auto align-items-center" aria-label="Accessibility and display">
          <button
            type="button"
            className="btn btn-link text-white text-decoration-none px-2"
            aria-expanded={a11yOpen}
            aria-controls={panelId}
            onClick={() => setA11yOpen((open) => !open)}
          >
            Accessibility
          </button>

          <div className="theme-switch d-flex align-items-center">
            <button
              type="button"
              className={`switch ${isDark ? 'dark' : 'light'}`}
              onClick={() => {
                const next = !isDark
                if (onSetTheme) onSetTheme(next)
                else onToggleTheme()
              }}
              aria-pressed={!!isDark}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              <span className="knob" aria-hidden>
                <FontAwesomeIcon icon={isDark ? faMoon : faSun} />
              </span>
            </button>
          </div>

          <div className="font-controls d-flex align-items-center" role="group" aria-label="Text size">
            <button
              type="button"
              className="btn btn-link text-white font-link px-2"
              onClick={increaseFont}
              disabled={fontLevel >= FONT_LEVEL_MAX}
              aria-label="Increase text size"
            >
              A+
            </button>
            <button
              type="button"
              className="btn btn-link text-white font-link px-2"
              onClick={resetFont}
              aria-pressed={fontLevel === 0}
              aria-label="Reset text size"
            >
              A
            </button>
            <button
              type="button"
              className="btn btn-link text-white font-link px-2"
              onClick={decreaseFont}
              disabled={fontLevel <= FONT_LEVEL_MIN}
              aria-label="Decrease text size"
            >
              A-
            </button>
          </div>
        </Nav>

        <Collapse in={a11yOpen}>
          <div id={panelId} className="topbar-a11y-panel w-100">
            <p className="mb-1">
              Use text size controls and theme toggle here. Press Tab to reach Skip to main content at the start of the page,
              then navigate with keyboard. Forms announce errors next to each field.
            </p>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setA11yOpen(false)}>
              Close accessibility tips
            </button>
          </div>
        </Collapse>
      </Container>
    </Navbar>
  )
}
