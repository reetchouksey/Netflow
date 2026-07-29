// Maintenance - seeds/seedPlatformAdmin.js
// Creates (or refreshes) the Platform Super Admin role + a login account so the
// platform area (/dashboard, /platform/organizations, /platform/plans,
// /platform/billing) can be accessed. Idempotent — safe to re-run; it upserts
// the role and resets the account's password to the value below each run.
//
// Run with:  node seeds/seedPlatformAdmin.js   (from /server)
//
// Credentials created:
//   email:    platform@netflow.com
//   password: Platform@12345

require('dotenv').config()

const mongoose = require('mongoose')
const dns = require('dns')

// Match the other seeders: force public resolvers so mongodb+srv:// works even
// when the local OS resolver refuses SRV queries. Harmless for localhost URIs.
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4'])

const Role = require('../models/Role')
const User = require('../models/User')

const ROLE_NAME = 'Platform Super Admin'
const EMAIL = 'platform@netflow.com'
const PASSWORD = 'Platform@12345'

const run = async () => {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set. Create server/.env first.')
    process.exit(1)
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 15000,
      family: 4,
    })
    console.log(`Connected: ${mongoose.connection.host}/${mongoose.connection.name}`)
    console.log('')

    const role = await Role.findOneAndUpdate(
      { name: ROLE_NAME },
      {
        $set: {
          description:
            'Platform-level administrator. Oversees organizations (tenants) across NetFlow.',
          permissions: ['*'],
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    )
    console.log(`${ROLE_NAME} role ready (${role._id}).`)

    // Assigning `password` and calling save() triggers the User model's bcrypt
    // pre-save hook, so we never write a plaintext password.
    const email = EMAIL.toLowerCase().trim()
    let user = await User.findOne({ email })
    if (!user) {
      user = new User({
        name: ROLE_NAME,
        email,
        password: PASSWORD,
        department: 'IT',
        role: role._id,
        isActive: true,
      })
      await user.save()
      console.log(`Created platform account: ${email}`)
    } else {
      user.name = ROLE_NAME
      user.role = role._id
      user.isActive = true
      user.password = PASSWORD // re-hashed by the pre-save hook
      await user.save()
      console.log(`Updated existing account and reset password: ${email}`)
    }

    console.log('')
    console.log('Done. Log in with:')
    console.log(`  email:    ${EMAIL}`)
    console.log(`  password: ${PASSWORD}`)
  } catch (err) {
    console.error('seedPlatformAdmin failed:', err.message || err)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect()
  }
}

run()
