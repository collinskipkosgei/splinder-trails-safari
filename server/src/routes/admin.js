import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'

import Enquiry from '../models/Enquiry.js'
import SafariPackage from '../models/SafariPackage.js'
import Destination from '../models/Destination.js'
import Booking from '../models/Booking.js'
import Payment from '../models/Payment.js'
import Customer from '../models/Customer.js'

const router = Router()

const asyncRoute = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

const money = value =>
  Math.round((value + Number.EPSILON) * 100) / 100

// Accept only explicitly permitted fields from admin requests.
function pickAllowedFields(body, allowedFields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null
  }

  const keys = Object.keys(body)

  if (keys.length === 0 || keys.some(key => !allowedFields.includes(key))) {
    return null
  }

  return Object.fromEntries(keys.map(key => [key, body[key]]))
}

// Recalculate booking totals using verified payments only.
async function refreshBookingPayment(booking, session = null) {
  const verifiedQuery = Payment.find({
    booking: booking._id,
    verificationStatus: 'verified'
  })
  const pendingQuery = Payment.countDocuments({
    booking: booking._id,
    verificationStatus: 'pending'
  })

  if (session) {
    verifiedQuery.session(session)
    pendingQuery.session(session)
  }

  const [verifiedPayments, pendingPayments] = await Promise.all([
    verifiedQuery,
    pendingQuery
  ])

  const amountPaid = money(
    verifiedPayments.reduce((sum, payment) => sum + payment.amount, 0)
  )

  booking.amountPaid = amountPaid
  booking.balanceDue = (
    booking.approvalStatus === 'rejected' || booking.status === 'cancelled'
      ? 0
      : money(Math.max(0, booking.totalAmount - amountPaid))
  )

  if (booking.approvalStatus === 'rejected' || booking.status === 'cancelled') {
    booking.paymentStatus = amountPaid > 0 ? 'partially_paid' : 'unpaid'
  } else if (pendingPayments > 0) {
    booking.paymentStatus = 'pending_verification'
  } else if (amountPaid >= booking.totalAmount) {
    booking.paymentStatus = 'paid'
  } else if (amountPaid > 0) {
    booking.paymentStatus = 'partially_paid'
  } else {
    booking.paymentStatus = 'unpaid'
  }

  if (session) {
    await booking.save({ session })
  } else {
    await booking.save()
  }

  return booking
}

// CUSTOMER MANAGEMENT
router.get('/customers', asyncRoute(async (_req, res) => {
  const customers = await Customer.find()
    .select('name email phone createdAt')
    .sort({ createdAt: -1 })
    .lean()

  const customerIds = customers.map(customer => customer._id)

  const bookingCounts = await Booking.aggregate([
    { $match: { customer: { $in: customerIds } } },
    {
      $group: {
        _id: '$customer',
        totalBookings: { $sum: 1 },
        totalSpent: { $sum: '$amountPaid' }
      }
    }
  ])

  const summary = new Map(
    bookingCounts.map(item => [String(item._id), item])
  )

  res.json({
    customers: customers.map(customer => {
      const stats = summary.get(String(customer._id))
      return {
        ...customer,
        totalBookings: stats?.totalBookings || 0,
        totalSpent: money(stats?.totalSpent || 0)
      }
    })
  })
}))

// DASHBOARD STATISTICS
router.get('/stats', asyncRoute(async (_req, res) => {
  const [
    totalEnquiries,
    newEnquiries,
    activePackages,
    totalBookings,
    pendingBookings,
    approvedBookings,
    pendingPayments,
    totalRevenue
  ] = await Promise.all([
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ status: 'new' }),
    SafariPackage.countDocuments({ active: true }),
    Booking.countDocuments(),
    Booking.countDocuments({ approvalStatus: 'pending' }),
    Booking.countDocuments({ approvalStatus: 'approved' }),
    Payment.countDocuments({ verificationStatus: 'pending' }),
    Payment.aggregate([
      { $match: { verificationStatus: 'verified' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ])
  ])

  res.json({
    totalEnquiries,
    newEnquiries,
    activePackages,
    totalBookings,
    pendingBookings,
    confirmedBookings: approvedBookings,
    approvedBookings,
    pendingPayments,
    totalRevenue: totalRevenue[0]?.total || 0
  })
}))

// ENQUIRIES
router.get('/enquiries', asyncRoute(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  res.json(await Enquiry.find(filter).sort({ createdAt: -1 }).limit(300))
}))

