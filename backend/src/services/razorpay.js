const ApiError = require('../utils/ApiError');

const keyId = () => process.env.RAZORPAY_KEY_ID || '';
const keySecret = () => process.env.RAZORPAY_KEY_SECRET || '';

const isConfigured = () => Boolean(keyId() && keySecret());

const authHeader = () =>
  `Basic ${Buffer.from(`${keyId()}:${keySecret()}`).toString('base64')}`;

/** Amount in INR → paise for Razorpay. */
const toPaise = (inr) => Math.round(Number(inr) * 100);

const createOrder = async ({ amountInr, receipt, notes = {} }) => {
  if (!isConfigured()) {
    throw new ApiError(
      503,
      'Payment gateway is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the API server.'
    );
  }
  const amount = toPaise(amountInr);
  if (!amount || amount < 100) throw new ApiError(400, 'Registration fee must be at least ₹1.00');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: 'INR',
      receipt: String(receipt).slice(0, 40),
      notes,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(502, data.error?.description || 'Could not start online payment.');
  }
  return data;
};

const verifyPaymentSignature = ({ orderId, paymentId, signature }) => {
  const crypto = require('crypto');
  const expected = crypto
    .createHmac('sha256', keySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return expected === signature;
};

module.exports = {
  isConfigured,
  keyId,
  createOrder,
  verifyPaymentSignature,
};
