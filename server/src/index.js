import './config/dns.js'
import 'dotenv/config'
import dns from 'node:dns'
dns.setServers(['8.8.8.8', '8.8.4.4']) // Fix MongoDB Atlas SRV lookup on Windows
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { connectDB } from './config/db.js'
import authRoutes from './routes/auth.js'
import publicRoutes from './routes/public.js'
import adminRoutes from './routes/admin.js'
import bookingRoutes from './routes/bookings.js'
import customerEnquiryRoutes from './routes/customerEnquiries.js'
import guestEnquiryRoutes from './routes/guestEnquiries.js'
import chatRoutes from './routes/chat.js'
import { requireAdmin } from './middleware/auth.js'
import { requireCustomer } from './middleware/customerAuth.js'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('Startup blocked: JWT_SECRET must be configured with at least 32 characters.')
  process.exit(1)
}

const app = express()
app.use(helmet())
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)

app.use((req, res, next) => {
  const origin = req.headers.origin

  if (!origin || allowedOrigins.includes(origin)) {
    return next()
  }

  return res.status(403).json({
    message: 'This origin is not allowed to access the API.'
  })
})

app.use(cors({
  origin: allowedOrigins,
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))
app.use(express.json({ limit: '1mb' }))
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }))
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'Splinder Safaris API', time: new Date().toISOString() }))
app.use('/api/auth', authRoutes)
app.use('/api', publicRoutes)
app.use('/api/customer/bookings', requireCustomer, bookingRoutes)
app.use('/api/customer/enquiries', requireCustomer, customerEnquiryRoutes)
app.use('/api/guest-enquiries', guestEnquiryRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/customer/chat', requireCustomer, chatRoutes)
app.use('/api/admin', requireAdmin, adminRoutes)
app.use((err, _req, res, _next) => {
  console.error(err)
  if (err.code === 11000) return res.status(409).json({ message: 'A record with that value already exists.' })
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ message: err.message })
  res.status(500).json({ message: 'Something went wrong on the server.' })
})
const port = process.env.PORT || 5000
connectDB().then(() => app.listen(port, () => console.log(`API running at http://localhost:${port}`))).catch(error => {
  console.error('Could not start API:', error.message)
  process.exit(1)
})