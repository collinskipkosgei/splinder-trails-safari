import mongoose from 'mongoose'

const enquirySchema = new mongoose.Schema({
  submissionId: { type: String, trim: true, select: false },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
  phone: { type: String, trim: true, maxlength: 40 },
  safari: { type: String, required: true, trim: true, maxlength: 160 },
  travelDate: { type: Date, default: null },
  travellers: { type: String, default: 'Not specified' },
  message: { type: String, trim: true, maxlength: 2000 },
  safariPlan: { type: mongoose.Schema.Types.Mixed, default: null },
  adminItinerary: { type: mongoose.Schema.Types.Mixed, default: null },
  itineraryStatus: { type: String, enum: ['not_started', 'draft', 'sent', 'accepted'], default: 'not_started' },
  status: {
    type: String,
    enum: ['new', 'contacted', 'quoted', 'confirmed', 'closed'],
    default: 'new'
  },
  adminNotes: { type: String, maxlength: 2000, default: '' },
  guestAccessTokenHash: { type: String, select: false },
  guestAccessExpiresAt: { type: Date, default: null },
  guestAccessRevokedAt: { type: Date, default: null },
  replies: [{
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    senderName: { type: String, default: 'Splinder Safaris Team' },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true })

enquirySchema.index({ createdAt: -1 })
enquirySchema.index({ submissionId: 1 }, { unique: true, sparse: true })
enquirySchema.index({ guestAccessTokenHash: 1 }, { unique: true, sparse: true })
export default mongoose.model('Enquiry', enquirySchema)
