const express      = require('express');
const router       = express.Router();
const jwt          = require('jsonwebtoken');
const multer       = require('multer');
const path         = require('path');
const fs           = require('fs');
const AboutProfile = require('../models/AboutProfile');

// ── Multer for profile photo ──
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename:    (req, file, cb) => {
    cb(null, 'profile-' + Date.now() + path.extname(file.originalname).toLowerCase());
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/jpeg|jpg|png|webp/.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only JPG, PNG, WebP allowed'));
  }
});

// ── JWT middleware ──
function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
}

// ── GET /api/about — public ──
router.get('/', async (req, res) => {
  try {
    let profile = await AboutProfile.findOne();
    if (!profile) profile = await AboutProfile.create({});
    res.json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PUT /api/about — update text fields (admin) ──
router.put('/', authRequired, async (req, res) => {
  try {
    const fields = ['name', 'tag', 'role', 'bio'];
    const update = {};
    fields.forEach(f => { if (req.body[f] !== undefined) update[f] = req.body[f]; });
    update.updatedAt = new Date();

    let profile = await AboutProfile.findOne();
    if (!profile) profile = await AboutProfile.create(update);
    else Object.assign(profile, update) && await profile.save();

    res.json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/about/photo — upload profile photo (admin) ──
router.post('/photo', authRequired, upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const photoUrl = '/uploads/' + req.file.filename;

    // Delete old photo if exists
    let profile = await AboutProfile.findOne();
    if (profile && profile.photoUrl) {
      const oldPath = path.join(__dirname, '../../', profile.photoUrl);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    if (!profile) profile = await AboutProfile.create({ photoUrl });
    else { profile.photoUrl = photoUrl; await profile.save(); }

    res.json({ success: true, photoUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
