import { Router } from 'express'
import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import SafariPackage from '../models/SafariPackage.js'
import Payment from '../models/Payment.js'

const router = Router()

const asyncRoute = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

const money = value => Math.round((value + Number.EPSILON) * 100) / 100

// Attach payment records to customer bookings
async function attachPayments(bookings) {
  const items = Array.isArray(bookings) ? bookings : [bookings]
  const ids = items.map(item => item._id)

  const payments = await Payment.find({ booking: { $in: ids } })
    .select('booking amount method transactionReference verificationStatus rejectionReason receiptNumber createdAt')
    .sort({ createdAt: -1 })
    .lean()

  return items.map(item => {
    const booking = item.toObject ? item.toObject() : item
    booking.payments = payments.filter(
      payment => payment.booking.toString() === booking._id.toString()
    )
    return booking
  })
}

// CREATE BOOKING WITH ITEMISED QUOTATION
router.post('/', asyncRoute(async (req, res) => {
  const { safariPackage, travelDate, travellers, specialRequests } = req.body

  if (!mongoose.isValidObjectId(safariPackage)) {
    return res.status(400).json({ message: 'Please select a valid safari package.' })
  }

  const numberOfTravellers = Number(travellers)

  if (!Number.isInteger(numberOfTravellers) || numberOfTravellers < 1 || numberOfTravellers > 50) {
    return res.status(400).json({
      message: 'Travellers must be a whole number between 1 and 50.'
    })
  }

  const date = new Date(travelDate)

  if (!travelDate || Number.isNaN(date.getTime())) {
    return res.status(400).json({ message: 'Please provide a valid travel date.' })
  }

  if (date < new Date(new Date().setHours(0, 0, 0, 0))) {
    return res.status(400).json({ message: 'Travel date cannot be in the past.' })
  }

  if (typeof specialRequests === 'string' && specialRequests.length > 2000) {
    return res.status(400).json({
      message: 'Special requests cannot exceed 2000 characters.'
    })
  }

  const safari = await SafariPackage.findOne({
    _id: safariPackage,
    active: true
  })

  if (!safari) {
    return res.status(404).json({
      message: 'Safari package not found or unavailable.'
    })
  }

  const pricePerPerson = money(Number(safari.priceFrom))
  const subtotalAmount = money(pricePerPerson * numberOfTravellers)

  const discountRate = numberOfTravellers >= 6 ? 10 : 0
  const discountAmount = money(subtotalAmount * discountRate / 100)

  const totalAmount = money(subtotalAmount - discountAmount)
  const depositRequired = money(totalAmount * 0.30)

  const booking = await Booking.create({
    customer: req.customer._id,
    safariPackage: safari._id,
    packageName: safari.name,
    destination: safari.destination,
    travelDate: date,
    travellers: numberOfTravellers,
    pricePerPerson,
    subtotalAmount,
    discountRate,
    discountAmount,
    totalAmount,
    depositRequired,
    amountPaid: 0,
    balanceDue: totalAmount,
    paymentStatus: 'unpaid',
    approvalStatus: 'pending',
    status: 'pending',
    specialRequests: specialRequests || ''
  })

  res.status(201).json({
    message: 'Safari booking and quotation created successfully. Please pay the required deposit and await payment verification.',
    booking
  })
}))

// CUSTOMER BOOKING HISTORY WITH PAYMENT RECORDS
router.get('/', asyncRoute(async (req, res) => {
  const bookings = await Booking.find({
    customer: req.customer._id
  })
    .populate('safariPackage', 'name destination duration image')
    .sort({ createdAt: -1 })

  const results = await attachPayments(bookings)

  res.json({
    count: results.length,
    bookings: results
  })
}))

