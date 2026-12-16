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
    min: 1
  },
  method: {
    type: String,
    enum: ['mpesa', 'card', 'bank', 'cash', 'other'],
    default: 'mpesa'
  },
  transactionReference: {
    type: String,
    trim: true,
    uppercase: true,
    default: ''
  },

  // Payment processing status
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },

  // Admin verification status
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  },

  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null
  },
  verifiedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: '', maxlength: 1000 },
  receiptNumber: { type: String, unique: true, sparse: true },

  paidAt: { type: Date, default: null }
}, { timestamps: true })

paymentSchema.index({ booking: 1, createdAt: -1 })
paymentSchema.index({ customer: 1, createdAt: -1 })

// Prevent the same non-empty transaction reference being submitted twice.
paymentSchema.index(
  { transactionReference: 1 },
  {
    unique: true,
    partialFilterExpression: {
      transactionReference: { $type: 'string', $gt: '' }
    }
  }
)

export default mongoose.model('Payment', paymentSchema)
