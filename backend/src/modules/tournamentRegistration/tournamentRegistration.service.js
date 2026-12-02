const ApiError = require('../../utils/ApiError');
const eventsRepository = require('../events/events.repository');
const { getProfile } = require('../profile/profile.service');
const { notifyPaymentSubmitted, notifyRegistrationStatus } = require('../../services/notifications');
const logger = require('../../utils/logger');
const razorpay = require('../../services/razorpay');
const repo = require('./tournamentRegistration.repository');

const CRICKET_CATEGORY = 'cricket';

const PAYMENT_METHODS = ['ONLINE', 'UPI', 'BANK_TRANSFER', 'CARD', 'NETBANKING', 'WALLET'];

const findCricketTournament = async (slug) => {
  const item = await eventsRepository.findPublicBySlug(slug);
  if (!item || item.kind !== 'TOURNAMENT') throw new ApiError(404, 'Tournament not found');
  if (item.category_slug !== CRICKET_CATEGORY) {
    throw new ApiError(400, 'Online registration is only available for cricket tournaments.');
  }
  return item;
};

const personalDetails = (profile) => ({
  first_name: profile.first_name,
  middle_name: profile.middle_name,
  last_name: profile.last_name,
  vibhaag: profile.vibhaag,
  date_of_birth: profile.date_of_birth,
  mobile: profile.mobile,
  email: profile.email,
});

const summary = (item) => ({
  event_id: item.event_id,
  title: item.title,
  slug: item.slug,
  status: item.status,
  event_date: item.event_date,
  end_date: item.end_date,
  venue: item.venue,
  category_name: item.category_name,
  image_url: item.image_url,
  requires_payment: Boolean(item.requires_payment),
  registration_fee: item.registration_fee != null ? Number(item.registration_fee) : null,
  payment_upi_id: item.payment_upi_id,
  payment_account_name: item.payment_account_name,
  payment_account_details: item.payment_account_details,
  online_checkout_available: razorpay.isConfigured(),
});

const publicRegistration = (row) => {
  if (!row) return null;
  return {
    registration_id: row.registration_id,
    status: row.status,
    workflow_status: row.workflow_status || null,
    status_reason: row.rejection_reason || null,
    registration_number: row.registration_number || null,
    registered_at: row.registered_at,
    payment_required: Boolean(row.payment_required),
    payment_amount: row.payment_amount != null ? Number(row.payment_amount) : null,
    payment_status: row.payment_status,
    payment_method: row.payment_method,
    payment_reference: row.payment_reference,
    payment_submitted_at: row.payment_submitted_at,
    payment_confirmed_at: row.payment_confirmed_at,
  };
};

