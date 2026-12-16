const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');
const { validateLogin } = require('../middleware/validate');

// Constant-time fallback hash when username does not match
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKxGhu5f5u2U8x7uT8j8V5r5nJ2n8K6u7W8iS';

router.post('/login', loginLimiter, validateLogin, async (req, res) => {
  const adminUsername = process.env.ADMIN_USERNAME || '';
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH || '';

  if (!adminUsername || !adminPasswordHash) {
    return res.status(503).json({
      success: false,
      message: 'Admin authentication is not configured.'
    });
  }

  const { username, password } = req.body;
  const userMatch = username === adminUsername;
  const hashToCheck = userMatch ? adminPasswordHash : DUMMY_HASH;
  const passMatch = await bcrypt.compare(password, hashToCheck).catch(() => false);

  if (userMatch && passMatch) {
    const token = jwt.sign(
      { username, role: 'admin' },
      getJwtSecret(),
      { expiresIn: '8h' }
    );
    return res.json({ success: true, token });
  }

  return res.status(401).json({ success: false, message: 'Invalid credentials' });
});

module.exports = router;
