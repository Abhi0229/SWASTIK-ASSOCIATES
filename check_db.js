const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const backendEnv = path.join(__dirname, 'backend/.env');
const rootEnv = path.join(__dirname, '.env');
if (fs.existsSync(backendEnv)) dotenv.config({ path: backendEnv });
else if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
else dotenv.config();

const mongoose = require('mongoose');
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
