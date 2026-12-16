const mongoose = require('mongoose');

const PropertySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  priceLabel: { type: String, required: true }, // e.g. "₹45 Lakh" or "₹12,000/month"
  locality: {
    type: String,
    required: true,
    enum: ['Andheri', 'Juhu', 'Vile Parle', 'Santacruz', 'Bandra']
  },
  type: { type: String, required: true, enum: ['Residential', 'Commercial'] },
  category: { type: String, required: true, enum: ['Buy', 'Rent'] },
  bhk: { type: String, required: true }, // e.g. "2 BHK" or "Office Space"
  area: { type: Number, required: true }, // in sq ft
  furnishing: {
    type: String,
    enum: ['Furnished', 'Semi-Furnished', 'Unfurnished'],
    default: 'Unfurnished'
  },
  parking: { type: Boolean, default: false },
  amenities: [{ type: String }], // ["Lift", "Security", "Power Backup", etc.]
  images: [{ type: String }],    // Array of Cloudinary/HTTPS image URLs
  imagePublicIds: [{ type: String }], // Parallel array of Cloudinary public_ids
  status: {
    type: String,
    enum: ['Available', 'Sold', 'Rented'],
    default: 'Available'
  },
  featured: { type: Boolean, default: false },
  reraProjectNumber: { type: String, trim: true, default: '' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Property', PropertySchema);
