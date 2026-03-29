const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// In production, store hashed passwords. For this app, hardcoded admin.
const ADMIN_USER = { username: 'swastik_admin', password: 'Mahendra@2024' };

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USER.username && password === ADMIN_USER.password) {
    const token = jwt.sign(
      { username, role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    return res.json({ success: true, token });
  }
  return res.status(401).json({ success: false, message: 'Invalid credentials' });
});

module.exports = router;
