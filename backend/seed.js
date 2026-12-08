/**
 * Create the demo account and sample places if they don't exist yet, so
 * visitors can explore Placebook without signing up.
 *
 *   node seed.js
 *
 * Demo login: demo@placebook.test / DemoPlace2026
 * Safe to run on every start. Never fails the deploy: errors are logged.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/user');
const Place = require('./models/place');
const { mongoUrl } = require('./util/db');

const DEMO_EMAIL = 'demo@placebook.test';
const DEMO_PASSWORD = 'DemoPlace2026';

const PLACES = [
  {
    title: 'Rani ki Vav',
    description: 'An 11th-century stepwell with more than 500 carved sculptures, and a UNESCO World Heritage Site.',
    address: 'Mohan Nagar Society, Patan, Gujarat 384265, India',
    location: { lat: 23.8589, lng: 72.1016 },
    image: 'rani-ki-vav.jpg',
  },
  {
    title: 'Statue of Unity',
    description: "The world's tallest statue, overlooking the Narmada river, with a viewing gallery 153 metres up.",
    address: 'Kevadia, Narmada, Gujarat 393155, India',
    location: { lat: 21.838, lng: 73.7191 },
    image: 'statue-of-unity.jpg',
  },
  {
    title: 'Great Rann of Kutch',
    description: 'A vast white salt desert that glows under the full moon, best seen during the Rann Utsav festival.',
    address: 'Dhordo, Kutch, Gujarat 370510, India',
    location: { lat: 23.8337, lng: 69.7268 },
    image: 'rann-of-kutch.jpg',
  },
];

/** Copy a bundled seed image into uploads/ (the free tier's disk resets on restart). */
function upload(file) {
  const dest = path.join('uploads', 'images', `seed-${file}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest)) fs.copyFileSync(path.join(__dirname, 'seed', 'images', file), dest);
  return dest.split(path.sep).join('/');
}

async function seed() {
  await mongoose.connect(mongoUrl(), { useNewUrlParser: true, useUnifiedTopology: true });

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    user = new User({
      name: 'Demo Traveller',
      email: DEMO_EMAIL,
      password: await bcrypt.hash(DEMO_PASSWORD, 12),
      image: upload('demo-avatar.png'),
      places: [],
    });
    await user.save();
  } else {
    upload('demo-avatar.png');
  }

  for (const p of PLACES) {
    const image = upload(p.image);
    const exists = await Place.findOne({ title: p.title, creator: user._id });
    if (!exists) {
      const place = await new Place({ ...p, image, creator: user._id }).save();
      user.places.push(place._id);
    }
  }
  await user.save();
  console.log(`Demo ready: log in as ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

seed()
  .catch((err) => console.error('Seeding skipped:', err.message))
  .finally(() => mongoose.disconnect());
