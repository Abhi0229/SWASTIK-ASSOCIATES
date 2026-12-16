const mongoose = require('mongoose');

const AboutProfileSchema = new mongoose.Schema({
  name:          { type: String, default: 'Mahendra Yadav' },
  tag:           { type: String, default: 'Property Consultant' },
  role:          { type: String, default: 'Property Agent & Consultant, Mumbai' },
  bio:           { type: String, default: 'Mahendra Yadav assists families and businesses with buying, selling, and renting residential and commercial properties in Mumbai.\n\nAt Swastik Associates, we focus on clear communication, local market knowledge across Western Suburbs, and dedicated support throughout your property search.' },
  photoUrl:      { type: String, default: '' },
  photoPublicId: { type: String, default: '' },
  updatedAt:     { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('AboutProfile', AboutProfileSchema);
