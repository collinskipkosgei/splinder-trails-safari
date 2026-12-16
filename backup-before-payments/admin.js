import { Router } from 'express'
import Enquiry from '../models/Enquiry.js'
import SafariPackage from '../models/SafariPackage.js'
import Destination from '../models/Destination.js'
const router = Router()
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

router.get('/stats', asyncRoute(async (_req, res) => {
  const [total, newCount, confirmed, packages] = await Promise.all([
    Enquiry.countDocuments(), Enquiry.countDocuments({ status: 'new' }),
    Enquiry.countDocuments({ status: 'confirmed' }), SafariPackage.countDocuments({ active: true })
  ])
  res.json({ totalEnquiries: total, newEnquiries: newCount, confirmedBookings: confirmed, activePackages: packages })
}))
router.get('/enquiries', asyncRoute(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  res.json(await Enquiry.find(filter).sort({ createdAt: -1 }).limit(300))
}))
router.patch('/enquiries/:id', asyncRoute(async (req, res) => {
  const allowed = ['new', 'contacted', 'quoted', 'confirmed', 'closed']
  if (req.body.status && !allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid enquiry status.' })
  const enquiry = await Enquiry.findByIdAndUpdate(req.params.id, {
    ...(req.body.status ? { status: req.body.status } : {}),
    ...(typeof req.body.adminNotes === 'string' ? { adminNotes: req.body.adminNotes } : {})
  }, { new: true, runValidators: true })
  if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' })
  res.json(enquiry)
}))
router.get('/packages', asyncRoute(async (_req, res) => res.json(await SafariPackage.find().sort({ createdAt: -1 }))))
router.post('/packages', asyncRoute(async (req, res) => res.status(201).json(await SafariPackage.create(req.body))))
router.patch('/packages/:id', asyncRoute(async (req, res) => {
  const item = await SafariPackage.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!item) return res.status(404).json({ message: 'Package not found.' })
  res.json(item)
}))
router.delete('/packages/:id', asyncRoute(async (req, res) => {
  const item = await SafariPackage.findByIdAndDelete(req.params.id)
  if (!item) return res.status(404).json({ message: 'Package not found.' })
  res.json({ message: 'Package deleted.' })
}))
router.get('/destinations', asyncRoute(async (_req, res) => res.json(await Destination.find().sort({ name: 1 }))))
router.post('/destinations', asyncRoute(async (req, res) => res.status(201).json(await Destination.create(req.body))))
router.patch('/destinations/:id', asyncRoute(async (req, res) => {
  const item = await Destination.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!item) return res.status(404).json({ message: 'Destination not found.' })
  res.json(item)
}))
router.delete('/destinations/:id', asyncRoute(async (req, res) => {
  const item = await Destination.findByIdAndDelete(req.params.id)
  if (!item) return res.status(404).json({ message: 'Destination not found.' })
  res.json({ message: 'Destination deleted.' })
}))
export default router
