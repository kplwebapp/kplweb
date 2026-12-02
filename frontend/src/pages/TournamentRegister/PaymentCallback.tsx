import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Card, Container, Spinner } from 'react-bootstrap'
import { useAuth } from '@/contexts/AuthContext'
import { registrationApi } from '@/services/api/registrationApi'
import { loginPathFor } from '@/utils/authRedirect'
import { usePageTitle } from '@/hooks/usePageTitle'
import './TournamentRegister.scss'

/**
 * Razorpay redirect return URL.
 * Query on success: razorpay_payment_id, razorpay_order_id, razorpay_signature
 * Query on failure: error[code], error[description], …
 */
export default function PaymentCallback() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [error, setError] = useState('')

  usePageTitle('Confirming payment')

  useEffect(() => {
    if (!isAuthenticated) {
      navigate(loginPathFor(`/tournaments/${slug}/register`), { replace: true })
      return
    }

    const errorCode =
      searchParams.get('error[code]') ||
      searchParams.get('error_code') ||
      searchParams.get('error')
    const errorDescription =
      searchParams.get('error[description]') ||
      searchParams.get('error_description') ||
      searchParams.get('error_msg')

    if (errorCode) {
      setError(errorDescription || 'Payment was cancelled or failed at the gateway.')
      return
    }

    const orderId = searchParams.get('razorpay_order_id')
    const paymentId = searchParams.get('razorpay_payment_id')
    const signature = searchParams.get('razorpay_signature')

    if (!orderId || !paymentId || !signature) {
      setError('Payment details were missing after returning from the gateway. Please try again.')
      return
    }

    let cancelled = false
    registrationApi
      .submitPayment(slug, {
        payment_method: 'ONLINE',
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      })
      .then(() => {
        if (!cancelled) navigate(`/tournaments/${slug}/payment-success`, { replace: true })
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not confirm payment with the server.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, navigate, searchParams, slug])

  if (error) {
    return (
      <Container as="section" className="tournament-register py-5">
        <Card className="border-0 shadow-sm text-center tournament-register__done">
          <Card.Body className="p-5">
            <h2 className="mb-2">Payment not completed</h2>
            <Alert variant="danger" className="text-start">{error}</Alert>
            <div className="d-flex flex-wrap gap-2 justify-content-center">
              <Link to={`/tournaments/${slug}/register`} className="btn btn-primary">
                Try payment again
              </Link>
              <Link to={`/tournaments/${slug}`} className="btn btn-outline-secondary">
                Back to tournament
              </Link>
            </div>
          </Card.Body>
        </Card>
      </Container>
    )
  }

  return (
    <Container as="section" className="tournament-register py-5">
      <Card className="border-0 shadow-sm text-center tournament-register__done">
        <Card.Body className="p-5">
          <Spinner animation="border" className="mb-3" />
          <h2 className="mb-2">Confirming your payment</h2>
          <p className="text-muted mb-0">Please wait while we verify the payment with the gateway.</p>
        </Card.Body>
      </Card>
    </Container>
  )
}
