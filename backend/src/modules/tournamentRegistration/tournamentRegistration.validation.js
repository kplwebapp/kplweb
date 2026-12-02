const Joi = require('joi');
const { PERSONA_FIELD_DEFS } = require('../profile/profile.persona.constants');

const optionsOf = (key) => PERSONA_FIELD_DEFS.cricketer.find((f) => f.key === key).options;
const choice = (key, label) =>
  Joi.string().trim().valid(...optionsOf(key)).required().label(label)
    .messages({ 'any.only': `Choose a valid ${label.toLowerCase()}`, 'any.required': `${label} is required` });

const slugParamsSchema = Joi.object({ slug: Joi.string().trim().max(200).required() });

const cricketRegistrationSchema = Joi.object({
  batting_style: choice('batting_style', 'Batting style'),
  bowling_style: choice('bowling_style', 'Bowling style'),
  is_wicketkeeper: choice('is_wicketkeeper', 'Wicketkeeper'),
  tshirt_size: choice('tshirt_size', 'T-shirt size'),
  trouser_size: choice('trouser_size', 'Trouser size'),
  tshirt_number: Joi.number().integer().min(0).max(999).required().label('T-shirt number')
    .messages({ 'any.required': 'T-shirt number is required' }),
});

const paymentSubmitSchema = Joi.object({
  payment_method: Joi.string()
    .valid('ONLINE', 'UPI', 'BANK_TRANSFER', 'CARD', 'NETBANKING', 'WALLET')
    .required(),
  payment_reference: Joi.string().trim().max(200).allow('', null),
  razorpay_order_id: Joi.string().trim().max(100).allow('', null),
  razorpay_payment_id: Joi.string().trim().max(100).allow('', null),
  razorpay_signature: Joi.string().trim().max(200).allow('', null),
});

const adminRegistrationParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
  registrationId: Joi.number().integer().positive().required(),
});

const adminNoteSchema = Joi.object({
  note: Joi.string().trim().max(1000).allow('', null),
});

module.exports = {
  slugParamsSchema,
  cricketRegistrationSchema,
  paymentSubmitSchema,
  adminRegistrationParamsSchema,
  adminNoteSchema,
};