const tournamentRegistrationService = {
  getForm: async (slug, userId) => {
    const item = await findCricketTournament(slug);
    const [profile, skills, registration] = await Promise.all([
      getProfile(userId),
      repo.findCricketSkills(userId),
      repo.findRegistration(item.event_id, userId),
    ]);
    return {
      tournament: summary(item),
      is_open: item.status === 'UPCOMING',
      personal: personalDetails(profile),
      skills,
      registration: publicRegistration(registration),
      payment_methods: PAYMENT_METHODS,
    };
  },

  register: async (slug, userId, skills) => {
    const item = await findCricketTournament(slug);
    if (item.status !== 'UPCOMING') {
      throw new ApiError(400, 'Registration is closed because this tournament has already started.');
    }
    const { created, ...registration } = await repo.register(item.event_id, userId, skills, {
      requires_payment: item.requires_payment,
      registration_fee: item.registration_fee,
    });
    return {
      created,
      registration: publicRegistration(registration),
      skills,
      needs_payment:
        Boolean(registration.payment_required) &&
        registration.payment_status === 'AWAITING_PAYMENT',
    };
  },

  createPaymentOrder: async (slug, userId) => {
    const item = await findCricketTournament(slug);
    if (!item.requires_payment) throw new ApiError(400, 'This tournament does not require payment.');
    const registration = await repo.findRegistration(item.event_id, userId);
    if (!registration) throw new ApiError(400, 'Register for the tournament before paying.');
    if (registration.payment_status === 'PAYMENT_CONFIRMED') {
      throw new ApiError(400, 'Payment is already confirmed.');
    }
    if (['CONFIRMED', 'REJECTED'].includes(registration.status)) {
      throw new ApiError(400, 'This registration can no longer accept payment.');
    }

    const order = await razorpay.createOrder({
      amountInr: registration.payment_amount ?? item.registration_fee,
      receipt: `reg_${registration.registration_id}`,
      notes: {
        event_id: String(item.event_id),
        registration_id: String(registration.registration_id),
        user_id: String(userId),
      },
    });
    await repo.setProviderOrderId(registration.registration_id, order.id);
    return {
      key_id: razorpay.keyId(),
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      registration_id: registration.registration_id,
      tournament_title: item.title,
    };
  },

  submitPayment: async (slug, userId, body) => {
    const item = await findCricketTournament(slug);
    if (!item.requires_payment) throw new ApiError(400, 'This tournament does not require payment.');

    const registration = await repo.findRegistration(item.event_id, userId);
    if (!registration) throw new ApiError(400, 'Register for the tournament before paying.');
    if (registration.payment_status === 'PAYMENT_CONFIRMED') {
      throw new ApiError(400, 'Payment is already confirmed.');
    }
    if (registration.status === 'REJECTED') {
      throw new ApiError(400, 'This registration was rejected.');
    }

    const method = String(body.payment_method || '').toUpperCase();
    if (!PAYMENT_METHODS.includes(method)) {
      throw new ApiError(400, 'Choose a valid payment method.');
    }

    let reference = String(body.payment_reference || '').trim();
    let orderId = body.razorpay_order_id || null;
    let paymentId = body.razorpay_payment_id || null;

    if (body.razorpay_payment_id && body.razorpay_order_id && body.razorpay_signature) {
      if (!razorpay.verifyPaymentSignature({
        orderId: body.razorpay_order_id,
        paymentId: body.razorpay_payment_id,
        signature: body.razorpay_signature,
      })) {
        throw new ApiError(400, 'Online payment verification failed.');
      }
      reference = reference || body.razorpay_payment_id;
      orderId = body.razorpay_order_id;
      paymentId = body.razorpay_payment_id;
    } else if (!reference) {
      throw new ApiError(400, 'Enter the UTR / transaction reference for your payment.');
    }

    const updated = await repo.markPaymentSubmitted(registration.registration_id, {
      method,
      reference,
      orderId,
      paymentId,
    });

    const profile = await getProfile(userId);
    await notifyPaymentSubmitted({
      user: profile,
      tournament: item,
      amount: updated.payment_amount ?? item.registration_fee,
      method,
      reference,
    });

    return {
      registration: publicRegistration(updated),
      notifications_queued: true,
    };
  },

  confirmPaymentAndApprove: async (eventId, registrationId, adminUserId, note) => {
    const row = await repo.findRegistrationById(eventId, registrationId);
    if (!row) throw new ApiError(404, 'Registration not found');
    if (row.status === 'CONFIRMED') throw new ApiError(400, 'Registration is already confirmed.');
    if (row.status === 'REJECTED') throw new ApiError(400, 'Registration was rejected.');
    if (row.payment_required && row.payment_status !== 'PAYMENT_SUBMITTED' && row.payment_status !== 'PAYMENT_CONFIRMED') {
      throw new ApiError(400, 'Wait until the player submits payment, then verify it in your account before confirming.');
    }
    const updated = await repo.confirmPaymentAndApprove(registrationId, adminUserId, note || null);
    const event = await eventsRepository.findById(eventId);
    notifyRegistrationStatus({
      email: row.email,
      mobile: row.mobile,
      fullName: row.full_name,
      registrationNumber: updated.registration_number,
      tournamentTitle: event?.title || 'your tournament',
      workflowStatus: 'APPROVED',
      reason: note || null,
    }).catch((error) => logger.error('Registration approval notice failed', { message: error.message }));
    return publicRegistration(updated);
  },

  rejectRegistration: async (eventId, registrationId, adminUserId, note) => {
    const row = await repo.findRegistrationById(eventId, registrationId);
    if (!row) throw new ApiError(404, 'Registration not found');
    if (row.status === 'CONFIRMED') {
      throw new ApiError(400, 'Confirmed registrations cannot be rejected here.');
    }
    const updated = await repo.rejectRegistration(registrationId, adminUserId, note || null);
    const event = await eventsRepository.findById(eventId);
    notifyRegistrationStatus({
      email: row.email,
      mobile: row.mobile,
      fullName: row.full_name,
      registrationNumber: updated.registration_number,
      tournamentTitle: event?.title || 'your tournament',
      workflowStatus: 'REJECTED',
      reason: note || null,
    }).catch((error) => logger.error('Registration rejection notice failed', { message: error.message }));
    return publicRegistration(updated);
  },
};

module.exports = tournamentRegistrationService;
