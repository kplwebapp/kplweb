import { useEffect, useState } from 'react'
import { Alert, Spinner } from 'react-bootstrap'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { auctionPublicApi } from '@/services/api/auctionApi'
import { loginPathFor } from '@/utils/authRedirect'
import PageShell from '@/components/common/PageShell'

type Props = {
  children: React.ReactNode
}

/**
 * Auction board: guests go to login; signed-in users need an approved tournament
 * registration (staff with auctions:read may also view).
 */
export default function AuctionAccessRoute({ children }: Props) {
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const hasToken = !!localStorage.getItem('accessToken')
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isAuthenticated && !hasToken) return
    let cancelled = false
    setAllowed(null)
    setError('')
    auctionPublicApi
      .access()
      .then((res) => {
        if (!cancelled) setAllowed(!!res.data.allowed)
      })
      .catch((err) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Unable to verify auction access.'
        if (/sign in|authentication|unauthorized/i.test(message)) {
          setError('login')
          setAllowed(false)
          return
        }
        setAllowed(false)
        setError(message)
      })
    return () => {
      cancelled = true
    }
  }, [hasToken, isAuthenticated])

  if (!isAuthenticated && !hasToken) {
    return <Navigate to={loginPathFor(`${location.pathname}${location.search}`)} replace />
  }

  if (error === 'login') {
    return <Navigate to={loginPathFor(`${location.pathname}${location.search}`)} replace />
  }

  if (allowed === null) {
    return (
      <PageShell title="Auction" description="Checking your access…">
        <div className="d-flex align-items-center gap-2 text-muted">
          <Spinner animation="border" size="sm" role="status" />
          <span>Verifying auction access…</span>
        </div>
      </PageShell>
    )
  }

  if (!allowed) {
    return (
      <PageShell title="Auction" description="Access is limited to approved tournament players.">
        <Alert variant="warning" role="alert">
          {error ||
            'Only players with an approved tournament registration can view the auction board. Register for a tournament and wait for approval, then try again.'}
        </Alert>
        <Link to="/tournaments" className="btn btn-primary">
          Browse tournaments
        </Link>
      </PageShell>
    )
  }

  return <>{children}</>
}
