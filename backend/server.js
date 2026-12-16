const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load .env from backend/.env or root .env
const backendEnv = path.join(__dirname, '.env');
const rootEnv = path.resolve(__dirname, '../.env');
if (fs.existsSync(backendEnv)) dotenv.config({ path: backendEnv });
else if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
else dotenv.config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const connectDB = require('./config/db');
const { validateSecurityConfig } = require('./middleware/auth');
const { apiLimiter, publicFormLimiter } = require('./middleware/rateLimit');
const { isSpamSubmission, normalizePhone, validateEnquiry } = require('./middleware/validate');
const { PUBLIC_DIR, UPLOADS_DIR } = require('./middleware/upload');
const Enquiry = require('./models/Enquiry');

// Enforce required secrets in production before registering routes
validateSecurityConfig();

const app = express();
app.set('trust proxy', 1);

// Security headers & CSP
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://images.unsplash.com'],
      connectSrc: ["'self'", 'https://api.cloudinary.com'],
      frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// CORS: allow only configured origins, or same-origin only by default
const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors((req, callback) => {
  const origin = req.header('Origin');
  if (!origin) return callback(null, { origin: false });

  const host = req.get('host');
  const proto = req.protocol || 'https';
  const sameOriginHttp = host ? `http://${host}` : '';
  const sameOriginHttps = host ? `https://${host}` : '';

  if (configuredOrigins.includes(origin) || origin === sameOriginHttp || origin === sameOriginHttps) {
    return callback(null, { origin: true });
  }
  return callback(new Error('CORS origin not allowed'), { origin: false });
}));

// Body parsing limits & NoSQL injection sanitization
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(mongoSanitize());

// Serve frontend static files & uploaded images
app.use(express.static(PUBLIC_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

// Rate limit general API traffic
app.use('/api', apiLimiter);

// Ensure MongoDB connection is ready for DB-backed API routes (essential for serverless cold starts)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health' || req.path === '/auth/login') return next();
  try {
    await connectDB();
    return next();
  } catch (err) {
    return res.status(503).json({
      success: false,
      message: 'Database connection unavailable'
    });
  }
});

// API Routes
app.use('/api/properties', require('./routes/properties'));
app.use('/api/auth',       require('./routes/auth'));
app.use('/api/settings',   require('./routes/settings'));
app.use('/api/feedback',   require('./routes/feedback'));
app.use('/api/about',      require('./routes/about'));

// Enquiry Route (with rate limit, honeypot + time-to-submit check, and validation)
app.post('/api/enquiry', publicFormLimiter, (req, res, next) => {
  if (isSpamSubmission(req.body)) {
    return res.status(200).json({ success: true, message: 'Enquiry submitted successfully!' });
  }
  return next();
}, validateEnquiry, async (req, res) => {
  try {
    const cleanPhone = normalizePhone(req.body.phone);
    const enquiry = new Enquiry({
      name: String(req.body.name).trim(),
      phone: cleanPhone,
      email: req.body.email ? String(req.body.email).trim() : '',
      message: req.body.message ? String(req.body.message).trim() : '',
      interestedIn: req.body.interestedIn ? String(req.body.interestedIn).trim() : '',
      propertyId: req.body.propertyId ? String(req.body.propertyId).trim() : ''
    });
    await enquiry.save();

    const msg = encodeURIComponent(
      `Hello Mahendra ji! I am interested in: ${enquiry.interestedIn || 'a property'}.\nName: ${enquiry.name}\nPhone: ${enquiry.phone}\nMessage: ${enquiry.message}`
    );
    const whatsappLink = `https://wa.me/917977629263?text=${msg}`;
    return res.json({ success: true, message: 'Enquiry submitted successfully!', whatsappLink });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Swastik Associates API is running' });
});

// JSON 404 for unknown API endpoints
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found' });
});

// Catch-all for frontend routes
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  if (err && err.message === 'CORS origin not allowed') {
    return res.status(403).json({ success: false, message: 'CORS origin not allowed' });
  }
  if (req.originalUrl.startsWith('/api')) {
    const status = err.name === 'MulterError' ? 400 : (err.status || 400);
    return res.status(status).json({ success: false, message: err.message || 'Request failed' });
  }
  return next(err);
});

// Start server locally (Vercel imports `app` via api/index.js)
if (require.main === module && process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => {
      console.log('✅ Connected to MongoDB Atlas');
      app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
    })
    .catch((err) => {
      console.error('❌ MongoDB connection error:', err.message);
      app.listen(PORT, () => console.log(`🚀 Server running (without DB) on http://localhost:${PORT}`));
    });
}

module.exports = app;
