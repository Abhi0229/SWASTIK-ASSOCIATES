const path = require('path');
const fs = require('fs');
const multer = require('multer');

const ROOT_DIR = path.resolve(__dirname, '../..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function resolveUploadsDir() {
  const preferred = path.join(ROOT_DIR, 'uploads');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    return preferred;
  } catch (err) {
    // Vercel/serverless filesystems are read-only outside /tmp
    const fallback = '/tmp/uploads';
    try {
      if (!fs.existsSync(fallback)) {
        fs.mkdirSync(fallback, { recursive: true });
      }
    } catch (_) {}
    return fallback;
  }
}

const UPLOADS_DIR = resolveUploadsDir();

const ALLOWED_EXTENSIONS = /\.(jpeg|jpg|png|webp)$/i;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);

function createImageUpload(prefix, maxFileSizeBytes) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOADS_DIR),
    filename: (req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `${prefix}-${unique}${ext}`);
    }
  });

  return multer({
    storage,
    limits: { fileSize: maxFileSizeBytes },
    fileFilter: (req, file, cb) => {
      const extOk = ALLOWED_EXTENSIONS.test(file.originalname);
      const mimeOk = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
      if (extOk && mimeOk) return cb(null, true);
      return cb(new Error('Only JPG, PNG, and WebP images are allowed'));
    }
  });
}

function deleteUploadedFile(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string' || !fileUrl.startsWith('/uploads/')) return;
  const filename = path.basename(fileUrl);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fullPath.startsWith(UPLOADS_DIR) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch (_) {}
  }
}

module.exports = {
  ROOT_DIR,
  PUBLIC_DIR,
  UPLOADS_DIR,
  createImageUpload,
  deleteUploadedFile
};
