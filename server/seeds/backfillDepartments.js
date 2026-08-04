// Maintenance - seeds/backfillDepartments.js
// One-time migration to make department-scoped RBAC work: normalizes the
// `department` on every Workflow and Form to one of the six core departments
// (matching the User.department enum), backfilling missing values from the
// record's creator.
//
// Run with:  node seeds/backfillDepartments.js   (from /server)
//
// Idempotent — safe to re-run.
//   • HR / Finance / IT / Operations / Sales / Legal  → kept as-is
//   • Warehouse → Operations, Accounts → Finance       (legacy aliases)
//   • Company-wide → kept (org-wide; only Admins manage these)
//   • null / '' / 'General' / unknown → creator's department, else 'Operations'

require('dotenv').config()

const mongoose = require('mongoose')
const dns = require('dns')

dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4'])

const Workflow = require('../models/Workflow')
const Form = require('../models/Form')
require('../models/User') // ensure User schema is registered for populate
require('../models/Role')

const CORE = ['HR', 'Finance', 'IT', 'Operations', 'Sales', 'Legal']
const ALIASES = { Warehouse: 'Operations', Accounts: 'Finance' }
const FALLBACK = 'Operations'

function normalize(dept, creatorDept) {
  const d = (dept || '').trim()
  if (CORE.includes(d)) return d
  if (ALIASES[d]) return ALIASES[d]
  if (d === 'Company-wide') return d // org-wide forms stay admin-managed
  if (creatorDept && CORE.includes(creatorDept)) return creatorDept
  return FALLBACK
}

async function backfill(Model, label) {
  const docs = await Model.find({}).populate('createdBy', 'department').lean()
  let changed = 0
  for (const doc of docs) {
    const next = normalize(doc.department, doc.createdBy?.department)
    if (next !== doc.department) {
      await Model.updateOne({ _id: doc._id }, { $set: { department: next } })
      changed += 1
    }
  }
  console.log(`${label}: ${docs.length} scanned, ${changed} updated.`)
}

const run = async () => {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set. Create server/.env first.')
    process.exit(1)
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000, family: 4 })
    console.log(`Connected: ${mongoose.connection.host}/${mongoose.connection.name}`)
    console.log('')
    await backfill(Workflow, 'Workflows')
    await backfill(Form, 'Forms')
    console.log('')
    console.log('Done. Department values normalized for RBAC scoping.')
  } catch (err) {
    console.error('backfillDepartments failed:', err.message || err)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect()
  }
}

run()
