import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Card, Container, FloatingLabel, Form } from 'react-bootstrap'
import { api, session, type AuthUser } from '../api'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = form.handleSubmit(async (values) => {
    setError('')
    try {
      const result = await api<{ accessToken: string; user: AuthUser }>('/api/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify(values),
      })
      session.setToken(result.data.accessToken)
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed')
    }
  })

  return (
    <Container className="d-flex min-vh-100 align-items-center justify-content-center">
      <Card className="shadow-sm" style={{ width: 'min(440px, 100%)' }}>
        <Card.Body className="p-4">
          <div className="text-accent fw-semibold small text-uppercase">Kansara Premier League</div>
          <Card.Title as="h1" className="h3">Administration</Card.Title>
          <Card.Text className="text-secondary">Sign in with an administrator account. This portal is separate from the public website.</Card.Text>
          <Form onSubmit={onSubmit}>
            <FloatingLabel controlId="admin-email" label="Email" className="mb-3">
              <Form.Control type="email" placeholder="Email" {...form.register('email')} isInvalid={Boolean(form.formState.errors.email)} />
            </FloatingLabel>
            {form.formState.errors.email && <div className="invalid-feedback d-block mb-3">{form.formState.errors.email.message}</div>}
            <FloatingLabel controlId="admin-password" label="Password" className="mb-3">
              <Form.Control type="password" placeholder="Password" {...form.register('password')} isInvalid={Boolean(form.formState.errors.password)} />
            </FloatingLabel>
            {form.formState.errors.password && <div className="invalid-feedback d-block mb-3">{form.formState.errors.password.message}</div>}
            {error && <Alert variant="danger">{error}</Alert>}
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  )
}
