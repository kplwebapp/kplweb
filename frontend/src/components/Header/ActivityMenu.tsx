import { useEffect, useId, useRef, useState } from 'react'
import { Nav, NavDropdown } from 'react-bootstrap'
import { activitiesApi, type Activity, type ActivityKind } from '@/services/api/activitiesApi'

type Props = {
  kind: ActivityKind
  label: string
  path: string
  navigate: (to: string) => void
}

/**
 * List-page link when nothing is upcoming; otherwise a keyboard-accessible dropdown
 * of upcoming titles. Enter/Space toggles; Escape closes; hover still works on desktop.
 */
export default function ActivityMenu({ kind, label, path, navigate }: Props) {
  const [items, setItems] = useState<Activity[]>([])
  const [show, setShow] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    let cancelled = false
    activitiesApi
      .listPublic(kind)
      .then((res) => {
        if (!cancelled) setItems(res.data)
      })
      .catch(() => {
        if (!cancelled) setItems([])
      })
    return () => {
      cancelled = true
    }
  }, [kind])

  useEffect(() => {
    if (!show) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setShow(false)
      const toggle = rootRef.current?.querySelector<HTMLElement>('.dropdown-toggle')
      toggle?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [show])

  if (items.length === 0) {
    return (
      <Nav.Link
        href={path}
        onClick={(e) => {
          e.preventDefault()
          navigate(path)
        }}
      >
        {label}
      </Nav.Link>
    )
  }

  return (
    <div
      ref={rootRef}
      className="header-activity-menu"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      <NavDropdown
        title={label}
        id={`header-${kind.toLowerCase()}-dropdown`}
        className="header-activity-dropdown"
        show={show}
        onToggle={(next) => setShow(next)}
        aria-controls={menuId}
      >
        <div id={menuId}>
          <NavDropdown.Item
            href={path}
            onClick={(e) => {
              e.preventDefault()
              setShow(false)
              navigate(path)
            }}
          >
            All {label}
          </NavDropdown.Item>
          <NavDropdown.Divider />
          {items.map((item) => (
            <NavDropdown.Item
              key={item.event_id}
              href={`${path}/${item.slug}`}
              onClick={(e) => {
                e.preventDefault()
                setShow(false)
                navigate(`${path}/${item.slug}`)
              }}
            >
              {item.title}
            </NavDropdown.Item>
          ))}
        </div>
      </NavDropdown>
    </div>
  )
}
