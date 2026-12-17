import { Router } from 'express'
import mongoose from 'mongoose'
import { createHash, createHmac } from 'node:crypto'
import Enquiry from '../models/Enquiry.js'
import SafariPackage from '../models/SafariPackage.js'
import Destination from '../models/Destination.js'
import { sendGuestEnquiryAccessEmail } from '../services/email.js'

const router = Router()

router.post('/enquiries', async (req, res, next) => {
  try {
    const {
      submissionId,
      name,
      email,
      phone,
      safari,
      travelDate,
      travellers,
      message,
      safariPlan
    } = req.body || {}

    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof safari !== 'string' || !safari.trim()
    ) {
      return res.status(400).json({
        message: 'Name, email and safari of interest are required.'
      })
    }

    if (phone !== undefined && typeof phone !== 'string') {
      return res.status(400).json({ message: 'Invalid phone number.' })
    }

    if (message !== undefined && typeof message !== 'string') {
      return res.status(400).json({ message: 'Invalid message.' })
    }

    if (
      safariPlan !== undefined &&
      (
        safariPlan === null ||
        typeof safariPlan !== 'object' ||
        Array.isArray(safariPlan)
      )
    ) {
      return res.status(400).json({ message: 'Invalid safari plan.' })
    }

    if (safariPlan && JSON.stringify(safariPlan).length > 12000) {
      return res.status(400).json({
        message: 'Safari plan is too large. Please shorten your selections.'
      })
    }

    if (typeof submissionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
      return res.status(400).json({ message: 'Invalid submission ID. Please refresh the planner and try again.' })
    }

    // Derive a private token on the server; never use the browser ID as the access token.
    const guestAccessToken = createHmac('sha256', process.env.JWT_SECRET)
      .update(`guest-enquiry:${submissionId}`)
      .digest('hex')

    const guestAccessTokenHash = createHash('sha256')
      .update(guestAccessToken)
      .digest('hex')

    const existingEnquiry = await Enquiry.findOne({ submissionId })
    if (existingEnquiry) {
      return res.status(200).json({
        message: 'Your safari enquiry has already been received.',
        id: existingEnquiry.id,
        ...(process.env.NODE_ENV === 'development' &&
          ['localhost', '127.0.0.1'].includes(req.hostname)
          ? { developmentGuestLink: `http://localhost:5173/enquiry/${guestAccessToken}` }
          : {})
      })
    }

    const enquiry = await Enquiry.create({
      submissionId,
      guestAccessTokenHash,
      guestAccessExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: typeof phone === 'string' ? phone.trim() : '',
      safari: safari.trim(),
      travelDate: travelDate || null,
      travellers: typeof travellers === 'string'
        ? travellers.trim().slice(0, 100)
        : 'Not specified',
      message: typeof message === 'string'
        ? message.trim().slice(0, 2000)
        : '',
      safariPlan: safariPlan || null
    })

    // Respond immediately; email delivery must not hold up the enquiry.
    res.status(201).json({
      message: 'Your safari enquiry has been received. If email delivery is available, your private conversation link will arrive by email.',
      id: enquiry.id,
      ...(process.env.NODE_ENV === 'development' &&
        ['localhost', '127.0.0.1'].includes(req.hostname)
        ? {
            developmentGuestLink: `http://localhost:5173/enquiry/${guestAccessToken}`
          }
        : {})
    })

    sendGuestEnquiryAccessEmail({
      email: enquiry.email,
      name: enquiry.name,
      token: guestAccessToken
    }).catch(emailError => {
      console.error('Guest enquiry email delivery failed:', emailError.message)
    })
  } catch (error) {
    next(error)
  }
})

router.get('/packages', async (_req, res, next) => {
  try {
    res.json(await SafariPackage.find({ active: true }).sort({ createdAt: -1 }))
  } catch (error) {
    next(error)
  }
})

router.get('/packages/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid package ID.' })
    }

    const safariPackage = await SafariPackage.findOne({
      _id: req.params.id,
      active: true
    })

    if (!safariPackage) {
      return res.status(404).json({ message: 'Safari package not found.' })
    }

    res.json(safariPackage)
  } catch (error) {
    next(error)
  }
})

router.get('/destinations', async (_req, res, next) => {
  try {
    res.json(await Destination.find({ active: true }).sort({ name: 1 }))
  } catch (error) {
    next(error)
  }
})

export default router
