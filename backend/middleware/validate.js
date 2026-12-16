const { body, validationResult } = require('express-validator');

const LOCALITIES = ['Andheri', 'Juhu', 'Vile Parle', 'Santacruz', 'Bandra'];
const PROPERTY_TYPES = ['Residential', 'Commercial'];
const PROPERTY_CATEGORIES = ['Buy', 'Rent'];
const PROPERTY_FURNISHING = ['Furnished', 'Semi-Furnished', 'Unfurnished'];
const PROPERTY_STATUS = ['Available', 'Sold', 'Rented'];

function isSafeImageUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('/');
}

function normalizePhone(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\s\-()]/g, '').trim();
}

function isValidIndianPhone(value) {
  const normalized = normalizePhone(value);
  return /^(\+91)?\d{10}$/.test(normalized);
}

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const first = errors.array()[0];
    return res.status(400).json({
      success: false,
      message: first.msg || 'Validation failed',
      errors: errors.array()
    });
  }
  return next();
}

function isSpamSubmission(bodyObj = {}) {
  // Honeypot check: real users leave hidden fields blank
  const honeypot = bodyObj.website || bodyObj.hp_field || '';
  if (typeof honeypot === 'string' && honeypot.trim().length > 0) {
    return true;
  }

  // Minimum 3-second time-to-submit check
  const loadedAt = Number(bodyObj._formLoadedAt);
  if (!Number.isFinite(loadedAt) || (Date.now() - loadedAt) < 3000) {
    return true;
  }

  return false;
}

const validateLogin = [
  body('username').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Username is required'),
  body('password').isString().isLength({ min: 1, max: 200 }).withMessage('Password is required'),
  handleValidationErrors
];

const validateEnquiry = [
  body('name')
    .isString().withMessage('Name is required')
    .trim().isLength({ min: 1, max: 100 }).withMessage('Name must be between 1 and 100 characters'),
  body('phone')
    .isString().withMessage('Phone number is required')
    .custom((val) => isValidIndianPhone(val))
    .withMessage('Please enter a valid 10-digit Indian phone number (optional +91)'),
  body('email')
    .optional({ values: 'falsy' })
    .isString().trim().isLength({ max: 150 })
    .isEmail().withMessage('Please enter a valid email address'),
  body('interestedIn')
    .optional({ values: 'falsy' })
    .isString().trim().isLength({ max: 100 }).withMessage('Interested In max 100 characters'),
  body('message')
    .optional({ values: 'falsy' })
    .isString().trim().isLength({ max: 2000 }).withMessage('Message cannot exceed 2000 characters'),
  body('propertyId')
    .optional({ values: 'falsy' })
    .isMongoId().withMessage('Invalid property reference'),
  body('propertyTitle')
    .optional({ values: 'falsy' })
    .isString().trim().isLength({ max: 200 }).withMessage('Property title max 200 characters'),
  body('consent.given')
    .custom((val) => val === true || val === 'true')
    .withMessage('Please agree to the Privacy Policy and give consent before submitting.'),
  handleValidationErrors
];

const validateEnquiryStatus = [
  body('status').isIn(['New', 'Contacted', 'Closed']).withMessage('Invalid enquiry status'),
  handleValidationErrors
];

const validateFeedback = [
  body('clientName')
    .isString().withMessage('Name is required')
    .trim().isLength({ min: 1, max: 100 }).withMessage('Name must be between 1 and 100 characters'),
  body('location')
    .isString().withMessage('Location is required')
    .trim().isLength({ min: 1, max: 100 }).withMessage('Location must be between 1 and 100 characters'),
  body('message')
    .isString().withMessage('Review message is required')
    .trim().isLength({ min: 1, max: 2000 }).withMessage('Review cannot exceed 2000 characters'),
  body('rating')
    .isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('consent.given')
    .custom((val) => val === true || val === 'true')
    .withMessage('Please agree to the Privacy Policy and give consent before submitting.'),
  handleValidationErrors
];

