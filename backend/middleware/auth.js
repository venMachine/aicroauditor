const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')

module.exports = (req, res, next) => {
  const header = req.headers.authorization || ''
  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Unauthorized', code: 'unauthorized' })

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    if (!mongoose.isValidObjectId(decoded.userId)) throw new Error('bad payload')
    req.userId = decoded.userId
    next()
  } catch {
    res.status(401).json({ error: 'Сессия истекла, войдите заново', code: 'invalid_token' })
  }
}
