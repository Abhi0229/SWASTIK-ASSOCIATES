const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Feedback = require('../models/Feedback');
const { authMiddleware } = require('../middleware/auth');
const { publicFormLimiter } = require('../middleware/rateLimit');
const { isSpamSubmission, validateFeedback } = require('../middleware/validate');
const { sendReviewNotification } = require('../config/mailer');

// GET /api/feedback?status=approved  — public
// GET /api/feedback                   — admin only (returns all statuses)
router.get('/', (req, res, next) => {
  if (req.query.status === 'approved') return next();
  return authMiddleware(req, res, next);
}, async (req, res) => {
  try {
    const filter = req.query.status === 'approved' ? { status: 'approved' } : {};
    if (req.query.status && req.query.status !== 'approved') {
      filter.status = String(req.query.status);
    }
    const feedback = await Feedback.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: feedback });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/feedback — public (client submits a review)
router.post('/', publicFormLimiter, (req, res, next) => {
  if (isSpamSubmission(req.body)) {
    return res.status(200).json({
      success: true,
      message: 'Thank you for your review! It has been submitted for moderation.'
    });
  }
  return next();
}, validateFeedback, async (req, res) => {
  try {
    const feedback = await Feedback.create({
      clientName: String(req.body.clientName).trim(),
      location: String(req.body.location).trim(),
      message: String(req.body.message).trim(),
      rating: Number(req.body.rating),
      consent: {
        given: true,
        at: new Date(),
        noticeVersion: 'v1'
      }
    });
    await sendReviewNotification(feedback);
    res.status(201).json({ success: true, data: feedback });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PATCH /api/feedback/:id/approve — admin only
router.patch('/:id/approve', authMiddleware, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }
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

// DELETE /api/feedback/:id — admin only (permanent erasure)
router.delete('/:id', authMiddleware, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }
  try {
    const feedback = await Feedback.findByIdAndDelete(req.params.id);
    if (!feedback) return res.status(404).json({ success: false, message: 'Review not found' });
    res.json({ success: true, message: 'Review deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
