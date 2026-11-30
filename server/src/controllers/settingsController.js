import { getClub, updateClubSettings } from '../dal/services/clubService.js';
import { getEmailSettingsStatus, triggerTestEmail } from '../dal/services/emailSettingsService.js';
import { runDueAndExpiryReminders } from '../services/reminderService.js';

export const handleGetSettings = async (req, res, next) => {
  try {
    const settings = await getClub();
    return res.status(200).json({
      success: true,
      data: settings
    });
  } catch (err) {
    next(err);
  }
};

export const handleUpdateSettings = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const updated = await updateClubSettings(req.body, userId);
    return res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

export const handleGetEmailStatus = async (req, res, next) => {
  try {
    const data = await getEmailSettingsStatus();
    return res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const handleSendTestEmail = async (req, res, next) => {
  try {
    const data = await triggerTestEmail(req.user);
    return res.status(200).json({
      success: true,
      message: 'Test email has been queued for delivery to your account address.',
      data
    });
  } catch (err) {
    next(err);
  }
};

export const handleRunReminders = async (req, res, next) => {
  try {
    const roleName = req.user?.roleId?.name;
    if (!['Super Admin', 'Accounts Manager'].includes(roleName)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only Super Admin or Accounts Manager can run reminders.'
        }
      });
    }

    const dryRun = req.body?.dryRun !== false;
    const data = await runDueAndExpiryReminders({
      dryRun,
      triggeredByUserId: req.user?._id || req.user?.userId,
      source: 'manual'
    });

    return res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};