router.patch('/enquiries/:id', asyncRoute(async (req, res) => {
  const allowed = ['new', 'contacted', 'quoted', 'confirmed', 'closed']

  if (req.body.status && !allowed.includes(req.body.status)) {
    return res.status(400).json({ message: 'Invalid enquiry status.' })
  }

  const enquiry = await Enquiry.findByIdAndUpdate(req.params.id, {
    ...(req.body.status ? { status: req.body.status } : {}),
    ...(typeof req.body.adminNotes === 'string'
      ? { adminNotes: req.body.adminNotes }
      : {})
  }, { new: true, runValidators: true })

  if (!enquiry) {
    return res.status(404).json({ message: 'Enquiry not found.' })
  }

  res.json(enquiry)
}))

router.patch('/enquiries/:id/itinerary', asyncRoute(async (req, res) => {
  const itinerary = req.body.itinerary
  const allowedStatuses = ["draft", "sent", "accepted"]
  const status = req.body.status || "draft"

  if (!itinerary || typeof itinerary !== "object" || Array.isArray(itinerary)) {
    return res.status(400).json({ message: "A valid itinerary is required." })
  }

  if (JSON.stringify(itinerary).length > 12000) {
    return res.status(400).json({ message: "The itinerary is too large." })
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: "Invalid itinerary status." })
  }

  const enquiry = await Enquiry.findById(req.params.id)
  if (!enquiry) return res.status(404).json({ message: "Enquiry not found." })

  enquiry.adminItinerary = itinerary
  enquiry.itineraryStatus = status

  if (req.body.notifyCustomer === true && status === "sent") {
    enquiry.replies.push({
      message: "We have prepared an updated safari itinerary for you. Please review it in your private conversation and let us know if you have any questions.",
      senderName: "Splinder Safaris Team"
    })
  }

  await enquiry.save()
  res.json(enquiry)
}))

router.post('/enquiries/:id/replies', asyncRoute(async (req, res) => {
  const message = typeof req.body.message === 'string'
    ? req.body.message.trim()
    : ''

  if (!message || message.length > 3000) {
    return res.status(400).json({
      message: 'Reply must contain between 1 and 3000 characters.'
    })
  }

  const enquiry = await Enquiry.findById(req.params.id)

  if (!enquiry) {
    return res.status(404).json({ message: 'Enquiry not found.' })
  }

  enquiry.replies.push({
    message,
    senderName: 'Splinder Safaris Team'
  })

  await enquiry.save()
  res.json(enquiry)
}))

// CUSTOMER BOOKINGS
router.get('/bookings', asyncRoute(async (req, res) => {
  const filter = {}

  if (req.query.approvalStatus) {
    filter.approvalStatus = req.query.approvalStatus
  }

  const bookings = await Booking.find(filter)
    .populate('customer', 'name email phone')
    .populate('safariPackage', 'name destination duration')
    .populate('approvedBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(500)

  const bookingIds = bookings.map(booking => booking._id)

  const payments = await Payment.find({
    booking: { $in: bookingIds }
  })
    .sort({ createdAt: -1 })
    .lean()

  const results = bookings.map(booking => {
    const item = booking.toObject()
    item.payments = payments.filter(
      payment => payment.booking.toString() === item._id.toString()
    )
    return item
  })

  res.json({
    count: results.length,
    bookings: results
  })
}))

// APPROVE BOOKING AFTER VERIFIED DEPOSIT
router.patch('/bookings/:id/approve', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID.' })
  }

  const booking = await Booking.findById(req.params.id)

  if (!booking) {
    return res.status(404).json({ message: 'Booking not found.' })
  }

  if (booking.approvalStatus !== 'pending' || booking.status === 'cancelled') {
    return res.status(400).json({
      message: 'This booking is not awaiting approval.'
    })
  }

  await refreshBookingPayment(booking)

  if (booking.amountPaid < booking.depositRequired) {
    return res.status(400).json({
      message: 'The required 30% deposit has not been verified.',
      depositRequired: booking.depositRequired,
      amountPaid: booking.amountPaid,
      remainingDeposit: money(booking.depositRequired - booking.amountPaid)
    })
  }

  booking.approvalStatus = 'approved'
  booking.status = 'confirmed'
  booking.approvedBy = req.admin._id
  booking.approvedAt = new Date()
  booking.approvalNotes = typeof req.body.adminNotes === 'string'
    ? req.body.adminNotes.slice(0, 2000)
    : ''

  await booking.save()

  res.json({
    message: 'Booking approved successfully.',
    booking
  })
}))

