import { useState } from 'react'
import { Nav, Navbar, Container, Dropdown, Offcanvas } from 'react-bootstrap'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { getProfilePhotoUrl, handleProfilePhotoError } from '@/utils/profilePhoto'
import ActivityMenu from './ActivityMenu'
import './Header.scss'
import logoMain from '../../assets/img-logo-white.png'
import logoMainWhite from '../../assets/img-logo-white.png'

type Props = {
  navigate: (to: string) => void
  isDark: boolean
}

function NavItem({
  to,
  label,
  go,
  currentPath,
}: {
  to: string
  label: string
  go: (path: string) => void
  currentPath: string
}) {
  const active = to === '/' ? currentPath === '/' : currentPath === to || currentPath.startsWith(`${to}/`)
  return (
    <Nav.Link
      href={to}
      active={active}
      aria-current={active ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault()
        go(to)
      }}
    >
      {label}
    </Nav.Link>
  )
}

export default function Header({ navigate, isDark }: Props) {
  const { isAuthenticated, user, logout } = useAuth()
  const location = useLocation()
  const logo = isDark ? logoMainWhite : logoMain
  const photoUrl = getProfilePhotoUrl(user?.profile_photo_url)

  const [menuOpen, setMenuOpen] = useState(false)
  const go = (to: string) => {
    setMenuOpen(false)
    navigate(to)
  }

  const handleLogout = () => {
    void logout().finally(() => go('/logout'))
  }

  return (
    <Navbar
      as="header"
      expand="lg"
      sticky="top"
      expanded={menuOpen}
      onToggle={setMenuOpen}
      role="banner"
    >
      <Container>
        <Navbar.Brand href="/" onClick={(e) => { e.preventDefault(); go('/') }}>
          <img src={logo} alt="Kansara Premier League" className="header-logo" />
        </Navbar.Brand>
        <Navbar.Toggle
          aria-controls="header-menu"
          className="header-menu-toggle"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        />
        <Navbar.Offcanvas
          id="header-menu"
          aria-labelledby="header-menu-title"
          placement="start"
          className="header-offcanvas"
        >
          <Offcanvas.Header closeButton closeVariant="white" className="header-offcanvas__header">
            <Offcanvas.Title id="header-menu-title">
              <img src={logoMainWhite} alt="" className="header-offcanvas__logo" />
              <span className="visually-hidden">Kansara Premier League menu</span>
            </Offcanvas.Title>
          </Offcanvas.Header>
          <Offcanvas.Body className="header-collapse">
            <div className="header-nav-row d-flex flex-column flex-lg-row align-items-start align-items-lg-center justify-content-between w-100">
              <nav className="nav-section nav-center d-flex justify-content-center w-100 mb-3 mb-lg-0" aria-label="Primary">
                <Nav className="flex-column flex-lg-row align-items-start align-items-lg-center gap-2">
                  <NavItem to="/" label="Home" go={go} currentPath={location.pathname} />
                  <NavItem to="/about" label="About" go={go} currentPath={location.pathname} />
                  <ActivityMenu kind="EVENT" label="Events" path="/events" navigate={go} />
                  <NavItem to="/tournaments" label="Tournaments" go={go} currentPath={location.pathname} />
                  <NavItem to="/gallery" label="Gallery" go={go} currentPath={location.pathname} />
                  <NavItem to="/auction" label="Auction" go={go} currentPath={location.pathname} />
                  <NavItem to="/contact" label="Contact" go={go} currentPath={location.pathname} />
                </Nav>
              </nav>
              <div className="nav-section nav-right d-flex align-items-center gap-2">
                {isAuthenticated ? (
                  <Dropdown align="end" className="header-profile-dropdown">
                    <Dropdown.Toggle
                      variant="link"
                      id="header-profile-dropdown"
                      className="header-profile-toggle p-0 border-0"
                      aria-label="Account menu"
                    >
                      <img
                        key={user?.profile_photo_url ?? 'default'}
                        src={photoUrl}
                        alt=""
                        className="header-profile-photo"
                        onError={handleProfilePhotoError}
                      />
                    </Dropdown.Toggle>
                    <Dropdown.Menu>
                      <Dropdown.Item onClick={() => go('/profile')}>View Profile</Dropdown.Item>
                      <Dropdown.Divider />
                      <Dropdown.Item onClick={handleLogout}>Logout</Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown>
                ) : (
                  <button type="button" className="btn btn-outline-white" onClick={() => go('/login')}>
                    Login/Register
                  </button>
                )}
              </div>
            </div>
          </Offcanvas.Body>
        </Navbar.Offcanvas>
      </Container>
    </Navbar>
  )
}
