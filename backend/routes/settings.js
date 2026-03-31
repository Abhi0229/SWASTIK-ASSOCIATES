const express      = require('express');
const router       = express.Router();
const jwt          = require('jsonwebtoken');
const SiteSettings = require('../models/SiteSettings');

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

// GET /api/settings — public (homepage fetches this)
router.get('/', async (req, res) => {
  try {
    // Find the single settings doc, or create with defaults if it doesn't exist yet
    let settings = await SiteSettings.findOne();
    if (!settings) settings = await SiteSettings.create({});
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/settings — admin only
router.put('/', authMiddleware, async (req, res) => {
  try {
    const { propertiesListed, yearsExperience, happyClients, primeLocalities } = req.body;
    let settings = await SiteSettings.findOne();
    if (!settings) settings = new SiteSettings();
    if (propertiesListed !== undefined) settings.propertiesListed = Number(propertiesListed);
    if (yearsExperience  !== undefined) settings.yearsExperience  = Number(yearsExperience);
    if (happyClients     !== undefined) settings.happyClients     = Number(happyClients);
    if (primeLocalities  !== undefined) settings.primeLocalities  = Number(primeLocalities);
    await settings.save();
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
