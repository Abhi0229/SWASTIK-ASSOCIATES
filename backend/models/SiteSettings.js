const mongoose = require('mongoose');

const SiteSettingsSchema = new mongoose.Schema({
  propertiesListed: { type: Number, default: 500 },
  yearsExperience:  { type: Number, default: 15 },
  happyClients:     { type: Number, default: 1000 },
  primeLocalities:  { type: Number, default: 5 },
  reraAgentNumber:  { type: String, trim: true, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('SiteSettings', SiteSettingsSchema);
