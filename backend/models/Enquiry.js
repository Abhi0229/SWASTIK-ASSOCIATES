const mongoose = require('mongoose');

const EnquirySchema = new mongoose.Schema({
  name:         { type: String, required: true },
  phone:        { type: String, required: true },
  email:        { type: String },
  message:      { type: String },
  interestedIn: { type: String },
  propertyId:   { type: String },
  createdAt:    { type: Date, default: Date.now }
});

module.exports = mongoose.model('Enquiry', EnquirySchema);
