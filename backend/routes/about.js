const express = require('express');
const router = express.Router();
const AboutProfile = require('../models/AboutProfile');
const { authMiddleware } = require('../middleware/auth');
const { deleteCloudinaryAsset } = require('../config/cloudinary');
const { validateAboutUpdate } = require('../middleware/validate');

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

// PUT /api/about — update profile fields and/or Cloudinary photo (admin)
router.put('/', authMiddleware, validateAboutUpdate, async (req, res) => {
  try {
    const fields = ['name', 'tag', 'role', 'bio', 'photoUrl', 'photoPublicId'];
    const update = {};
    fields.forEach(f => {
      if (req.body[f] !== undefined) update[f] = String(req.body[f]).trim();
    });
    update.updatedAt = new Date();

    let profile = await AboutProfile.findOne();
    if (!profile) {
      profile = await AboutProfile.create(update);
    } else {
      if (update.photoPublicId && profile.photoPublicId && update.photoPublicId !== profile.photoPublicId) {
        await deleteCloudinaryAsset(profile.photoPublicId);
      }
      Object.assign(profile, update);
      await profile.save();
    }

    res.json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
