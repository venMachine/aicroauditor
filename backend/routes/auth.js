const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const passport = require('passport')
const User = require('../models/User')
const auth = require('../middleware/auth')
const { grantSignupCredits } = require('../services/signupBonus')
const logger = require('../utils/logger')
const { emailQuery } = require('../utils/email')
const { isAdminEmail } = require('../config/admin')

const router = express.Router()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const findByEmail = email => User.findOne(emailQuery(email))

const signToken = userId => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' })
// Что видит пользователь о себе. Пароль, хеш, IP и googleId не отдаются.
const publicUser = u => ({
  id: u._id,
  _id: u._id,
  email: u.email,
  credits: u.credits,
  freeCreditsLeft: u.freeCreditsLeft || 0,
  name: u.name,
  avatar: u.avatar,
  createdAt: u.createdAt,
  marketingConsent: !!u.marketingConsent && !u.unsubscribedAt,
  isAdmin: isAdminEmail(u.email)
})

function readCredentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  return { email, password }
}

// ===== РЕГИСТРАЦИЯ (EMAIL/PASSWORD) =====
router.post('/register', async (req, res) => {
  try {
    const { email, password } = readCredentials(req.body)
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Некорректный email', code: 'invalid_email' })
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Пароль должен быть от 8 до 128 символов', code: 'weak_password' })
    }

    const existing = await findByEmail(email)
    if (existing) return res.status(400).json({ error: 'Этот email уже зарегистрирован', code: 'email_exists' })

    const hashed = await bcrypt.hash(password, 10)
    // Согласие на рассылку — только явная галочка (true), по умолчанию выключено
    const consent = req.body?.marketingConsent === true
    const user = await User.create({ email, password: hashed, registrationIp: req.ip, marketingConsent: consent, marketingConsentAt: consent ? new Date() : null })
    await grantSignupCredits(user, req.ip)

    res.json({ token: signToken(user._id), user: publicUser(user) })
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ error: 'Этот email уже зарегистрирован', code: 'email_exists' })
    logger.error('Ошибка регистрации:', err.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== ЛОГИН (EMAIL/PASSWORD) =====
router.post('/login', async (req, res) => {
  try {
    const { email, password } = readCredentials(req.body)
    if (!email || !password) return res.status(400).json({ error: 'Неверный email или пароль', code: 'invalid_credentials' })

    const user = await findByEmail(email)
    // У пользователей Google пароля нет (или в старых записях лежит не bcrypt-хэш)
    const hasHash = typeof user?.password === 'string' && user.password.startsWith('$2')
    const match = hasHash ? await bcrypt.compare(password, user.password) : false
    if (!match) {
      const code = user && !hasHash && user.googleId ? 'use_google' : 'invalid_credentials'
      const error = code === 'use_google' ? 'Этот аккаунт создан через Google — войдите через Google' : 'Неверный email или пароль'
      return res.status(400).json({ error, code })
    }

    res.json({ token: signToken(user._id), user: publicUser(user) })
  } catch (err) {
    logger.error('Ошибка входа:', err.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== GOOGLE AUTH =====
const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

router.get('/google', (req, res, next) => {
  if (!googleEnabled()) return res.redirect(`${process.env.FRONTEND_URL}/login?error=google_auth_failed`)
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })(req, res, next)
})

router.get('/google/callback', (req, res, next) => {
  if (!googleEnabled()) return res.redirect(`${process.env.FRONTEND_URL}/login?error=google_auth_failed`)
  passport.authenticate('google', { session: false }, (err, user, info) => {
    if (err || !user) {
      if (err) logger.error('Ошибка Google OAuth:', err.message)
      return res.redirect(`${process.env.FRONTEND_URL}/login?error=google_auth_failed`)
    }
    // Токен передаём во фрагменте (#), чтобы он не попадал в логи сервера, Referer и аналитику
    const isNew = info?.isNew ? '&new=1' : ''
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback#token=${encodeURIComponent(signToken(user._id))}${isNew}`)
  })(req, res, next)
})

// ===== ПРОФИЛЬ =====
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).lean()
    if (!user) return res.status(401).json({ error: 'Unauthorized' })
    res.json(publicUser(user))
  } catch (err) {
    logger.error('Ошибка профиля:', err.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== СОГЛАСИЕ НА РАССЫЛКУ (переключатель в кабинете) =====
router.patch('/consent', auth, async (req, res) => {
  if (typeof req.body?.marketingConsent !== 'boolean') return res.status(400).json({ error: 'Некорректное значение', code: 'bad_input' })
  try {
    const on = req.body.marketingConsent
    const user = await User.findByIdAndUpdate(
      req.userId,
      on ? { $set: { marketingConsent: true, marketingConsentAt: new Date(), unsubscribedAt: null } } : { $set: { marketingConsent: false } },
      { new: true }
    ).lean()
    if (!user) return res.status(401).json({ error: 'Unauthorized' })
    res.json({ marketingConsent: !!user.marketingConsent && !user.unsubscribedAt })
  } catch (err) {
    logger.error('Ошибка согласия на рассылку:', err.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

module.exports = router
