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
  packageName: { type: String, required: true },
  destination: { type: String, required: true },
  travelDate: { type: Date, required: true },
  travellers: { type: Number, required: true, min: 1 },
  pricePerPerson: { type: Number, required: true, min: 0 },

  // Itemised quotation
  subtotalAmount: { type: Number, required: true, min: 0 },
  discountRate: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  depositRequired: { type: Number, required: true, min: 0 },
  amountPaid: { type: Number, default: 0, min: 0 },
  balanceDue: { type: Number, required: true, min: 0 },

  // Payment and verification are separate from booking approval
  paymentStatus: {
    type: String,
    enum: ['unpaid', 'pending_verification', 'partially_paid', 'paid'],
    default: 'unpaid'
  },
  approvalStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },

  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null
  },
  approvedAt: { type: Date, default: null },
  approvalNotes: { type: String, default: '', maxlength: 2000 },

  // Retained for compatibility with existing frontend code
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending'
  },

  specialRequests: { type: String, maxlength: 2000, default: '' }
}, { timestamps: true })

bookingSchema.index({ customer: 1, createdAt: -1 })
bookingSchema.index({ approvalStatus: 1, createdAt: -1 })

export default mongoose.model('Booking', bookingSchema)
