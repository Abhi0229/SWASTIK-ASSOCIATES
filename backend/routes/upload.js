const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { authMiddleware } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');
const { isCloudinaryConfigured, getCloudinaryClient } = require('../config/cloudinary');

const ALLOWED_FOLDERS = ['swastik/properties', 'swastik/about'];

// POST /api/upload/signature — JWT-protected signed Cloudinary upload params
router.post(
  '/signature',
  authMiddleware,
  [
    body('folder')
      .isIn(ALLOWED_FOLDERS)
      .withMessage('Invalid upload folder'),
    handleValidationErrors
  ],
  (req, res) => {
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
      });
    }

    const client = getCloudinaryClient();
    const timestamp = Math.round(Date.now() / 1000);
    const folder = req.body.folder;
    const allowedFormats = 'jpg,jpeg,png,webp';

    const signature = client.utils.api_sign_request(
      {
        timestamp,
        folder,
        allowed_formats: allowedFormats
      },
      process.env.CLOUDINARY_API_SECRET
    );

    return res.json({
      success: true,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      timestamp,
      folder,
      allowedFormats,
      signature
    });
  }
);

module.exports = router;