// REJECT BOOKING
router.patch('/bookings/:id/reject', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid booking ID.' })
  }

  const reason = typeof req.body.adminNotes === 'string'
    ? req.body.adminNotes.trim().slice(0, 2000)
    : 'Booking rejected by administrator.'

  const session = await mongoose.startSession()
  let result

  try {
    await session.withTransaction(async () => {
      result = null

      const booking = await Booking.findById(req.params.id).session(session)

      if (!booking) {
        result = {
          status: 404,
          body: { message: 'Booking not found.' }
        }
        return
      }

      if (booking.approvalStatus !== 'pending') {
        result = {
          status: 400,
          body: {
            message: 'Only bookings awaiting approval can be rejected.'
          }
        }
        return
      }

      const verifiedPayments = await Payment.countDocuments({
        booking: booking._id,
        verificationStatus: 'verified'
      }).session(session)

      if (verifiedPayments > 0) {
        result = {
          status: 409,
          body: {
            message: 'This booking has verified payments. Resolve or refund those payments before rejecting the booking.'
          }
        }
        return
      }

      booking.approvalStatus = 'rejected'
      booking.status = 'cancelled'
      booking.approvedBy = req.admin._id
      booking.approvedAt = new Date()
      booking.approvalNotes = reason || 'Booking rejected by administrator.'

      await booking.save({ session })

      await Payment.updateMany(
        {
          booking: booking._id,
          verificationStatus: 'pending'
        },
        {
          $set: {
            verificationStatus: 'rejected',
            status: 'failed',
            verifiedBy: req.admin._id,
            verifiedAt: new Date(),
            rejectionReason: 'Booking rejected by administrator.'
          }
        },
        { session }
      )

      await refreshBookingPayment(booking, session)

      result = {
        status: 200,
        body: {
          message: 'Booking rejected. Outstanding balance cleared.',
          booking
        }
      }
    })

    return res.status(result.status).json(result.body)
  } finally {
    await session.endSession()
  }
}))

// LIST CUSTOMER PAYMENTS
router.get('/payments', asyncRoute(async (req, res) => {
  const filter = {}

  if (req.query.verificationStatus) {
    const allowedStatuses = ['pending', 'verified', 'rejected']

    if (!allowedStatuses.includes(req.query.verificationStatus)) {
      return res.status(400).json({
        message: 'Invalid payment verification status.'
      })
    }

    filter.verificationStatus = req.query.verificationStatus
  }

  const payments = await Payment.find(filter)
    .populate('customer', 'name email phone')
    .populate('booking', 'packageName destination travelDate totalAmount')
    .populate('verifiedBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(500)

  res.json({
    count: payments.length,
    payments
  })
}))

// VERIFY PAYMENT
router.patch('/payments/:id/verify', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid payment ID.' })
  }

  const session = await mongoose.startSession()
  let result

  try {
    await session.withTransaction(async () => {
      result = null

      const payment = await Payment.findById(req.params.id).session(session)

      if (!payment) {
        result = {
          status: 404,
          body: { message: 'Payment not found.' }
        }
        return
      }

      if (payment.verificationStatus !== 'pending') {
        result = {
          status: 400,
          body: { message: 'This payment has already been reviewed.' }
        }
        return
      }

      const booking = await Booking.findById(payment.booking).session(session)

      if (!booking) {
        result = {
          status: 404,
          body: { message: 'Related booking not found.' }
        }
        return
      }

      if (booking.approvalStatus === 'rejected' || booking.status === 'cancelled') {
        result = {
          status: 400,
          body: {
            message: 'Payments for rejected or cancelled bookings cannot be verified.'
          }
        }
        return
      }

      const alreadyVerified = await Payment.find({
        booking: booking._id,
        verificationStatus: 'verified'
      }).session(session)

      const verifiedTotal = alreadyVerified.reduce(
        (sum, item) => sum + item.amount,
        0
      )

      if (money(verifiedTotal + payment.amount) > booking.totalAmount) {
        result = {
          status: 400,
          body: {
            message: 'Verifying this payment would exceed the booking total.'
          }
        }
        return
      }

      payment.verificationStatus = 'verified'
      payment.status = 'completed'
      payment.verifiedBy = req.admin._id
      payment.verifiedAt = new Date()
      payment.paidAt = new Date()
      payment.receiptNumber =
        `ST-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`

      await payment.save({ session })
      await refreshBookingPayment(booking, session)

      result = {
        status: 200,
        body: {
          message: 'Payment verified successfully.',
          payment,
          booking
        }
      }
    })

    return res.status(result.status).json(result.body)
  } finally {
    await session.endSession()
  }
}))


