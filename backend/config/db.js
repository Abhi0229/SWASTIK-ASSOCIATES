const mongoose = require('mongoose');

let cachedPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not configured');
  }

  if (!cachedPromise) {
    cachedPromise = mongoose.connect(process.env.MONGODB_URI, {
      bufferCommands: false
    }).catch((err) => {
      cachedPromise = null;
      throw err;
    });
  }

  await cachedPromise;
  return mongoose.connection;
}

module.exports = connectDB;
