// M1 - Phase 2 - models/Role.js
// Fixed catalogue of system roles. Seeded once via /seeds/seed.js.

const mongoose = require('mongoose')

const roleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    enum: [
      // Platform tier sits above every organization (tenant oversight).
      'Platform Super Admin',
      'Admin', 'CEO', 'Manager', 'HR', 'VP', 'Employee', 'Viewer',
      'Receiving Staff', 'Warehouse Manager', 'Accounts Officer', 'Brand Rep', 'Finance Approver'
    ]
  },
  description: { type: String },
  permissions: [{ type: String }]
}, { timestamps: true })

module.exports = mongoose.model('Role', roleSchema)
