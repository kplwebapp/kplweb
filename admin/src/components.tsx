import type { ReactNode } from 'react'
import { Alert, Badge, Modal, Spinner, Stack } from 'react-bootstrap'
import { WORKFLOW_LABELS } from './api'

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
    </Modal>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <Alert variant="light" className="text-center">{children}</Alert>
}

export function ErrorText({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  return <Alert variant="danger">{message}</Alert>
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="text-center py-5 text-secondary">
      <Spinner animation="border" role="status" className="me-2" />
      {label}
    </div>
  )
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <Stack direction="horizontal" className="justify-content-between align-items-start mb-3 flex-wrap" gap={2}>
      <div>
        <div className="text-accent fw-semibold small text-uppercase">{eyebrow}</div>
        <h1 className="h3 mb-0">{title}</h1>
      </div>
      {children && <Stack direction="horizontal" gap={2} className="flex-wrap">{children}</Stack>}
    </Stack>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const bg = status === 'APPROVED' ? 'success'
    : status === 'REJECTED' || status === 'CANCELLED' ? 'danger'
      : status === 'PENDING_REVIEW' || status === 'UNDER_REVIEW' || status === 'INFO_REQUIRED' || status === 'WAITLISTED' ? 'warning'
        : 'secondary'
  return <Badge bg={bg}>{WORKFLOW_LABELS[status] || status}</Badge>
}
