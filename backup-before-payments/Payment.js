import mongoose from 'mongoose'

const paymentSchema = new mongoose.Schema({
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    required: true
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  method: {
    type: String,
    enum: ['mpesa', 'card', 'bank', 'cash', 'other'],
    default: 'mpesa'
  },
  transactionReference: {
    type: String,
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  paidAt: {
    type: Date,
    default: null
  }
}, { timestamps: true })

paymentSchema.index({ booking: 1 })
paymentSchema.index({ customer: 1, createdAt: -1 })

export default mongoose.model('Payment', paymentSchema)
