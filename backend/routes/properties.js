const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Property = require('../models/Property');
const { authMiddleware } = require('../middleware/auth');
const { deleteCloudinaryAsset } = require('../config/cloudinary');
const { validatePropertyCreate, validatePropertyUpdate, isSafeImageUrl } = require('../middleware/validate');

const ALLOWED_FIELDS = [
  'title', 'description', 'price', 'priceLabel', 'locality',
  'type', 'category', 'bhk', 'area', 'furnishing',
  'parking', 'amenities', 'status', 'featured', 'reraProjectNumber'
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
  if (Array.isArray(body.images)) {
    out.images = body.images.filter(isSafeImageUrl).slice(0, 10);
  }
  if (Array.isArray(body.imagePublicIds)) {
    out.imagePublicIds = body.imagePublicIds.map(id => String(id).trim()).slice(0, 10);
  }
  return out;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/properties — supports filters, text search, maxPrice, sort, and optional pagination
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.type) filter.type = String(req.query.type);
    if (req.query.category) filter.category = String(req.query.category);
    if (req.query.locality) filter.locality = String(req.query.locality);
    if (req.query.featured !== undefined) filter.featured = req.query.featured === 'true';
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.excludeId && mongoose.Types.ObjectId.isValid(req.query.excludeId)) {
      filter._id = { $ne: req.query.excludeId };
    }

    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(maxPrice) && maxPrice > 0 && maxPrice < 50000000) {
      filter.price = { $lte: maxPrice };
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ title: rx }, { locality: rx }, { description: rx }];
    }

    let sortObj = { createdAt: -1 };
    if (req.query.sort === 'price-asc') sortObj = { price: 1, createdAt: -1 };
    if (req.query.sort === 'price-desc') sortObj = { price: -1, createdAt: -1 };

    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = hasPagination
      ? Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12))
      : 0;
    const skip = limit ? (page - 1) * limit : 0;

    let query = Property.find(filter).sort(sortObj);
    if (limit) query = query.skip(skip).limit(limit);

    const [properties, total] = await Promise.all([
      query.lean(),
      Property.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: properties,
      total,
      page,
      totalPages: limit ? Math.max(1, Math.ceil(total / limit)) : 1
    });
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

// POST /api/properties — add (admin only; accepts Cloudinary URLs & public_ids)
router.post('/', authMiddleware, validatePropertyCreate, async (req, res) => {
  try {
    const propertyData = buildPropertyPayload(req.body);
    if (!propertyData.images) propertyData.images = [];
    if (!propertyData.imagePublicIds) propertyData.imagePublicIds = [];
    const saved = await new Property(propertyData).save();
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/properties/:id — update (admin only)
router.put('/:id', authMiddleware, validatePropertyUpdate, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Property not found' });
  }
  try {
    const existing = await Property.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Property not found' });

    const updateData = buildPropertyPayload(req.body);

    // Best-effort Cloudinary cleanup for any removed public IDs
    if (Array.isArray(updateData.imagePublicIds)) {
      const keptSet = new Set(updateData.imagePublicIds.filter(Boolean));
      const removedIds = (existing.imagePublicIds || []).filter(id => id && !keptSet.has(id));
      await Promise.all(removedIds.map(deleteCloudinaryAsset));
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

    const publicIds = (deleted.imagePublicIds || []).filter(Boolean);
    await Promise.all(publicIds.map(deleteCloudinaryAsset));

    res.json({ success: true, message: 'Property deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
