if (process.env.NODE_ENV !== 'production') {
  require('dns').setServers(['8.8.8.8', '1.1.1.1']);
}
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
const { apiLimiter } = require('./middleware/rateLimit');
const { PUBLIC_DIR } = require('./config/cloudinary');
const Property = require('./models/Property');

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

// Serve frontend static files
app.use(express.static(PUBLIC_DIR));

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
app.use('/api/auth', require('./routes/auth'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/about', require('./routes/about'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/enquiry', require('./routes/enquiry'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Swastik Associates API is running' });
});

// Dynamic XML sitemap (includes public pages and Available properties)
app.get('/sitemap.xml', async (req, res) => {
  try {
    await connectDB();
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const staticRoutes = [
      '/',
      '/properties.html',
      '/about.html',
      '/contact.html',
      '/feedback.html',
      '/privacy.html',
      '/disclaimer.html'
    ];

    const availableProps = await Property.find({ status: 'Available' })
      .select('_id createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const urls = [
      ...staticRoutes.map(r => `<url><loc>${baseUrl}${r}</loc><changefreq>weekly</changefreq></url>`),
      ...availableProps.map(p => {
        const lastmod = p.createdAt ? new Date(p.createdAt).toISOString().split('T')[0] : '';
        return `<url><loc>${baseUrl}/property-detail.html?id=${p._id}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>weekly</changefreq></url>`;
      })
    ];

    res.header('Content-Type', 'application/xml');
    return res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
  } catch (err) {
    res.header('Content-Type', 'application/xml');
    return res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
});

// JSON 404 for unknown API endpoints
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found' });
});

// Custom 404 page for unknown frontend routes
app.use((req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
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
