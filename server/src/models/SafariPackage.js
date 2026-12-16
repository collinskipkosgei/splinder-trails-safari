import mongoose from 'mongoose'
const packageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  destination: { type: String, required: true, trim: true },
  duration: { type: String, required: true, trim: true },
  priceFrom: { type: Number, required: true, min: 0 },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  active: { type: Boolean, default: true }
}, { timestamps: true })
export default mongoose.model('SafariPackage', packageSchema)
