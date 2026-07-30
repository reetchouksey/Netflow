// M3 - Phase 2 - utils/createNotification.js
// Fire-and-forget notification writer. NEVER throws — notification failure
// must not break the action that triggered it.

const Notification = require('../models/Notification')
const User = require('../models/User')

const createNotification = async ({
  userId,
  title,
  message,
  type,
  taskId,
  triggeredBy
}) => {
  try {
    if (!userId) return null

    // Honour the recipient's channel preference. Only an explicit false opts
    // out — a missing preference means the account predates the setting.
    const recipient = await User.findById(userId).select('notificationPreferences').lean()
    if (recipient?.notificationPreferences?.inApp === false) return null

    return await Notification.create({
      userId,
      title,
      message,
      type,
      taskId,
      triggeredBy
    })
  } catch (err) {
    console.error('createNotification error:', err.message)
    return null
  }
}

module.exports = { createNotification }
