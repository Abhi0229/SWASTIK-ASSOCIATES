require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files
const path = require('path');
const fs   = require('fs');
app.use(express.static(path.join(process.cwd(), 'frontend')));

// Ensure uploads folder exists and serve it publicly
const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/api/properties',   require('./routes/properties'));
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/settings',     require('./routes/settings'));
app.use('/api/feedback',     require('./routes/feedback'));
app.use('/api/about',        require('./routes/about'));

// Enquiry Route
const Enquiry = require('./models/Enquiry');
app.post('/api/enquiry', async (req, res) => {
  try {
    const enquiry = new Enquiry(req.body);
    await enquiry.save();
    // Build WhatsApp pre-filled message link
    const msg = encodeURIComponent(
      `Hello Mahendra ji! I am interested in: ${req.body.interestedIn || 'a property'}.\nName: ${req.body.name}\nPhone: ${req.body.phone}\nMessage: ${req.body.message || ''}`
    );
    const whatsappLink = `https://wa.me/917977629263?text=${msg}`;
    res.json({ success: true, message: 'Enquiry submitted successfully!', whatsappLink });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'OK', message: 'Swastik Associates API is running' }));

// Catch-all for frontend routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Connect to MongoDB and start server
const startServer = () => {
  const PORT = process.env.PORT || 5000;
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
      console.log('✅ Connected to MongoDB Atlas');
      if (process.env.NODE_ENV !== 'production') {
        app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
      }
    })
    .catch((err) => {
      console.error('❌ MongoDB connection error:', err.message);
      if (process.env.NODE_ENV !== 'production') {
        app.listen(PORT, () => console.log(`🚀 Server running (without DB) on http://localhost:${PORT}`));
      }
    });
};

if (process.env.NODE_ENV !== 'production') {
  startServer();
} else {
  // In production (Vercel), we just need to ensure DB connect is initiated or handled by middleware
  // For simplicity, we'll let Vercel handle the function execution and just export the app
  mongoose.connect(process.env.MONGODB_URI).then(() => console.log('✅ Atlas Connected (Production)')).catch(e => console.error(e));
}

module.exports = app;
