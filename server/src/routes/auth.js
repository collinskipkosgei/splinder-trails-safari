import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import Admin from '../models/Admin.js'
import Customer from '../models/Customer.js'
import { requireAdmin } from '../middleware/auth.js'
import { requireCustomer } from '../middleware/customerAuth.js'

const router = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' }
})

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many registration attempts. Please try again later.' }
})

// ADMIN LOGIN
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = String(req.body.password || '')

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' })
    }

    const admin = await Admin.findOne({ email }).select('+passwordHash')

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' })
    }

    const token = jwt.sign(
      { sub: admin.id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    )

    res.json({
      token,
      admin: { id: admin.id, name: admin.name, email: admin.email }
    })
  } catch (error) {
    next(error)
  }
})

// ADMIN PROFILE
router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin })
})

// CUSTOMER REGISTRATION
router.post('/customer/register', registrationLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim()
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = String(req.body.password || '')
    const phone = String(req.body.phone || '').trim()

    if (!name || !email || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required.'
      })
    }

    if (name.length > 100 || phone.length > 40) {
      return res.status(400).json({ message: 'Some fields exceed the allowed length.' })
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' })
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.'
      })
    }

    const existingCustomer = await Customer.findOne({ email })

    if (existingCustomer) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const customer = await Customer.create({
      name,
      email,
      phone,
      passwordHash
    })

    const token = jwt.sign(
      { sub: customer.id, role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    )

    res.status(201).json({
      message: 'Customer account created successfully.',
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        role: customer.role
      }
    })
  } catch (error) {
    next(error)
  }
})

// CUSTOMER LOGIN
router.post('/customer/login', authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = String(req.body.password || '')

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required.'
      })
    }

    const customer = await Customer.findOne({ email }).select('+passwordHash')

    if (!customer || !(await bcrypt.compare(password, customer.passwordHash))) {
      return res.status(401).json({
        message: 'Incorrect email or password.'
      })
    }

    const token = jwt.sign(
      { sub: customer.id, role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    )

    res.json({
      message: 'Login successful.',
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        role: customer.role
      }
    })
  } catch (error) {
    next(error)
  }
})

// CUSTOMER PROFILE
router.get('/customer/me', requireCustomer, (req, res) => {
  res.json({ customer: req.customer })
})

export default router
