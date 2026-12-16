import { Router } from 'express'
import Enquiry from '../models/Enquiry.js'

const router = Router()

const asyncRoute = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

router.get('/', asyncRoute(async (req, res) => {
  const enquiries = await Enquiry.find({
    email: req.customer.email
  })
    .select('_id name email phone safari travelDate travellers message safariPlan status replies createdAt updatedAt')
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean()

  res.json({ enquiries })
}))

export default router
