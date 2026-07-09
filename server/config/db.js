// Shared - Phase 2 - config/db.js
// Single MongoDB connection used by every route, model, and job.
//
// In development, if the configured MONGODB_URI can't be reached (e.g. no
// local Mongo running and no Atlas string yet), we transparently spin up an
// in-memory MongoDB so the app is fully usable for local/demo work. This
// fallback NEVER runs in production.

const mongoose = require('mongoose')
const dns = require('dns')

// Force public DNS resolvers so mongodb+srv:// SRV lookups work even when the
// local OS resolver refuses SRV queries (common on Windows / behind corporate DNS).
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4'])

// Exposed so callers (server.js) can tell whether we fell back to the in-memory
// dev database and should therefore run the dev bootstrap (roles + admin).
let usingMemoryServer = false
const isMemoryServer = () => usingMemoryServer

const connectMemory = async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server')
  const mem = await MongoMemoryServer.create({ instance: { dbName: 'netflow' } })
  const uri = mem.getUri()
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 })
  usingMemoryServer = true
  console.log(`MongoDB (in-memory dev) connected: ${conn.connection.name}`)
  console.log('   ⚠  Data is temporary and resets when the server restarts.')
  return conn
}

const connectDB = async () => {
  const uri = process.env.MONGODB_URI
  const isProd = process.env.NODE_ENV === 'production'

  // Explicit opt-in to the in-memory dev DB.
  if (!isProd && (process.env.USE_MEMORY_DB === 'true' || !uri)) {
    return connectMemory()
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 15000,
      family: 4
    })
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`)
    return conn
  } catch (err) {
    console.error('MongoDB connection error:', err.message)
    if (!isProd) {
      console.warn('Falling back to an in-memory dev database…')
      try {
        return await connectMemory()
      } catch (memErr) {
        console.error('In-memory database failed to start:', memErr.message)
        process.exit(1)
      }
    }
    process.exit(1)
  }
}

module.exports = connectDB
module.exports.isMemoryServer = isMemoryServer
