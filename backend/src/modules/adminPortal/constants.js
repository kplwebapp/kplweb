const WORKFLOW_STATUSES = Object.freeze([
  'DRAFT',
  'SUBMITTED',
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'INFO_REQUIRED',
  'APPROVED',
  'REJECTED',
  'WAITLISTED',
  'WITHDRAWN',
  'CANCELLED',
]);

const WORKFLOW_LABELS = Object.freeze({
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
});

const PENDING_QUEUE = Object.freeze(['SUBMITTED', 'PENDING_REVIEW', 'UNDER_REVIEW', 'INFO_REQUIRED']);

const OFFICIAL_CATEGORIES = Object.freeze([
  { name: 'Main League' },
  { name: 'Gen Z League' },
  { name: 'Veterans League' },
  { name: "Women's League" },
]);

const DECISION_ACTIONS = Object.freeze([
  'approve',
  'reject',
  'request_info',
  'waitlist',
  'withdraw',
  'cancel',
  'verify_identity',
  'set_eligibility',
  'set_auction_eligibility',
  'assign_category',
  'assign_reviewer',
  'add_note',
]);

const PLATFORM_ROLES = Object.freeze(['SUPER_ADMIN', 'ADMIN']);

module.exports = {
  WORKFLOW_STATUSES,
  WORKFLOW_LABELS,
  PENDING_QUEUE,
  OFFICIAL_CATEGORIES,
  DECISION_ACTIONS,
  PLATFORM_ROLES,
};
