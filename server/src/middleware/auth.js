import jwt from 'jsonwebtoken'
import Admin from '../models/Admin.js'

export async function requireAdmin(req, res, next) {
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

    if (payload.role !== 'admin' || !payload.sub) {
      return res.status(403).json({
        message: 'Administrator access only.'
      })
    }

    const admin = await Admin.findById(payload.sub)
      .select('_id name email role')

    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({
        message: 'Administrator account is not authorized.'
      })
    }

    req.admin = admin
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
