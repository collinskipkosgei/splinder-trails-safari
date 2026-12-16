import jwt from 'jsonwebtoken'
import Customer from '../models/Customer.js'

export async function requireCustomer(req, res, next) {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Authentication required. Please sign in.'
      })
    }

    const token = authHeader.slice(7).trim()

    if (!token) {
      return res.status(401).json({
        message: 'Authentication token is missing.'
      })
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not configured.')
      return res.status(500).json({
        message: 'Authentication service is not configured.'
      })
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256']
    })

    if (payload.role !== 'customer' || !payload.sub) {
      return res.status(403).json({
        message: 'Customer access only.'
      })
    }

    const customer = await Customer.findById(payload.sub)
      .select('_id name email phone role')

    if (!customer || customer.role !== 'customer') {
      return res.status(403).json({
        message: 'Customer account is not authorized.'
      })
    }

    req.customer = customer
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' ||
        error.name === 'TokenExpiredError' ||
        error.name === 'NotBeforeError') {
      return res.status(401).json({
        message: 'Your session is invalid or has expired. Please sign in again.'
      })
    }

    return next(error)
  }
}
