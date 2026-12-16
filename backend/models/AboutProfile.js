const mongoose = require('mongoose');

const AboutProfileSchema = new mongoose.Schema({
  name:       { type: String, default: 'Mahendra Yadav' },
  tag:        { type: String, default: '🕉 Senior Property Expert' },
  role:       { type: String, default: 'Senior Property Agent & Consultant, Mumbai' },
  bio:        { type: String, default: 'With over 15 years of experience navigating Mumbai\'s dynamic real estate landscape, Mahendra Yadav has guided hundreds of families and businesses to find their ideal property.\n\nAt Swastik Associates, we operate with complete transparency, deep local expertise, and a heartfelt commitment to making your property journey smooth and stress-free.\n\nEvery client receives Mahendra\'s personal attention — direct, honest guidance backed by 15 years of on-ground Mumbai real estate experience.' },
  photoUrl:      { type: String, default: '' },
  photoPublicId: { type: String, default: '' },
  updatedAt:     { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('AboutProfile', AboutProfileSchema);
