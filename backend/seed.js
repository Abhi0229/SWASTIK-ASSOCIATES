const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const backendEnv = path.join(__dirname, '.env');
const rootEnv = path.resolve(__dirname, '../.env');
if (fs.existsSync(backendEnv)) dotenv.config({ path: backendEnv });
else if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
else dotenv.config();

const mongoose = require('mongoose');
const Property = require('./models/Property');

const seedProperties = [
  {
    title: '3 BHK Spacious Apartment in Andheri West',
    description: 'A beautifully designed 3 BHK apartment in the heart of Andheri West. This premium residence offers an open floor plan with abundant natural light, modern kitchen with granite countertops, and stunning city views. Located minutes from the metro station and major commercial hubs, making it perfect for families seeking comfort and convenience.',
    price: 9500000,
    priceLabel: '₹95 Lakh',
    locality: 'Andheri',
    type: 'Residential',
    category: 'Buy',
    bhk: '3 BHK',
    area: 1250,
    furnishing: 'Semi-Furnished',
    parking: true,
    amenities: ['Lift', 'Security', 'Power Backup', 'Gym', 'Swimming Pool', 'Clubhouse'],
    images: [
      'https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'
    ],
    status: 'Available',
    featured: true
  },
  {
    title: 'Premium 2 BHK Flat for Rent — Juhu Beach Area',
    description: 'Stunning 2 BHK apartment just 500 meters from Juhu Beach. Fully furnished with brand-new appliances, modular kitchen, and a private balcony with sea breeze. Ideal for young professionals and small families. High-speed internet and 24/7 water supply included in rent.',
    price: 65000,
    priceLabel: '₹65,000/month',
    locality: 'Juhu',
    type: 'Residential',
    category: 'Rent',
    bhk: '2 BHK',
    area: 900,
    furnishing: 'Furnished',
    parking: true,
    amenities: ['Lift', 'Security', 'Power Backup', 'Intercom', 'Garden'],
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'
    ],
    status: 'Available',
    featured: true
  },
  {
    title: 'Prime Commercial Office Space — Vile Parle East',
    description: 'Strategically located commercial office space in Vile Parle East, directly opposite the railway station. Well-planned open floor layout ideal for tech startups, consulting firms, or corporate offices. The space comes with false ceiling, wooden flooring, and dedicated server room.',
    price: 45000,
    priceLabel: '₹45,000/month',
    locality: 'Vile Parle',
    type: 'Commercial',
    category: 'Rent',
    bhk: 'Office Space',
    area: 800,
    furnishing: 'Furnished',
    parking: true,
    amenities: ['Lift', 'Security', 'Power Backup', 'Air Conditioning', 'High-Speed Internet', 'Cafeteria'],
    images: [
      'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800',
      'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800'
    ],
    status: 'Available',
    featured: true
  },
  {
    title: '1 BHK Cozy Apartment for Rent in Santacruz',
    description: 'Well-maintained 1 BHK apartment in a prime Santacruz location. Perfect for bachelors or couples looking for an affordable yet quality home. Close to markets, hospitals, and public transport. Landlord is cooperative and easy-going.',
    price: 28000,
    priceLabel: '₹28,000/month',
    locality: 'Santacruz',
    type: 'Residential',
    category: 'Rent',
    bhk: '1 BHK',
    area: 550,
    furnishing: 'Semi-Furnished',
    parking: false,
    amenities: ['Lift', 'Security', 'Power Backup'],
    images: [
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'
    ],
    status: 'Available',
    featured: false
  },
  {
    title: 'Luxury 4 BHK Sea-View Penthouse — Bandra West',
    description: 'An exclusive, one-of-a-kind 4 BHK penthouse in the elite Bandra West. Boasting a 360-degree panoramic view of the Arabian Sea, Marine Drive, and the city skyline. Features a private rooftop terrace, home theatre, Jacuzzi, and imported Italian marble flooring. A trophy home available at a compelling investment price.',
    price: 45000000,
    priceLabel: '₹4.5 Crore',
    locality: 'Bandra',
    type: 'Residential',
    category: 'Buy',
    bhk: '4 BHK',
    area: 2800,
    furnishing: 'Furnished',
    parking: true,
    amenities: ['Private Terrace', 'Lift', 'Concierge', 'Swimming Pool', 'Gym', 'Power Backup', 'Security', 'Jacuzzi', 'Home Theatre'],
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800',
      'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?w=800',
      'https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=800'
    ],
    status: 'Available',
    featured: true
  },
  {
    title: 'Commercial Showroom for Sale — Andheri Link Road',
    description: 'High-footfall ground-floor commercial showroom on the busy Andheri Link Road. Ideal for retail, showroom, or bank branch. Double-height ceiling, glass frontage, and excellent visibility. Direct road access with easy parking for customers.',
    price: 18000000,
    priceLabel: '₹1.8 Crore',
    locality: 'Andheri',
    type: 'Commercial',
    category: 'Buy',
    bhk: 'Showroom',
    area: 1100,
    furnishing: 'Unfurnished',
    parking: true,
    amenities: ['Power Backup', 'Security', 'High Visibility Frontage', 'Loading Bay'],
    images: [
      'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800',
      'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800'
    ],
    status: 'Available',
    featured: true
  }
];

async function seed() {
  const force = process.argv.includes('--force');

  if (process.env.NODE_ENV === 'production' && !force) {
    console.error('❌ WARNING: Refusing to run seed.js when NODE_ENV=production. Pass --force to override.');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const existingCount = await Property.countDocuments();
    if (existingCount > 0 && !force) {
      console.error(`❌ WARNING: Properties collection already contains ${existingCount} document(s). Pass --force to clear and re-seed.`);
      await mongoose.connection.close();
      process.exit(1);
    }

    if (existingCount > 0 && force) {
      console.warn(`⚠️  --force passed: deleting ${existingCount} existing properties...`);
      await Property.deleteMany({});
    }

    const inserted = await Property.insertMany(seedProperties);
    console.log(`🌱 Seeded ${inserted.length} properties successfully!`);
    inserted.forEach(p => console.log(`   → [${p.featured ? '⭐ Featured' : '  Regular'}] ${p.title}`));
    await mongoose.connection.close();
    console.log('✅ Done! Your database is ready.');
  } catch (err) {
    console.error('❌ Seed error:', err.message);
    process.exit(1);
  }
}

seed();
