import mongoose from 'mongoose'
const destinationSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  active: { type: Boolean, default: true }
}, { timestamps: true })
export default mongoose.model('Destination', destinationSchema)
