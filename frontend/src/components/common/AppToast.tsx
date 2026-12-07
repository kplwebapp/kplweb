import { Toast, ToastContainer } from 'react-bootstrap'
import './AppToast.scss'

type Props = {
  show: boolean
  onClose: () => void
  message: string
  variant?: 'success' | 'danger' | 'info' | 'warning'
  delay?: number
}

export default function AppToast({
  show,
  onClose,
  message,
  variant = 'success',
  delay = 4000,
}: Props) {
  const lightText = variant === 'success' || variant === 'danger'
  const assertive = variant === 'danger'

  return (
    <>
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {!assertive && show ? message : ''}
      </div>
      <div className="visually-hidden" role="alert" aria-live="assertive" aria-atomic="true">
        {assertive && show ? message : ''}
      </div>
      <ToastContainer position="top-end" className="app-toast-container" aria-hidden="true">
        <Toast bg={variant} onClose={onClose} show={show} delay={delay} autohide>
          <Toast.Body className={lightText ? 'text-white' : undefined}>{message}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}
