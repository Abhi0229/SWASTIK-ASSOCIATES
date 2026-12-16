const express = require('express');
const router = express.Router();
const SiteSettings = require('../models/SiteSettings');
const { authMiddleware } = require('../middleware/auth');
const { validateSettingsUpdate } = require('../middleware/validate');

// GET /api/settings — public (homepage fetches this)
router.get('/', async (req, res) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) settings = await SiteSettings.create({});
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/settings — admin only
router.put('/', authMiddleware, validateSettingsUpdate, async (req, res) => {
  try {
    const { propertiesListed, yearsExperience, happyClients, primeLocalities, reraAgentNumber } = req.body || {};
    let settings = await SiteSettings.findOne();
    if (!settings) settings = new SiteSettings();
    if (propertiesListed !== undefined) settings.propertiesListed = Math.max(0, Number(propertiesListed) || 0);
    if (yearsExperience !== undefined) settings.yearsExperience = Math.max(0, Number(yearsExperience) || 0);
    if (happyClients !== undefined) settings.happyClients = Math.max(0, Number(happyClients) || 0);
    if (primeLocalities !== undefined) settings.primeLocalities = Math.max(0, Number(primeLocalities) || 0);
    if (reraAgentNumber !== undefined) settings.reraAgentNumber = String(reraAgentNumber).trim();
    await settings.save();
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