const propertyRules = (isUpdate) => [
  (isUpdate ? body('title').optional() : body('title'))
    .isString().trim().isLength({ min: 1, max: 200 }).withMessage('Title must be 1–200 characters'),
  (isUpdate ? body('description').optional() : body('description'))
    .isString().trim().isLength({ min: 1, max: 5000 }).withMessage('Description must be 1–5000 characters'),
  (isUpdate ? body('price').optional() : body('price'))
    .isFloat({ min: 0 }).withMessage('Price must be a valid non-negative number'),
  (isUpdate ? body('priceLabel').optional() : body('priceLabel'))
    .isString().trim().isLength({ min: 1, max: 100 }).withMessage('Price label must be 1–100 characters'),
  (isUpdate ? body('locality').optional() : body('locality'))
    .isIn(LOCALITIES).withMessage('Invalid locality'),
  (isUpdate ? body('type').optional() : body('type'))
    .isIn(PROPERTY_TYPES).withMessage('Invalid property type'),
  (isUpdate ? body('category').optional() : body('category'))
    .isIn(PROPERTY_CATEGORIES).withMessage('Invalid category'),
  (isUpdate ? body('bhk').optional() : body('bhk'))
    .isString().trim().isLength({ min: 1, max: 60 }).withMessage('BHK/unit type must be 1–60 characters'),
  (isUpdate ? body('area').optional() : body('area'))
    .isFloat({ min: 1 }).withMessage('Area must be greater than 0'),
  body('furnishing').optional().isIn(PROPERTY_FURNISHING).withMessage('Invalid furnishing value'),
  body('status').optional().isIn(PROPERTY_STATUS).withMessage('Invalid status value'),
  body('parking').optional().custom(v => ['true', 'false', true, false].includes(v)).withMessage('Invalid parking flag'),
  body('featured').optional().custom(v => ['true', 'false', true, false].includes(v)).withMessage('Invalid featured flag'),
  body('amenities').optional().custom(v => typeof v === 'string' || Array.isArray(v)).withMessage('Invalid amenities format'),
  body('images').optional().isArray({ max: 10 }).withMessage('Maximum 10 images allowed')
    .custom((arr) => arr.every(isSafeImageUrl)).withMessage('Image URLs must start with https:// or /'),
  body('imagePublicIds').optional().isArray({ max: 10 }).withMessage('Maximum 10 image public IDs allowed')
    .custom((arr) => arr.every(id => typeof id === 'string' && id.length <= 300)).withMessage('Invalid image public ID'),
  body('reraProjectNumber').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }).withMessage('RERA project number max 100 characters'),
  handleValidationErrors
];

const validateAboutUpdate = [
  body('name').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('Name must be 1–100 characters'),
  body('tag').optional().isString().trim().isLength({ max: 100 }).withMessage('Tag max 100 characters'),
  body('role').optional().isString().trim().isLength({ min: 1, max: 150 }).withMessage('Role must be 1–150 characters'),
  body('bio').optional().isString().trim().isLength({ min: 1, max: 5000 }).withMessage('Bio must be 1–5000 characters'),
  body('photoUrl').optional({ values: 'falsy' }).custom(isSafeImageUrl).withMessage('Invalid photo URL'),
  body('photoPublicId').optional({ values: 'falsy' }).isString().trim().isLength({ max: 300 }).withMessage('Invalid photo public ID'),
  handleValidationErrors
];

const validateSettingsUpdate = [
  body('propertiesListed').optional().isInt({ min: 0 }).withMessage('Invalid propertiesListed'),
  body('yearsExperience').optional().isInt({ min: 0 }).withMessage('Invalid yearsExperience'),
  body('happyClients').optional().isInt({ min: 0 }).withMessage('Invalid happyClients'),
  body('primeLocalities').optional().isInt({ min: 0 }).withMessage('Invalid primeLocalities'),
  body('reraAgentNumber').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }).withMessage('MahaRERA registration number max 100 characters'),
  handleValidationErrors
];

module.exports = {
  LOCALITIES,
  PROPERTY_TYPES,
  PROPERTY_CATEGORIES,
  PROPERTY_FURNISHING,
  PROPERTY_STATUS,
  isSafeImageUrl,
  normalizePhone,
  isSpamSubmission,
  handleValidationErrors,
  validateLogin,
  validateEnquiry,
  validateEnquiryStatus,
  validateFeedback,
  validatePropertyCreate: propertyRules(false),
  validatePropertyUpdate: propertyRules(true),
  validateAboutUpdate,
  validateSettingsUpdate
};
