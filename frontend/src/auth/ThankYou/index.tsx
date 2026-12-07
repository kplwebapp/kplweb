import { Alert, Button } from 'react-bootstrap'
import LoginRegisterLayout from '../../layouts/LoginRegisterLayout'
import './ThankYou.scss'

type Props = {
  navigate: (to: string) => void
}

export default function ThankYou({ navigate }: Props) {
  return (
    <LoginRegisterLayout
      title="Thank You"
      subtitle="Your account has been created successfully"
      illustrationTitle="Welcome to KPL"
      illustrationSubtitle="You're now part of the Kansara Premier League community"
    >
      <div className="thank-you-content text-center">
        <Alert variant="success" className="mb-4">
          Registration completed successfully. You can sign in anytime to manage your profile and join league activities.
        </Alert>
        <Button variant="primary" className="submit-btn w-100" onClick={() => navigate('/')}>
          Go to Homepage
        </Button>
        <Button variant="link" className="mt-2" onClick={() => navigate('/login')}>
          Sign in
        </Button>
      </div>
    </LoginRegisterLayout>
  )
}
