const mongoose = require('mongoose');
require('dotenv').config({ path: './backend/.env' });
const AboutProfile = require('./backend/models/AboutProfile');

async function check() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const p = await AboutProfile.findOne();
    console.log('--- Current About Profile ---');
    console.log(JSON.stringify(p, null, 2));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
check();
