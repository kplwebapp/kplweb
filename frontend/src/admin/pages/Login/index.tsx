import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Alert, Button, Card, Col, Container, FloatingLabel, Form, Row } from 'react-bootstrap'
import { authApi } from '@/services/api/authApi'
import { ADMIN_BASE } from '@/admin/config/sidebar'
import { adminSession } from '@/utils/adminSession'

export default function LoginPage() {
  const [searchParams] = useSearchParams()
  if (adminSession.getToken()) return <Navigate to={ADMIN_BASE} replace />
  // Old idle links used ?expired=1 — send them to the dedicated notice page.
  if (searchParams.get('expired') === '1') {
    return <Navigate to={`${ADMIN_BASE}/session-expired`} replace />
  }
  return <LoginForm />
}

function LoginForm() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await authApi.adminLogin(email, password)
      adminSession.save(res.data.accessToken, res.data.refreshToken, res.data.user)
      navigate(ADMIN_BASE, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to API. Check backend is running.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-login-page d-flex align-items-center">
      <Container>
        <Row className="justify-content-center">
          <Col sm={10} md={6} lg={4}>
            <Card className="border-0 shadow">
              <Card.Body className="p-4">
                <h1 className="h4 mb-1">KPL Admin</h1>
                <p className="text-muted small mb-4">
                  Sign in with an admin account. This is separate from the member login on the website.
                </p>

                {error && <Alert variant="danger" role="alert">{error}</Alert>}

                <Form onSubmit={handleSubmit}>
                  <FloatingLabel controlId="admin-email" label="Email" className="mb-3">
                    <Form.Control
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={loading}
                      placeholder="Email"
                      autoComplete="username"
                    />
                  </FloatingLabel>
                  <FloatingLabel controlId="admin-password" label="Password" className="mb-3">
                    <Form.Control
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading}
                      placeholder="Password"
                      autoComplete="current-password"
                    />
                  </FloatingLabel>
                  <Button type="submit" variant="primary" className="w-100" disabled={loading}>
                    {loading ? 'Signing in…' : 'Sign In'}
                  </Button>
                </Form>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  )
}
