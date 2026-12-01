const GoogleStrategy = require('passport-google-oauth20').Strategy
const User = require('../models/User')
const { grantSignupCredits } = require('../services/signupBonus')
const { emailQuery } = require('../utils/email')

module.exports = function (passport) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: '/api/auth/google/callback',
        proxy: true,
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase()
          if (!email) return done(null, false)

          let user = await User.findOne(emailQuery(email))
          if (!user) {
            user = await User.create({
              email,
              password: null,
              credits: 0,
              googleId: profile.id,
              name: profile.displayName || '',
              avatar: profile.photos?.[0]?.value || '',
              registrationIp: req.ip
            })
            await grantSignupCredits(user, req.ip)
          } else if (!user.googleId) {
            user.googleId = profile.id
            await user.save()
          }
          return done(null, user)
        } catch (err) {
          return done(err, null)
        }
      }
    )
  )
}
