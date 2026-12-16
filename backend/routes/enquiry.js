const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Enquiry = require('../models/Enquiry');
const Property = require('../models/Property');
const { authMiddleware } = require('../middleware/auth');
const { publicFormLimiter } = require('../middleware/rateLimit');
const {
  isSpamSubmission,
  normalizePhone,
  validateEnquiry,
  validateEnquiryStatus
} = require('../middleware/validate');
const { sendEnquiryNotification } = require('../config/mailer');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// POST /api/enquiry — public enquiry submission
router.post('/', publicFormLimiter, (req, res, next) => {
  if (isSpamSubmission(req.body)) {
    return res.status(200).json({ success: true, message: 'Enquiry submitted successfully!' });
  }
  return next();
}, validateEnquiry, async (req, res) => {
  try {
    const cleanPhone = normalizePhone(req.body.phone);
    let propId = null;
    let propTitle = req.body.propertyTitle ? String(req.body.propertyTitle).trim() : '';

    if (req.body.propertyId && mongoose.Types.ObjectId.isValid(req.body.propertyId)) {
      propId = req.body.propertyId;
      const prop = await Property.findById(propId).select('title').lean();
      if (prop && prop.title) propTitle = prop.title;
    }

    const enquiry = new Enquiry({
      name: String(req.body.name).trim(),
      phone: cleanPhone,
      email: req.body.email ? String(req.body.email).trim() : '',
      message: req.body.message ? String(req.body.message).trim() : '',
      interestedIn: req.body.interestedIn ? String(req.body.interestedIn).trim() : '',
      propertyId: propId,
      propertyTitle: propTitle,
      status: 'New',
      consent: {
        given: true,
        at: new Date(),
        noticeVersion: 'v1'
      }
    });
    await enquiry.save();

    // Await email notification in serverless mode; never fail the request if SMTP fails
    await sendEnquiryNotification(enquiry);

    const msg = encodeURIComponent(
      `Hello Mahendra ji! I am interested in: ${enquiry.propertyTitle || enquiry.interestedIn || 'a property'}.\nName: ${enquiry.name}\nPhone: ${enquiry.phone}\nMessage: ${enquiry.message}`
    );
    const whatsappLink = `https://wa.me/917977629263?text=${msg}`;
    return res.json({ success: true, message: 'Enquiry submitted successfully!', whatsappLink });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// GET /api/enquiry — admin only (paginated list, filter by status, search name/phone)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && ['New', 'Contacted', 'Closed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ name: rx }, { phone: rx }];
    }

    const exportAll = req.query.export === 'true';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = exportAll ? 5000 : Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = exportAll ? 0 : (page - 1) * limit;

    const [items, total, newCount] = await Promise.all([
      Enquiry.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Enquiry.countDocuments(filter),
      Enquiry.countDocuments({ status: 'New' })
    ]);

    res.json({
      success: true,
      data: items,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      newCount
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/enquiry/:id — admin only (update status)
router.patch('/:id', authMiddleware, validateEnquiryStatus, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Enquiry not found' });
  }
  try {
    const updated = await Enquiry.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/enquiry/:id — admin only (permanent hard delete)
router.delete('/:id', authMiddleware, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Enquiry not found' });
  }
  try {
    const deleted = await Enquiry.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    res.json({ success: true, message: 'Enquiry deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
