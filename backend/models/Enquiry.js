const mongoose = require('mongoose');

const EnquirySchema = new mongoose.Schema({
  name:          { type: String, required: true, trim: true },
  phone:         { type: String, required: true, trim: true },
  email:         { type: String, trim: true, default: '' },
  message:       { type: String, trim: true, default: '' },
  interestedIn:  { type: String, trim: true, default: '' },
  propertyId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
  propertyTitle: { type: String, trim: true, default: '' },
  status: {
    type: String,
    enum: ['New', 'Contacted', 'Closed'],
    default: 'New'
  },
  consent: {
    given:         { type: Boolean, default: false },
    at:            { type: Date },
    noticeVersion: { type: String, default: 'v1' }
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Enquiry', EnquirySchema);
