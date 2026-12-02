/**
 * Outbound notifications for registration / payment.
 * Email and WhatsApp are optional — when credentials are missing, messages are logged only.
 */
const logger = require('../utils/logger');

const smtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM && process.env.SMTP_USER && process.env.SMTP_PASS);

const whatsappConfigured = () =>
  Boolean(process.env.WHATSAPP_API_URL && process.env.WHATSAPP_API_TOKEN);

const sendEmail = async ({ to, subject, text, html }) => {
  if (!to) {
    logger.warn('Email skipped: no recipient', { subject });
    return { sent: false, reason: 'no_recipient' };
  }

  if (!smtpConfigured()) {
    logger.info('Email (dev log — SMTP not configured)', { to, subject, text });
    return { sent: false, reason: 'smtp_not_configured', logged: true };
  }

  // Lazy require so environments without nodemailer still boot.
  let nodemailer;
  try {
    nodemailer = require('nodemailer');
  } catch {
    logger.warn('nodemailer not installed; email logged only', { to, subject });
    logger.info('Email (dev log)', { to, subject, text });
    return { sent: false, reason: 'nodemailer_missing', logged: true };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject,
    text,
    html: html || undefined,
  });
  return { sent: true };
};

/** Send WhatsApp if the number is reachable; otherwise log. Provider is env-driven. */
const sendWhatsApp = async ({ mobile, message }) => {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (!digits) {
    logger.warn('WhatsApp skipped: no mobile', { message });
    return { sent: false, reason: 'no_mobile' };
  }

  if (!whatsappConfigured()) {
    logger.info('WhatsApp (dev log — API not configured)', { mobile: digits, message });
    return { sent: false, reason: 'whatsapp_not_configured', logged: true };
  }

  const response = await fetch(process.env.WHATSAPP_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
    },
    body: JSON.stringify({
      to: digits,
      type: 'text',
      text: { body: message },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    logger.error('WhatsApp send failed', { status: response.status, body });
    return { sent: false, reason: 'provider_error', status: response.status };
  }
  return { sent: true };
};

const notifyPaymentSubmitted = async ({ user, tournament, amount, method, reference }) => {
  const fee = amount != null ? `₹${Number(amount).toFixed(2)}` : 'the registration fee';
  const subject = `Payment received for ${tournament.title}`;
  const text = [
    `Hi ${user.full_name || user.first_name || 'Player'},`,
    '',
    `We have recorded your payment of ${fee} for ${tournament.title}.`,
    method ? `Method: ${method}` : null,
    reference ? `Reference: ${reference}` : null,
    '',
    'Your registration will be confirmed after the organisers verify the payment in their account.',
    '',
    '— Kansara Premier League',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappText = `KPL: Payment of ${fee} for ${tournament.title} recorded${reference ? ` (ref ${reference})` : ''}. Registration is confirmed after admin verifies the payment.`;

  const [email, whatsapp] = await Promise.all([
    sendEmail({ to: user.email, subject, text }),
    sendWhatsApp({ mobile: user.mobile, message: whatsappText }),
  ]);
  return { email, whatsapp };
};

const WORKFLOW_LABELS = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PENDING_REVIEW: 'Pending Review',
  UNDER_REVIEW: 'Under Review',
  INFO_REQUIRED: 'Additional Information Required',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  WAITLISTED: 'Waitlisted',
  WITHDRAWN: 'Withdrawn',
  CANCELLED: 'Cancelled',
};

const notifyRegistrationStatus = async ({ email, mobile, fullName, registrationNumber, tournamentTitle, workflowStatus, reason }) => {
  const label = WORKFLOW_LABELS[workflowStatus] || workflowStatus;
  const message = [
    `Your registration ${registrationNumber || ''} for ${tournamentTitle} is now ${label}.`.replace('  ', ' '),
    reason ? `Reason: ${reason}` : null,
  ].filter(Boolean).join(' ');
  const [emailResult, whatsapp] = await Promise.all([
    sendEmail({
      to: email,
      subject: `KPL registration ${label}`,
      text: `Hi ${fullName || 'Player'},\n\n${message}\n\n— Kansara Premier League`,
    }),
    sendWhatsApp({ mobile, message: `KPL: ${message}` }),
  ]);
  return { email: emailResult, whatsapp };
};

module.exports = {
  sendEmail,
  sendWhatsApp,
  notifyPaymentSubmitted,
  notifyRegistrationStatus,
};
