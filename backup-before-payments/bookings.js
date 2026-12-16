import { Router } from 'express'
import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import SafariPackage from '../models/SafariPackage.js'

const router = Router()

const asyncRoute = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

// CREATE BOOKING
router.post('/', asyncRoute(async (req, res) => {
  const { safariPackage, travelDate, travellers, specialRequests } = req.body

  if (!mongoose.isValidObjectId(safariPackage)) {
    return res.status(400).json({ message: 'Please select a valid safari package.' })
  }

  const numberOfTravellers = Number(travellers)

  if (!Number.isInteger(numberOfTravellers) || numberOfTravellers < 1 || numberOfTravellers > 50) {
    return res.status(400).json({ message: 'Travellers must be a whole number between 1 and 50.' })
  }

  const date = new Date(travelDate)

  if (!travelDate || Number.isNaN(date.getTime())) {
    return res.status(400).json({ message: 'Please provide a valid travel date.' })
  }

  if (date < new Date(new Date().setHours(0, 0, 0, 0))) {
    return res.status(400).json({ message: 'Travel date cannot be in the past.' })
  }

  if (typeof specialRequests === 'string' && specialRequests.length > 2000) {
    return res.status(400).json({ message: 'Special requests cannot exceed 2000 characters.' })
  }

  const safari = await SafariPackage.findOne({
    _id: safariPackage,
    active: true
  })

  if (!safari) {
    return res.status(404).json({ message: 'Safari package not found or unavailable.' })
  }

  const pricePerPerson = safari.priceFrom
  const totalAmount = pricePerPerson * numberOfTravellers

  const booking = await Booking.create({
    customer: req.customer._id,
    safariPackage: safari._id,
    packageName: safari.name,
    destination: safari.destination,
    travelDate: date,
    travellers: numberOfTravellers,
    pricePerPerson,
    totalAmount,
    specialRequests: specialRequests || ''
  })

  res.status(201).json({
    message: 'Safari booking created successfully.',
    booking
  })
}))

// CUSTOMER BOOKING HISTORY
router.get('/', asyncRoute(async (req, res) => {
  const bookings = await Booking.find({
    customer: req.customer._id
  })
    .populate('safariPackage', 'name destination duration image')
    .sort({ createdAt: -1 })

  res.json({
    count: bookings.length,
    bookings
  })
}))

// VIEW SINGLE BOOKING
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

  res.json({ booking })
}))

// CANCEL PENDING BOOKING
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

  if (booking.status !== 'pending') {
    return res.status(400).json({
      message: 'Only pending bookings can be cancelled.'
    })
  }

  booking.status = 'cancelled'
  await booking.save()

  res.json({
    message: 'Booking cancelled successfully.',
    booking
  })
}))

export default router
