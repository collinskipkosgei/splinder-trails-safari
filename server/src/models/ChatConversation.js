import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true,
    maxlength: 4000
  }
}, { timestamps: true })

const conversationSchema = new mongoose.Schema({
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    default: null
  },
  sessionId: {
    type: String,
    default: null
  },
  messages: {
    type: [messageSchema],
    default: []
  }
}, { timestamps: true })

conversationSchema.index({ customer: 1, updatedAt: -1 })
conversationSchema.index({ sessionId: 1, updatedAt: -1 })

export default mongoose.model('ChatConversation', conversationSchema)
