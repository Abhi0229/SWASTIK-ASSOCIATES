const express = require('express');
const router = express.Router();
const AboutProfile = require('../models/AboutProfile');
const { authMiddleware } = require('../middleware/auth');
const { createImageUpload, deleteUploadedFile } = require('../middleware/upload');
const { validateAboutUpdate } = require('../middleware/validate');

const upload = createImageUpload('profile', 5 * 1024 * 1024);

// GET /api/about — public
router.get('/', async (req, res) => {
  try {
    let profile = await AboutProfile.findOne();
    if (!profile) profile = await AboutProfile.create({});
    res.json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/about — update text fields (admin)
router.put('/', authMiddleware, validateAboutUpdate, async (req, res) => {
  try {
    const fields = ['name', 'tag', 'role', 'bio'];
    const update = {};
    fields.forEach(f => {
      if (req.body[f] !== undefined) update[f] = String(req.body[f]).trim();
    });
    update.updatedAt = new Date();

    let profile = await AboutProfile.findOne();
    if (!profile) {
      profile = await AboutProfile.create(update);
    } else {
      Object.assign(profile, update);
      await profile.save();
    }

    res.json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/about/photo — upload profile photo (admin)
router.post('/photo', authMiddleware, upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const photoUrl = '/uploads/' + req.file.filename;
    let profile = await AboutProfile.findOne();

    if (profile && profile.photoUrl) {
      deleteUploadedFile(profile.photoUrl);
    }

    if (!profile) {
      profile = await AboutProfile.create({ photoUrl });
    } else {
      profile.photoUrl = photoUrl;
      await profile.save();
    }

    res.json({ success: true, photoUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
