import { Router } from 'express'
import mongoose from 'mongoose'
import OpenAI from 'openai'
import rateLimit from 'express-rate-limit'
import ChatConversation from '../models/ChatConversation.js'
import SafariPackage from '../models/SafariPackage.js'
import Destination from '../models/Destination.js'
import Booking from '../models/Booking.js'

const router = Router()

router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}))

const instructions = `
You are the official SavannaTrails AI safari assistant.

Help visitors understand safari packages, destinations, prices, travel planning,
booking steps, deposits, payment verification and customer dashboard features.

Use the supplied database information as the source of truth for package prices
and destinations. Prices are in Kenyan shillings (KES). Never invent package
prices, availability, policies or booking confirmations.

SavannaTrails booking rules:
- A 30% deposit of the discounted booking total is required.
- Bookings for 6 or more travellers receive a 10% discount on the safari package
  subtotal only.
- Payment submissions remain pending until an administrator verifies them.
- Only verified payments count toward the amount paid and outstanding balance.
- Customers can submit further payments against their booking from the dashboard.
- Never claim that a payment has been received or verified unless the supplied
  booking data confirms it.
- Never claim to create, change, approve, reject or cancel a booking.
- Direct customers to the dashboard or SavannaTrails support for actions that
  require staff assistance.

For private booking information, use only the authenticated customer's booking
data supplied in the context. Never request passwords, API keys or payment
credentials. Be clear when information is unavailable. Keep answers helpful,
friendly and reasonably concise.
`

router.post('/', async (req, res) => {
  try {
    const message = String(req.body.message || '').trim()
    const sessionId = String(req.body.sessionId || '').trim()
    const conversationId = req.body.conversationId

    if (!message || message.length > 2000) {
      return res.status(400).json({
        message: 'Enter a message of up to 2,000 characters.'
      })
    }

    if (!req.customer && (sessionId.length < 8 || sessionId.length > 120)) {
      return res.status(400).json({
        message: 'A valid chat session is required.'
      })
    }

    if (conversationId && !mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({ message: 'Invalid conversation.' })
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        message: 'The AI assistant is not configured yet. Please try again later.'
      })
    }

    const owner = req.customer
      ? { customer: req.customer._id }
      : { customer: null, sessionId }

    let conversation = null

    if (conversationId) {
      conversation = await ChatConversation.findOne({
        _id: conversationId,
        ...owner
      })

      if (!conversation) {
        return res.status(404).json({
          message: 'Chat conversation not found. Start a new conversation.'
        })
      }
    } else {
      conversation = new ChatConversation({
        ...owner,
        messages: []
      })
    }

    const [packages, destinations, bookings] = await Promise.all([
      SafariPackage.find({ active: true })
        .select('name destination duration priceFrom description')
        .limit(30)
        .lean(),
      Destination.find({ active: true })
        .select('name description')
        .limit(30)
        .lean(),
      req.customer
        ? Booking.find({ customer: req.customer._id })
            .select(
              'packageName destination travelDate travellers totalAmount ' +
              'depositRequired amountPaid balanceDue paymentStatus ' +
              'approvalStatus status'
            )
            .sort({ createdAt: -1 })
            .limit(10)
            .lean()
        : Promise.resolve([])
    ])

    const knowledge = {
      activeSafariPackages: packages,
      activeDestinations: destinations,
      authenticatedCustomerBookings: bookings
    }

    const history = conversation.messages
      .slice(-12)
      .map(item => ({
        role: item.role,
        content: item.content
      }))

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    })

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      instructions: instructions + '\n\nCurrent SavannaTrails database context:\n' +
        JSON.stringify(knowledge),
      input: [
        ...history,
        { role: 'user', content: message }
      ],
      max_output_tokens: 600
    })

    const answer = response.output_text?.trim()

    if (!answer) {
      return res.status(502).json({
        message: 'The assistant could not generate a response. Please try again.'
      })
    }

    conversation.messages.push(
      { role: 'user', content: message },
      { role: 'assistant', content: answer }
    )

    if (conversation.messages.length > 30) {
      conversation.messages = conversation.messages.slice(-30)
    }

    await conversation.save()

    res.json({
      conversationId: conversation._id,
      answer
    })
  } catch (error) {
    console.error('Chat assistant error:', error.message)
    res.status(500).json({
      message: 'The assistant is temporarily unavailable. Please try again.'
    })
  }
})

export default router
