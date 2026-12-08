// Доступ к /api/admin: сначала JWT (401), затем почта пользователя из ADMIN_EMAILS (иначе 403).
// Решение принимается только здесь, по записи в базе, а не по полю isAdmin с фронтенда.
const auth = require('./auth')
const User = require('../models/User')
const { isAdminEmail } = require('../config/admin')

module.exports = [auth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('email').lean()
    if (!user || !isAdminEmail(user.email)) return res.status(403).json({ error: 'Нет доступа', code: 'forbidden' })
    req.adminEmail = user.email
    next()
  } catch (err) {
    next(err)
  }
}]