// REJECT PAYMENT
router.patch('/payments/:id/reject', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid payment ID.' })
  }

  const reason = typeof req.body.reason === 'string'
    ? req.body.reason.trim().slice(0, 1000)
    : 'Payment could not be verified.'

  const session = await mongoose.startSession()
  let result

  try {
    await session.withTransaction(async () => {
      result = null

      const payment = await Payment.findById(req.params.id).session(session)

      if (!payment) {
        result = {
          status: 404,
          body: { message: 'Payment not found.' }
        }
        return
      }

      if (payment.verificationStatus !== 'pending') {
        result = {
          status: 400,
          body: { message: 'This payment has already been reviewed.' }
        }
        return
      }

      payment.verificationStatus = 'rejected'
      payment.status = 'failed'
      payment.verifiedBy = req.admin._id
      payment.verifiedAt = new Date()
      payment.rejectionReason = reason

      await payment.save({ session })

      const booking = await Booking.findById(payment.booking).session(session)

      if (booking) {
        await refreshBookingPayment(booking, session)
      }

      result = {
        status: 200,
        body: {
          message: 'Payment rejected.',
          payment,
          booking
        }
      }
    })

    return res.status(result.status).json(result.body)
  } finally {
    await session.endSession()
  }
}))


// SAFARI PACKAGES
router.get('/packages', asyncRoute(async (_req, res) =>
  res.json(await SafariPackage.find().sort({ createdAt: -1 }))
))

router.post('/packages', asyncRoute(async (req, res) => {
  const data = pickAllowedFields(req.body, [
    'name', 'destination', 'duration', 'priceFrom',
    'description', 'image', 'active'
  ])

  if (!data) {
    return res.status(400).json({ message: 'Invalid package fields.' })
  }

  res.status(201).json(await SafariPackage.create(data))
}))

router.patch('/packages/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid package ID.' })
  }

  const data = pickAllowedFields(req.body, [
    'name', 'destination', 'duration', 'priceFrom',
    'description', 'image', 'active'
  ])

  if (!data) {
    return res.status(400).json({ message: 'Invalid package fields.' })
  }

  const item = await SafariPackage.findByIdAndUpdate(
    req.params.id,
    data,
    { new: true, runValidators: true }
  )

  if (!item) {
    return res.status(404).json({ message: 'Package not found.' })
  }

  res.json(item)
}))

router.delete('/packages/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid package ID.' })
  }

  const item = await SafariPackage.findById(req.params.id)

  if (!item) {
    return res.status(404).json({ message: 'Package not found.' })
  }

  const existingBooking = await Booking.exists({
    safariPackage: item._id
  })

  if (existingBooking) {
    return res.status(409).json({
      message: 'This package is linked to existing bookings and cannot be deleted.'
    })
  }

  await item.deleteOne()

  res.json({ message: 'Package deleted.' })
}))

// DESTINATIONS
router.get('/destinations', asyncRoute(async (_req, res) =>
  res.json(await Destination.find().sort({ name: 1 }))
))

router.post('/destinations', asyncRoute(async (req, res) => {
  const data = pickAllowedFields(req.body, [
    'name', 'description', 'image', 'active'
  ])

  if (!data) {
    return res.status(400).json({ message: 'Invalid destination fields.' })
  }

  res.status(201).json(await Destination.create(data))
}))

router.patch('/destinations/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid destination ID.' })
  }

  const data = pickAllowedFields(req.body, [
    'name', 'description', 'image', 'active'
  ])

  if (!data) {
    return res.status(400).json({ message: 'Invalid destination fields.' })
  }

  const item = await Destination.findByIdAndUpdate(
    req.params.id,
    data,
    { new: true, runValidators: true }
  )

  if (!item) {
    return res.status(404).json({ message: 'Destination not found.' })
  }

  res.json(item)
}))

router.delete('/destinations/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid destination ID.' })
  }

  const item = await Destination.findById(req.params.id)

  if (!item) {
    return res.status(404).json({ message: 'Destination not found.' })
  }

  const existingPackage = await SafariPackage.exists({
    destination: item.name
  })

  if (existingPackage) {
    return res.status(409).json({
      message: 'This destination is used by existing safari packages and cannot be deleted.'
    })
  }

  await item.deleteOne()

  res.json({ message: 'Destination deleted.' })
}))

export default router
