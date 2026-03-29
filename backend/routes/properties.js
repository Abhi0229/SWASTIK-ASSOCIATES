const express  = require('express');
const router   = express.Router();
const jwt      = require('jsonwebtoken');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const Property = require('../models/Property');

// ── Uploads Directory ──
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// ── Multer Storage ──
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'property-' + unique + path.extname(file.originalname).toLowerCase());
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB per file
  fileFilter: (req, file, cb) => {
    const ok = /jpeg|jpg|png|webp/.test(path.extname(file.originalname).toLowerCase());
    if (ok) cb(null, true);
    else cb(new Error('Only JPG, PNG, WebP images are allowed'));
  }
});

// ── JWT Auth Middleware ──
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'No token provided' });

  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

// ── Helper: coerce FormData strings to correct types ──
function coerceBody(body) {
  const out = { ...body };
  if (out.price     !== undefined) out.price    = Number(out.price)   || 0;
  if (out.area      !== undefined) out.area     = Number(out.area)    || 0;
  if (out.parking   !== undefined) out.parking  = out.parking  === 'true';
  if (out.featured  !== undefined) out.featured = out.featured === 'true';
  if (out.amenities !== undefined && typeof out.amenities === 'string') {
    out.amenities = out.amenities.split(',').map(s => s.trim()).filter(Boolean);
  }
  delete out.existingImages; // handled separately
  return out;
}

// ── GET /api/properties ──
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.type)     filter.type     = req.query.type;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.locality) filter.locality = req.query.locality;
    if (req.query.featured) filter.featured = req.query.featured === 'true';
    if (req.query.status)   filter.status   = req.query.status;

    const properties = await Property.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: properties });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/properties/:id ──
router.get('/:id', async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) return res.status(404).json({ success: false, message: 'Property not found' });
    res.json({ success: true, data: property });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/properties — add (admin only) ──
router.post('/', authMiddleware, upload.array('images', 10), async (req, res) => {
  try {
    const newImagePaths = (req.files || []).map(f => `/uploads/${f.filename}`);
    const propertyData  = { ...coerceBody(req.body), images: newImagePaths };
    const saved = await new Property(propertyData).save();
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── PUT /api/properties/:id — update (admin only) ──
router.put('/:id', authMiddleware, upload.array('images', 10), async (req, res) => {
  try {
    // Images the admin chose to keep from the existing set
    let keptImages = [];
    if (req.body.existingImages) {
      try { keptImages = JSON.parse(req.body.existingImages); } catch (_) {}
    }

    // Newly uploaded files
    const newPaths   = (req.files || []).map(f => `/uploads/${f.filename}`);
    const allImages  = [...keptImages, ...newPaths];
    const updateData = { ...coerceBody(req.body), images: allImages };

    const updated = await Property.findByIdAndUpdate(
      req.params.id, updateData, { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ success: false, message: 'Property not found' });
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── DELETE /api/properties/:id — delete (admin only) ──
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const deleted = await Property.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Property not found' });
    res.json({ success: true, message: 'Property deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
