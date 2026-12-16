import 'dotenv/config'
import '../src/config/dns.js'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import Admin from '../src/models/Admin.js'

if (!process.env.MONGODB_URI || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || !process.env.JWT_SECRET) {
  console.error('Set MONGODB_URI, JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD in server/.env')
  process.exit(1)
}
if (process.env.ADMIN_PASSWORD.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters long.')
  process.exit(1)
}
try {
  await mongoose.connect(process.env.MONGODB_URI)
  const email = process.env.ADMIN_EMAIL.toLowerCase().trim()
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)
  await Admin.findOneAndUpdate({ email }, { name: process.env.ADMIN_NAME || 'Safari Administrator', email, passwordHash }, { upsert: true, new: true, setDefaultsOnInsert: true })
  console.log(`Admin account ready for ${email}. Keep the password private.`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally { await mongoose.disconnect() }
