const jwt = require('jsonwebtoken');

function validateSecurityConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const jwtSecret = process.env.JWT_SECRET || '';
  const adminUser = process.env.ADMIN_USERNAME || '';
  const adminHash = process.env.ADMIN_PASSWORD_HASH || '';

  if (isProd) {
    if (!jwtSecret || jwtSecret.length < 32) {
      throw new Error('FATAL: JWT_SECRET must be set and at least 32 characters in production.');
    }
    if (!adminUser) {
      throw new Error('FATAL: ADMIN_USERNAME must be set in production.');
    }
    if (!adminHash) {
      throw new Error('FATAL: ADMIN_PASSWORD_HASH must be set in production.');
    }
  }
}

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is not configured');
  }
  return 'dev_only_insecure_fallback_secret_change_me_32chars';
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  try {
    req.user = jwt.verify(token, getJwtSecret());
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

module.exports = { authMiddleware, getJwtSecret, validateSecurityConfig };
