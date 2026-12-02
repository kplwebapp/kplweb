const pool = require('../../config/database');

const CRICKETER = 'cricketer';

const REGISTRATION_SELECT = `
  registration_id, registration_number, status, workflow_status, rejection_reason, registered_at,
  payment_required, payment_amount, payment_status, payment_method, payment_reference,
  payment_provider_order_id, payment_provider_payment_id,
  payment_submitted_at, payment_confirmed_at, admin_note
`;

const tournamentRegistrationRepository = {
  findRegistration: async (eventId, userId) => {
    const { rows } = await pool.query(
      `SELECT ${REGISTRATION_SELECT}
       FROM tournament_registrations
       WHERE event_id = $1 AND user_id = $2`,
      [eventId, userId]
    );
    return rows[0] || null;
  },

  findRegistrationById: async (eventId, registrationId) => {
    const { rows } = await pool.query(
      `SELECT tr.*, u.email, u.mobile, u.full_name, u.first_name, u.last_name, u.user_id
       FROM tournament_registrations tr
       JOIN users u ON u.user_id = tr.user_id
       WHERE tr.event_id = $1 AND tr.registration_id = $2`,
      [eventId, registrationId]
    );
    return rows[0] || null;
  },

  findCricketSkills: async (userId) => {
    const { rows } = await pool.query(
      `SELECT answers FROM member_persona_profiles
       WHERE user_id = $1 AND persona_type = $2
       ORDER BY persona_profile_id
       LIMIT 1`,
      [userId, CRICKETER]
    );
    return rows[0]?.answers || null;
  },

  /** Saves cricket skills and upserts tournament registration with payment flags. */
  register: async (eventId, userId, skills, payment) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const updated = await client.query(
        `UPDATE member_persona_profiles
         SET answers = $3, updated_at = CURRENT_TIMESTAMP
         WHERE persona_profile_id = (
           SELECT persona_profile_id FROM member_persona_profiles
           WHERE user_id = $1 AND persona_type = $2
           ORDER BY persona_profile_id LIMIT 1
         )`,
        [userId, CRICKETER, skills]
      );
      if (updated.rowCount === 0) {
        await client.query(
          `INSERT INTO member_persona_profiles (user_id, persona_type, answers) VALUES ($1, $2, $3)`,
          [userId, CRICKETER, skills]
        );
      }

      const paymentRequired = Boolean(payment.requires_payment);
      const paymentAmount = paymentRequired ? payment.registration_fee : null;
      const paymentStatus = paymentRequired ? 'AWAITING_PAYMENT' : 'NOT_REQUIRED';
      // Paid tournaments wait for admin payment verification; free ones are confirmed on submit.
      const status = paymentRequired ? 'PENDING_APPROVAL' : 'CONFIRMED';

      const { rows } = await client.query(
        `INSERT INTO tournament_registrations (
           event_id, user_id, status, payment_required, payment_amount, payment_status
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (event_id, user_id) DO UPDATE SET
           payment_required = EXCLUDED.payment_required,
           payment_amount = EXCLUDED.payment_amount,
           payment_status = CASE
             WHEN tournament_registrations.payment_status IN ('PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED')
               THEN tournament_registrations.payment_status
             ELSE EXCLUDED.payment_status
           END,
           status = CASE
             WHEN tournament_registrations.status IN ('CONFIRMED', 'REJECTED')
               THEN tournament_registrations.status
             WHEN EXCLUDED.payment_required THEN 'PENDING_APPROVAL'
             ELSE 'CONFIRMED'
           END
         RETURNING ${REGISTRATION_SELECT}, (xmax = 0) AS created`,
        [eventId, userId, status, paymentRequired, paymentAmount, paymentStatus]
      );
      await client.query('COMMIT');
      return rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  markPaymentSubmitted: async (
    registrationId,
    { method, reference, orderId = null, paymentId = null }
  ) => {
    const { rows } = await pool.query(
      `UPDATE tournament_registrations SET
         payment_status = 'PAYMENT_SUBMITTED',
         payment_method = $2,
         payment_reference = $3,
         payment_provider_order_id = COALESCE($4, payment_provider_order_id),
         payment_provider_payment_id = COALESCE($5, payment_provider_payment_id),
         payment_submitted_at = CURRENT_TIMESTAMP
       WHERE registration_id = $1
       RETURNING ${REGISTRATION_SELECT}`,
      [registrationId, method, reference || null, orderId, paymentId]
    );
    return rows[0] || null;
  },

  setProviderOrderId: async (registrationId, orderId) => {
    const { rows } = await pool.query(
      `UPDATE tournament_registrations
       SET payment_provider_order_id = $2
       WHERE registration_id = $1
       RETURNING ${REGISTRATION_SELECT}`,
      [registrationId, orderId]
    );
    return rows[0] || null;
  },

  confirmPaymentAndApprove: async (registrationId, adminUserId, note = null) => {
    const { rows } = await pool.query(
      `WITH prev AS (
         SELECT registration_id, workflow_status FROM tournament_registrations WHERE registration_id = $1
       ),
       updated AS (
         UPDATE tournament_registrations SET
           payment_status = CASE
             WHEN payment_required THEN 'PAYMENT_CONFIRMED'
             ELSE payment_status
           END,
           payment_confirmed_at = CASE
             WHEN payment_required THEN CURRENT_TIMESTAMP
             ELSE payment_confirmed_at
           END,
           payment_confirmed_by = CASE
             WHEN payment_required THEN $2
             ELSE payment_confirmed_by
           END,
           status = 'CONFIRMED',
           workflow_status = 'APPROVED',
           admin_note = COALESCE($3, admin_note)
         WHERE registration_id = $1
         RETURNING ${REGISTRATION_SELECT}
       ),
       hist AS (
         INSERT INTO registration_decisions (
           registration_id, actor_user_id, previous_status, new_status, reason, internal_notes
         )
         SELECT registration_id, $2, workflow_status, 'APPROVED', NULLIF($3, ''), NULLIF($3, '')
         FROM prev
         RETURNING decision_id
       )
       SELECT * FROM updated`,
      [registrationId, adminUserId, note]
    );
    return rows[0] || null;
  },

  rejectRegistration: async (registrationId, adminUserId, note = null) => {
    const { rows } = await pool.query(
      `WITH prev AS (
         SELECT registration_id, workflow_status FROM tournament_registrations WHERE registration_id = $1
       ),
       updated AS (
         UPDATE tournament_registrations SET
           status = 'REJECTED',
           workflow_status = 'REJECTED',
           rejection_reason = COALESCE(NULLIF($3, ''), rejection_reason),
           payment_status = CASE
             WHEN payment_required AND payment_status = 'PAYMENT_SUBMITTED' THEN 'PAYMENT_REJECTED'
             ELSE payment_status
           END,
           payment_confirmed_by = $2,
           admin_note = COALESCE($3, admin_note)
         WHERE registration_id = $1
         RETURNING ${REGISTRATION_SELECT}
       ),
       hist AS (
         INSERT INTO registration_decisions (
           registration_id, actor_user_id, previous_status, new_status, reason, internal_notes
         )
         SELECT registration_id, $2, workflow_status, 'REJECTED', NULLIF($3, ''), NULLIF($3, '')
         FROM prev
         RETURNING decision_id
       )
       SELECT * FROM updated`,
      [registrationId, adminUserId, note]
    );
    return rows[0] || null;
  },
};

module.exports = tournamentRegistrationRepository;
