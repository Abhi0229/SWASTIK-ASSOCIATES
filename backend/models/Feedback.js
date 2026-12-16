const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema({
  clientName: { type: String, required: true, trim: true },
  location:   { type: String, required: true, trim: true },
  message:    { type: String, required: true, trim: true },
  rating:     { type: Number, required: true, min: 1, max: 5 },
  status:     { type: String, enum: ['pending', 'approved'], default: 'pending' },
  consent: {
    given:         { type: Boolean, default: false },
    at:            { type: Date },
    noticeVersion: { type: String, default: 'v1' }
  }
}, { timestamps: true });

module.exports = mongoose.model('Feedback', FeedbackSchema);
