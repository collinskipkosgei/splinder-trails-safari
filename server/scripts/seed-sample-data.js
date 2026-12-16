import 'dotenv/config'
import mongoose from 'mongoose'
import SafariPackage from '../src/models/SafariPackage.js'
import Destination from '../src/models/Destination.js'
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in server/.env')
try {
  await mongoose.connect(process.env.MONGODB_URI)
  const packages = [
    { name: 'The Great Mara Escape', destination: 'Maasai Mara National Reserve', duration: '3 days / 2 nights', priceFrom: 68000, description: 'Golden savannahs, abundant wildlife and unforgettable game drives.', image: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=1200&q=85' },
    { name: 'Amboseli & Kilimanjaro', destination: 'Amboseli National Park', duration: '2 days / 1 night', priceFrom: 45000, description: 'Meet Amboseli’s elephants beneath the magnificent mountain.', image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d?auto=format&fit=crop&w=1200&q=85' },
    { name: 'Rift Valley Discovery', destination: 'Lake Nakuru National Park', duration: '2 days / 1 night', priceFrom: 39000, description: 'A scenic escape for rhino sightings, birdlife and dramatic landscapes.', image: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=1200&q=85' }
  ]
  const destinations = [
    { name: 'Maasai Mara', description: 'Big cats & open plains', image: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=85' },
    { name: 'Amboseli', description: 'Elephants & mountain views', image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d?auto=format&fit=crop&w=900&q=85' },
    { name: 'Tsavo', description: 'Vast wilderness', image: 'https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=900&q=85' },
    { name: 'Lake Nakuru', description: 'Rhinos & birdlife', image: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=900&q=85' }
  ]
  for (const item of packages) await SafariPackage.updateOne({ name: item.name }, { $setOnInsert: item }, { upsert: true })
  for (const item of destinations) await Destination.updateOne({ name: item.name }, { $setOnInsert: item }, { upsert: true })
  console.log('Sample safari packages and destinations are ready.')
} finally { await mongoose.disconnect() }
