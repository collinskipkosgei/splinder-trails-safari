import { Router } from 'express'
import { createHash } from 'node:crypto'
import rateLimit from 'express-rate-limit'
import Enquiry from '../models/Enquiry.js'

const router = Router()

router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}))

async function findGuestEnquiry(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
    return null
  }

  const hash = createHash('sha256').update(token).digest('hex')

  return Enquiry.findOne({
    guestAccessTokenHash: hash,
    guestAccessExpiresAt: { $gt: new Date() },
    guestAccessRevokedAt: null
  }).select('+guestAccessTokenHash')
}

function publicEnquiry(enquiry) {
  return {
    id: enquiry._id,
    name: enquiry.name,
    safari: enquiry.safari,
    travelDate: enquiry.travelDate,
    travellers: enquiry.travellers,
    message: enquiry.message,
    safariPlan: enquiry.safariPlan || null,
    adminItinerary: enquiry.adminItinerary || null,
    itineraryStatus: enquiry.itineraryStatus || "not_started",
    status: enquiry.status,
    replies: enquiry.replies || [],
    createdAt: enquiry.createdAt
  }
}

router.get('/:token', async (req, res, next) => {
  try {
    const enquiry = await findGuestEnquiry(req.params.token)

    if (!enquiry) {
      return res.status(404).json({
        message: 'This conversation link is invalid or has expired.'
      })
    }

    res.json({ enquiry: publicEnquiry(enquiry) })
  } catch (error) {
    next(error)
  }
})

router.post('/:token/replies', async (req, res, next) => {
  try {
    const message = typeof req.body.message === 'string'
      ? req.body.message.trim()
      : ''

    if (!message || message.length > 2000) {
      return res.status(400).json({
        message: 'Your message must contain between 1 and 2000 characters.'
      })
    }

    const enquiry = await findGuestEnquiry(req.params.token)

    if (!enquiry) {
      return res.status(404).json({
        message: 'This conversation link is invalid or has expired.'
      })
    }

    enquiry.replies.push({
      message,
      senderName: 'Safari Guest'
    })

    await enquiry.save()

    res.status(201).json({
      message: 'Your message has been sent.',
      enquiry: publicEnquiry(enquiry)
    })
  } catch (error) {
    next(error)
  }
})

export default router