// SUBMIT CUSTOMER PAYMENT FOR ADMIN VERIFICATION
router.post('/:id/payments', asyncRoute(async (req, res) => {
  const { amount, method = 'mpesa', transactionReference } = req.body

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID.' })
  }

  const paymentAmount = Number(amount)

  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    return res.status(400).json({ message: 'Enter a valid payment amount.' })
  }

  if (!['mpesa', 'card', 'bank', 'cash', 'other'].includes(method)) {
    return res.status(400).json({ message: 'Invalid payment method.' })
  }

  const reference = typeof transactionReference === 'string'
    ? transactionReference.trim().toUpperCase()
    : ''

  if (!reference || reference.length < 4 || reference.length > 50) {
    return res.status(400).json({
      message: 'Please provide a valid payment transaction reference.'
    })
  }

  const session = await mongoose.startSession()
  let result

  try {
    await session.withTransaction(async () => {
      result = null

      // Conditional write serializes submissions for this booking.
      const booking = await Booking.findOneAndUpdate(
        {
          _id: req.params.id,
          customer: req.customer._id,
          approvalStatus: { $ne: 'rejected' },
          status: { $ne: 'cancelled' }
        },
        { $inc: { __v: 1 } },
        { new: true, session }
      )

      if (!booking) {
        const exists = await Booking.exists({
          _id: req.params.id,
          customer: req.customer._id
        }).session(session)

        result = exists
          ? {
              status: 400,
              body: {
                message: 'Payments cannot be submitted for a rejected or cancelled booking.'
              }
            }
          : {
              status: 404,
              body: { message: 'Booking not found.' }
            }
        return
      }

      const duplicate = await Payment.findOne({
        transactionReference: reference
      }).session(session)

      if (duplicate) {
        result = {
          status: 409,
          body: {
            message: 'This transaction reference has already been submitted.'
          }
        }
        return
      }

      const existingPayments = await Payment.find({
        booking: booking._id,
        verificationStatus: { $in: ['pending', 'verified'] }
      }).session(session)

      const reservedAmount = existingPayments.reduce(
        (sum, payment) => sum + payment.amount,
        0
      )

      const remainingAvailable = money(booking.totalAmount - reservedAmount)
      const safeAmount = money(paymentAmount)

      if (safeAmount > remainingAvailable) {
        result = {
          status: 400,
          body: {
            message: 'Payment exceeds the remaining booking amount.',
            remainingAvailable
          }
        }
        return
      }

      const [payment] = await Payment.create([{
        booking: booking._id,
        customer: req.customer._id,
        amount: safeAmount,
        method,
        transactionReference: reference,
        status: 'pending',
        verificationStatus: 'pending'
      }], { session })

      booking.paymentStatus = 'pending_verification'
      await booking.save({ session })

      result = {
        status: 201,
        body: {
          message: 'Payment submitted successfully. It is awaiting administrator verification.',
          payment: {
            _id: payment._id,
            amount: payment.amount,
            method: payment.method,
            transactionReference: payment.transactionReference,
            verificationStatus: payment.verificationStatus,
            rejectionReason: payment.rejectionReason,
            receiptNumber: payment.receiptNumber,
            createdAt: payment.createdAt
          },
          booking: {
            _id: booking._id,
            totalAmount: booking.totalAmount,
            depositRequired: booking.depositRequired,
            amountPaid: booking.amountPaid,
            balanceDue: booking.balanceDue,
            paymentStatus: booking.paymentStatus,
            approvalStatus: booking.approvalStatus
          }
        }
      }
    })

    return res.status(result.status).json(result.body)
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: 'This transaction reference has already been submitted.'
      })
    }

    throw error
  } finally {
    await session.endSession()
  }
}))

// VIEW SINGLE BOOKING WITH PAYMENTS
router.get('/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID.' })
  }

  const booking = await Booking.findOne({
    _id: req.params.id,
    customer: req.customer._id
  }).populate('safariPackage', 'name destination duration image')

  if (!booking) {
    return res.status(404).json({ message: 'Booking not found.' })
  }

  const [result] = await attachPayments(booking)

  res.json({ booking: result })
}))

// CANCEL BOOKING ONLY WHEN NO PAYMENT IS PENDING OR VERIFIED
router.patch('/:id/cancel', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID.' })
  }

  const booking = await Booking.findOne({
    _id: req.params.id,
    customer: req.customer._id
  })

  if (!booking) {
    return res.status(404).json({ message: 'Booking not found.' })
  }

  if (booking.status !== 'pending' || booking.approvalStatus !== 'pending') {
    return res.status(400).json({
      message: 'Only bookings awaiting approval can be cancelled.'
    })
  }

  const paymentExists = await Payment.exists({
    booking: booking._id,
    verificationStatus: { $in: ['pending', 'verified'] }
  })

  if (paymentExists) {
    return res.status(400).json({
      message: 'This booking has a submitted payment. Contact the administrator before cancellation.'
    })
  }

  booking.status = 'cancelled'
  booking.approvalStatus = 'rejected'
  booking.approvalNotes = 'Cancelled by customer.'
  await booking.save()

  res.json({
    message: 'Booking cancelled successfully.',
    booking
  })
}))

export default router
