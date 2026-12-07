import { Alert, Button } from 'react-bootstrap'
import LoginRegisterLayout from '../../layouts/LoginRegisterLayout'
import './Logout.scss'

type Props = {
  navigate: (to: string) => void
}

export default function Logout({ navigate }: Props) {
  return (
    <LoginRegisterLayout
      title="Signed Out"
      subtitle="You have been logged out successfully"
      illustrationTitle="See You Soon"
      illustrationSubtitle="Thanks for visiting Kansara Premier League"
    >
      <div className="logout-content text-center">
        <div className="logout-icon" aria-hidden="true">
          ✓
        </div>
        <Alert variant="info" className="mb-4">
          Your session has ended. Sign in again anytime to access your profile and league updates.
        </Alert>
        <Button variant="primary" className="submit-btn w-100" onClick={() => navigate('/')}>
          Go to Homepage
        </Button>
        <Button variant="link" className="mt-2" onClick={() => navigate('/login')}>
          Sign in again
        </Button>
      </div>
    </LoginRegisterLayout>
  )
}
