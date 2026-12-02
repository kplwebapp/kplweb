import { Link, useParams } from 'react-router-dom'
import { Card, Container } from 'react-bootstrap'
import { usePageTitle } from '@/hooks/usePageTitle'
import './TournamentRegister.scss'

/** Shown after a player submits tournament registration payment. */
export default function PaymentSuccess() {
  const { slug = '' } = useParams()
  usePageTitle('Payment successful')

  return (
    <Container as="section" className="tournament-register py-5">
      <Card className="border-0 shadow-sm text-center tournament-register__done">
        <Card.Body className="p-5">
          <div className="tournament-register__done-icon" aria-hidden="true">✓</div>
          <h2 className="mb-2">Payment successful</h2>
          <p className="text-muted mb-4">
            We have recorded your payment. A confirmation was sent to your registered email
            {', and to WhatsApp if your mobile number is on WhatsApp'}.
            Your tournament registration will be confirmed after the organisers verify the payment in their account.
          </p>
          <div className="d-flex flex-wrap gap-2 justify-content-center">
            <Link to={slug ? `/tournaments/${slug}` : '/tournaments'} className="btn btn-primary">
              Back to tournament
            </Link>
            <Link to="/profile" className="btn btn-outline-primary">
              View my profile
            </Link>
          </div>
        </Card.Body>
      </Card>
    </Container>
  )
}
