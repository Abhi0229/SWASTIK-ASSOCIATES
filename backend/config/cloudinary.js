const path = require('path');
const { v2: cloudinary } = require('cloudinary');

const ROOT_DIR = path.resolve(__dirname, '../..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

function getCloudinaryClient() {
  if (!isCloudinaryConfigured()) return null;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
  return cloudinary;
}

async function deleteCloudinaryAsset(publicId) {
  if (!publicId || typeof publicId !== 'string') return;
  const client = getCloudinaryClient();
  if (!client) return;
  try {
    await client.uploader.destroy(publicId);
  } catch (err) {
    console.warn('Cloudinary cleanup warning:', err.message);
  }
}

module.exports = {
  ROOT_DIR,
  PUBLIC_DIR,
  isCloudinaryConfigured,
  getCloudinaryClient,
  deleteCloudinaryAsset
};
