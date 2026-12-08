const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const LIVE_AUCTION_READ = /\/auctions\/(public|\d+\/(public|stream))$/;

const securityMiddleware = [
  helmet({
    // Allow /uploads images to be embedded by the frontend on another origin.
    crossOriginResourcePolicy: false,
  }),
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests' },
    // Live auction screens poll and hold streams for hours; those reads are cached and cheap.
    skip: (req) => req.method === 'GET' && LIVE_AUCTION_READ.test(req.path),
  }),
];

const DEMO_LOGIN_MOBILES = new Set(['9726101600']);

const isDemoLoginMobileBody = (req) => {
  const digits = String(req.body?.mobile || '').replace(/\D/g, '');
  if (!digits) return false;
  return [...DEMO_LOGIN_MOBILES].some((allowed) => digits === allowed || digits.endsWith(allowed));
};

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { success: false, message: 'Too many authentication attempts' },
  // Demo OTP login is exercised often during APK / QA; do not lock out the allowlisted mobile.
  skip: isDemoLoginMobileBody,
});

module.exports = { securityMiddleware, authRateLimit };
