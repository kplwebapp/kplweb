import { useState } from 'react'
import { Alert, Button, Spinner } from 'react-bootstrap'
import {
  registrationApi,
  type RegistrationForm,
  type TournamentRegistration,
} from '@/services/api/registrationApi'

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
  }
}

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })

type Props = {
  slug: string
  form: RegistrationForm
  registration: TournamentRegistration
  /** Gateway returns via /payment/callback; kept optional for call-site compatibility. */
  onPaid?: (registration: TournamentRegistration) => void
}

/** Sends the player to Razorpay’s hosted payment page (UPI, card, netbanking, wallets). */
export default function PaymentSection({ slug, form, registration }: Props) {
  const tournament = form.tournament
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const fee = registration.payment_amount ?? tournament.registration_fee
  const feeLabel = fee != null ? `₹${Number(fee).toFixed(2)}` : 'registration fee'

  const payViaGateway = async () => {
    setSaving(true)
    setError('')
    try {
      if (!tournament.online_checkout_available) {
        throw new Error(
          'Payment gateway is not configured yet. Please ask the organisers to enable online payments.',
        )
      }

      const ready = await loadRazorpay()
      if (!ready || !window.Razorpay) {
        throw new Error('Could not open the payment gateway. Check your connection and try again.')
      }

      const order = (await registrationApi.createPaymentOrder(slug)).data
      const callbackUrl = `${window.location.origin}/tournaments/${encodeURIComponent(slug)}/payment/callback`

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'Kansara Premier League',
        description: `${order.tournament_title} — registration fee`,
        order_id: order.order_id,
        prefill: {
          name: [form.personal.first_name, form.personal.last_name].filter(Boolean).join(' '),
          email: form.personal.email,
          contact: form.personal.mobile || undefined,
        },
        notes: {
          tournament_slug: slug,
          registration_id: String(order.registration_id),
        },
        // Full-page redirect to Razorpay, then back to our callback URL.
        callback_url: callbackUrl,
        redirect: true,
      })

      rzp.open()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start payment.')
      setSaving(false)
    }
  }

  return (
    <div>
      <Alert variant="info" className="mb-3">
        Registration fee: <strong>{feeLabel}</strong>. You will be redirected to the secure payment gateway to pay
        by UPI, card, net banking or wallet. After payment, organisers verify the amount in their account before
        confirming your registration.
      </Alert>

      {error && <Alert variant="danger">{error}</Alert>}

      <Button
        type="button"
        variant="primary"
        size="lg"
        disabled={saving || !tournament.online_checkout_available}
        onClick={() => void payViaGateway()}
      >
        {saving ? (
          <>
            <Spinner size="sm" animation="border" className="me-2" />
            Redirecting to payment…
          </>
        ) : (
          `Pay ${feeLabel} securely`
        )}
      </Button>

      <div className="form-text mt-2">
        {tournament.online_checkout_available
          ? 'You will leave this site briefly to complete payment on the gateway.'
          : 'Online payment is temporarily unavailable. Please contact the organisers.'}
      </div>
    </div>
  )
}
