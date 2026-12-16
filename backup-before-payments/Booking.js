import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema({
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  safariPackage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SafariPackage',
    required: true
  },
  packageName: {
    type: String,
    required: true
  },
  destination: {
    type: String,
    required: true
  },
  travelDate: {
    type: Date,
    required: true
  },
  travellers: {
    type: Number,
    required: true,
    min: 1
  },
  pricePerPerson: {
    type: Number,
    required: true,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending'
  },
  specialRequests: {
    type: String,
    maxlength: 2000,
    default: ''
  }
}, { timestamps: true })

bookingSchema.index({ customer: 1, createdAt: -1 })

export default mongoose.model('Booking', bookingSchema)
