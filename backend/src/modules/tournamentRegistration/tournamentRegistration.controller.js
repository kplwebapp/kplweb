const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./tournamentRegistration.service');

const tournamentRegistrationController = {
  getForm: asyncHandler(async (req, res) => {
    return ApiResponse.success(res, await service.getForm(req.params.slug, req.user.id));
  }),

  register: asyncHandler(async (req, res) => {
    const result = await service.register(req.params.slug, req.user.id, req.body);
    const message = result.created
      ? result.needs_payment
        ? 'Registration saved — please complete payment'
        : 'Registration submitted — awaiting organiser confirmation'
      : 'Your registration details were updated';
    return ApiResponse.success(res, result, message, result.created ? 201 : 200);
  }),

  createPaymentOrder: asyncHandler(async (req, res) => {
    const result = await service.createPaymentOrder(req.params.slug, req.user.id);
    return ApiResponse.success(res, result, 'Payment order created');
  }),

  submitPayment: asyncHandler(async (req, res) => {
    const result = await service.submitPayment(req.params.slug, req.user.id, req.body);
    return ApiResponse.success(res, result, 'Payment recorded — awaiting organiser verification');
  }),

  confirmPaymentAndApprove: asyncHandler(async (req, res) => {
    const result = await service.confirmPaymentAndApprove(
      Number(req.params.id),
      Number(req.params.registrationId),
      req.user.id,
      req.body?.note
    );
    return ApiResponse.success(res, result, 'Payment verified and registration confirmed');
  }),

  rejectRegistration: asyncHandler(async (req, res) => {
    const result = await service.rejectRegistration(
      Number(req.params.id),
      Number(req.params.registrationId),
      req.user.id,
      req.body?.note
    );
    return ApiResponse.success(res, result, 'Registration rejected');
  }),
};

module.exports = tournamentRegistrationController;
