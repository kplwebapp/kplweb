require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3001,
  apiPrefix: process.env.API_PREFIX || '/api',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || 'kpl_db',
    user: process.env.DB_USER || 'kpl_user',
    password: process.env.DB_PASSWORD || '',
    max: Number(process.env.DB_POOL_MAX) || 20,
    ssl: process.env.DB_SSL === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },
  /** Sign-out after this many minutes with no activity (API or client idle). */
  sessionIdleTimeoutMinutes: Math.max(1, Number(process.env.SESSION_IDLE_TIMEOUT_MINUTES) || 15),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads',
    maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB) || 10,
  },
  logLevel: process.env.LOG_LEVEL || 'info',
};

if (env.nodeEnv === 'production') {
  const accessSecret = process.env.JWT_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (!accessSecret || accessSecret.length < 32 || accessSecret === 'dev-secret-change-me') {
    throw new Error('Production requires a strong JWT_SECRET of at least 32 characters');
  }

  if (!refreshSecret || refreshSecret.length < 32 || refreshSecret === 'dev-refresh-secret') {
    throw new Error('Production requires a strong JWT_REFRESH_SECRET of at least 32 characters');
  }

  if (accessSecret === refreshSecret) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }
}

module.exports = env;
