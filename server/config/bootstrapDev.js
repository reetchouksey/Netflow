// config/bootstrapDev.js
// Ensures the core roles exist and creates a default Admin login when the
// database has no users yet. Runs automatically in development (and always
// when using the in-memory dev database) so you can log in immediately.

const Role = require('../models/Role')
const User = require('../models/User')

const ROLES = [
  { name: 'Admin',    description: 'Full system access.',        permissions: ['*'] },
  { name: 'CEO',      description: 'Top approval authority.',    permissions: ['forms:read', 'forms:write', 'workflows:read', 'workflows:write', 'tasks:read', 'tasks:approve', 'users:read', 'analytics:read'] },
  { name: 'VP',       description: 'Senior approver.',           permissions: ['forms:read', 'forms:write', 'workflows:read', 'workflows:write', 'tasks:read', 'tasks:approve', 'analytics:read'] },
  { name: 'Manager',  description: 'Builds and approves.',       permissions: ['forms:read', 'forms:write', 'workflows:read', 'workflows:write', 'tasks:read', 'tasks:approve', 'analytics:read'] },
  { name: 'HR',       description: 'People processes.',          permissions: ['forms:read', 'forms:write', 'workflows:read', 'workflows:write', 'tasks:read', 'tasks:approve', 'users:read', 'analytics:read'] },
  { name: 'Employee', description: 'Submits and acts on tasks.', permissions: ['forms:read', 'forms:submit', 'tasks:read', 'tasks:act'] },
  { name: 'Viewer',   description: 'Read-only.',                 permissions: ['forms:read', 'tasks:read'] },
]

const DEFAULT_ADMIN = {
  name: 'NetFlow Admin',
  email: (process.env.SEED_ADMIN_EMAIL || 'admin@netflow.com').toLowerCase(),
  password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  department: 'IT',
}

async function ensureRoles() {
  for (const r of ROLES) {
    await Role.findOneAndUpdate(
      { name: r.name },
      { $set: { description: r.description, permissions: r.permissions } },
      { upsert: true, setDefaultsOnInsert: true }
    )
  }
}

async function ensureAdmin() {
  const userCount = await User.countDocuments({})
  if (userCount > 0) return null

  const adminRole = await Role.findOne({ name: 'Admin' })
  if (!adminRole) return null

  const admin = new User({
    name: DEFAULT_ADMIN.name,
    email: DEFAULT_ADMIN.email,
    password: DEFAULT_ADMIN.password,
    department: DEFAULT_ADMIN.department,
    role: adminRole._id,
  })
  await admin.save()
  return DEFAULT_ADMIN
}

async function bootstrapDev() {
  try {
    await ensureRoles()
    const created = await ensureAdmin()
    if (created) {
      console.log('──────────────────────────────────────────────')
      console.log(' Default admin login created:')
      console.log(`   Email:    ${created.email}`)
      console.log(`   Password: ${created.password}`)
      console.log('──────────────────────────────────────────────')
    }
  } catch (err) {
    console.error('Dev bootstrap failed:', err.message)
  }
}

module.exports = bootstrapDev
