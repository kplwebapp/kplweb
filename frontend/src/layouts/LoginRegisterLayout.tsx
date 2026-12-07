import type { ReactNode } from 'react'
import { Container, Row, Col, Card } from 'react-bootstrap'
import { usePageTitle } from '@/hooks/usePageTitle'
import SkipLink from '@/components/a11y/SkipLink'
import './LoginRegisterLayout.scss'

type Props = {
  title: string
  subtitle: string
  illustrationTitle: string
  illustrationSubtitle: string
  children: ReactNode
  navigate?: (to: string) => void
}

export default function LoginRegisterLayout({
  title,
  subtitle,
  illustrationTitle,
  illustrationSubtitle,
  children,
}: Props) {
  usePageTitle(title)

  return (
    <Container fluid className="login-register-container px-0">
      <SkipLink />
      <Row className="w-100 h-100 gx-0">
        <Col
          lg={6}
          className="illustration-col d-none d-lg-flex align-items-center justify-content-center"
          aria-hidden="true"
        >
          <div className="illustration">
            <div className="illustration-content">
              <p className="h2 mb-0">{illustrationTitle}</p>
              <p>{illustrationSubtitle}</p>
            </div>
          </div>
        </Col>
        <Col lg={6} xs={12} className="d-flex align-items-start justify-content-center form-col">
          <main id="main-content" className="w-100" tabIndex={-1}>
            <Card className="border-0 shadow-none form-card w-100">
              <Card.Body>
                <div className="form-header page-heading">
                  <h1 className="page-heading__title">{title}</h1>
                  <p className="page-heading__description">{subtitle}</p>
                </div>
                {children}
              </Card.Body>
            </Card>
          </main>
        </Col>
      </Row>
    </Container>
  )
}
