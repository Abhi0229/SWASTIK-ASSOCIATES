const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const backendEnv = path.resolve(__dirname, '../.env');
const rootEnv = path.resolve(__dirname, '../../.env');
if (fs.existsSync(backendEnv)) dotenv.config({ path: backendEnv });
else if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
else dotenv.config();

const mongoose = require('mongoose');
const Property = require('../models/Property');
const Enquiry = require('../models/Enquiry');
const Feedback = require('../models/Feedback');
const AboutProfile = require('../models/AboutProfile');
const SiteSettings = require('../models/SiteSettings');

async function backup() {
  if (!process.env.MONGODB_URI) {
    console.error('❌ MONGODB_URI is not set.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.resolve(__dirname, '../../backups', `backup-${stamp}`);
  fs.mkdirSync(outDir, { recursive: true });

  const collections = [
    ['properties', Property],
    ['enquiries', Enquiry],
    ['feedback', Feedback],
    ['aboutprofiles', AboutProfile],
    ['sitesettings', SiteSettings]
  ];

  for (const [name, Model] of collections) {
    const docs = await Model.find().lean();
    fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(docs, null, 2), 'utf8');
    console.log(`✅ Exported ${docs.length} ${name} record(s)`);
  }

  await mongoose.connection.close();
  console.log(`\n📦 Backup saved to: ${outDir}`);
}

backup().catch((err) => {
  console.error('❌ Backup failed:', err.message);
  process.exit(1);
});
