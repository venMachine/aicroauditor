// Бесплатные кредиты при регистрации.
// FREE_CREDITS_ON_SIGNUP (по умолчанию 1, 0 — отключить),
// FREE_SIGNUPS_PER_IP_PER_DAY (по умолчанию 3) — защита от массовой регистрации ради бесплатных аудитов.
const User = require('../models/User')
const { intEnv } = require('../config/env')
const logger = require('../utils/logger')

async function grantSignupCredits(user, ip) {
  const credits = intEnv('FREE_CREDITS_ON_SIGNUP', 1)
  if (credits <= 0) return 0

  const perIp = intEnv('FREE_SIGNUPS_PER_IP_PER_DAY', 3)
  if (ip) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const sameIp = await User.countDocuments({ registrationIp: ip, createdAt: { $gte: since } })
    // sameIp включает только что созданного пользователя
    if (sameIp > perIp) {
      logger.warn(`Бесплатный кредит не выдан: лимит регистраций с IP ${ip}`)
      return 0
    }
  }

  await User.updateOne({ _id: user._id }, { $inc: { credits, freeCreditsLeft: credits } })
  user.credits = (user.credits || 0) + credits
  user.freeCreditsLeft = (user.freeCreditsLeft || 0) + credits
  return credits
}

module.exports = { grantSignupCredits }
