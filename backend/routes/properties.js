const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Property = require('../models/Property');
const { authMiddleware } = require('../middleware/auth');
const { createImageUpload, deleteUploadedFile } = require('../middleware/upload');
const { validatePropertyCreate, validatePropertyUpdate, isSafeImageUrl } = require('../middleware/validate');

const upload = createImageUpload('property', 10 * 1024 * 1024);

const ALLOWED_FIELDS = [
  'title', 'description', 'price', 'priceLabel', 'locality',
  'type', 'category', 'bhk', 'area', 'furnishing',
  'parking', 'amenities', 'status', 'featured'
];

function buildPropertyPayload(body) {
  const out = {};
  for (const key of ALLOWED_FIELDS) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  if (out.price !== undefined) out.price = Number(out.price) || 0;
  if (out.area !== undefined) out.area = Number(out.area) || 0;
  if (out.parking !== undefined) out.parking = out.parking === true || out.parking === 'true';
  if (out.featured !== undefined) out.featured = out.featured === true || out.featured === 'true';
  if (out.amenities !== undefined) {
    if (typeof out.amenities === 'string') {
      out.amenities = out.amenities.split(',').map(s => s.trim()).filter(Boolean).slice(0, 50);
    } else if (Array.isArray(out.amenities)) {
      out.amenities = out.amenities.map(s => String(s).trim()).filter(Boolean).slice(0, 50);
    }
  }
  return out;
}

// GET /api/properties
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.type) filter.type = String(req.query.type);
    if (req.query.category) filter.category = String(req.query.category);
    if (req.query.locality) filter.locality = String(req.query.locality);
    if (req.query.featured !== undefined) filter.featured = req.query.featured === 'true';
    if (req.query.status) filter.status = String(req.query.status);

    const properties = await Property.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: properties });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/properties/:id
router.get('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Property not found' });
  }
  try {
    const property = await Property.findById(req.params.id);
    if (!property) return res.status(404).json({ success: false, message: 'Property not found' });
    res.json({ success: true, data: property });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/properties — add (admin only)
router.post('/', authMiddleware, upload.array('images', 10), validatePropertyCreate, async (req, res) => {
  try {
    const newImagePaths = (req.files || []).map(f => `/uploads/${f.filename}`);
    const propertyData = { ...buildPropertyPayload(req.body), images: newImagePaths };
    const saved = await new Property(propertyData).save();
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/properties/:id — update (admin only)
router.put('/:id', authMiddleware, upload.array('images', 10), validatePropertyUpdate, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Property not found' });
  }
  try {
    const existing = await Property.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Property not found' });

    const updateData = buildPropertyPayload(req.body);

    const hasExistingImages = req.body.existingImages !== undefined;
    const hasNewFiles = Array.isArray(req.files) && req.files.length > 0;

    if (hasExistingImages || hasNewFiles) {
      let keptImages = existing.images || [];
      if (hasExistingImages) {
        try {
          const parsed = JSON.parse(req.body.existingImages);
          if (Array.isArray(parsed)) {
            keptImages = parsed.filter(u => isSafeImageUrl(u));
          }
        } catch (_) {}
      }

      const newPaths = (req.files || []).map(f => `/uploads/${f.filename}`);
      updateData.images = [...keptImages, ...newPaths];

      const removed = (existing.images || []).filter(img => !keptImages.includes(img));
      removed.forEach(deleteUploadedFile);
    }

    const updated = await Property.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/properties/:id — delete (admin only)
router.delete('/:id', authMiddleware, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Property not found' });
  }
  try {
    const deleted = await Property.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Property not found' });

    (deleted.images || []).forEach(deleteUploadedFile);
    res.json({ success: true, message: 'Property deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
