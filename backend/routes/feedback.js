const express  = require('express');
const router   = express.Router();
const jwt      = require('jsonwebtoken');
const Feedback = require('../models/Feedback');

// Auth middleware
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'No token provided' });
  try {
    req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

// GET /api/feedback?status=approved  — public (homepage)
// GET /api/feedback                   — admin (all, any status)
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const feedback = await Feedback.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: feedback });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/feedback — public (client submits a review)
router.post('/', async (req, res) => {
  try {
    const { clientName, location, message, rating } = req.body;
    if (!clientName || !location || !message || !rating)
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    const feedback = await Feedback.create({ clientName, location, message, rating });
    res.status(201).json({ success: true, data: feedback });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PATCH /api/feedback/:id/approve — admin only
router.patch('/:id/approve', authMiddleware, async (req, res) => {
  try {
    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { status: 'approved' },
      { new: true }
    );
    if (!feedback) return res.status(404).json({ success: false, message: 'Review not found' });
    res.json({ success: true, data: feedback });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/feedback/:id — admin only
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const feedback = await Feedback.findByIdAndDelete(req.params.id);
    if (!feedback) return res.status(404).json({ success: false, message: 'Review not found' });
    res.json({ success: true, message: 'Review deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
