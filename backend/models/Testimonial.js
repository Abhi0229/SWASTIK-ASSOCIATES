const mongoose = require('mongoose');

const TestimonialSchema = new mongoose.Schema({
  clientName: { type: String, required: true, trim: true },
  location:   { type: String, required: true, trim: true },
  message:    { type: String, required: true, trim: true },
  rating:     { type: Number, default: 5, min: 1, max: 5 },
  initials:   { type: String, required: true, maxlength: 3, trim: true },
  order:      { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Testimonial', TestimonialSchema);
