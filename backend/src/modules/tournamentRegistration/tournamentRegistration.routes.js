const { Router } = require('express');
const { authenticate } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const authorizeKind = require('../events/authorizeKind');
const eventsRepository = require('../events/events.repository');
const {
  slugParamsSchema,
  cricketRegistrationSchema,
  paymentSubmitSchema,
  adminRegistrationParamsSchema,
  adminNoteSchema,
} = require('./tournamentRegistration.validation');
const controller = require('./tournamentRegistration.controller');

/** Mounted under /events */
const router = Router();

const kindFromRecord = (req) => eventsRepository.findKindById(req.params.id);

router.get('/slug/:slug/registration', authenticate, validate(slugParamsSchema, 'params'), controller.getForm);
router.put(
  '/slug/:slug/registration',
  authenticate,
  validate(slugParamsSchema, 'params'),
  validate(cricketRegistrationSchema),
  controller.register
);
router.post(
  '/slug/:slug/registration/payment/order',
  authenticate,
  validate(slugParamsSchema, 'params'),
  controller.createPaymentOrder
);
router.post(
  '/slug/:slug/registration/payment',
  authenticate,
  validate(slugParamsSchema, 'params'),
  validate(paymentSubmitSchema),
  controller.submitPayment
);

router.patch(
  '/:id/registrations/:registrationId/confirm',
  authenticate,
  validate(adminRegistrationParamsSchema, 'params'),
  authorizeKind('write', kindFromRecord),
  validate(adminNoteSchema),
  controller.confirmPaymentAndApprove
);
router.patch(
  '/:id/registrations/:registrationId/reject',
  authenticate,
  validate(adminRegistrationParamsSchema, 'params'),
  authorizeKind('write', kindFromRecord),
  validate(adminNoteSchema),
  controller.rejectRegistration
);

module.exports = router;
