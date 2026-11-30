import {
  getUsers,
  getUserProfile,
  createAdminUser,
  updateAdminUser,
  unlockUserAccount
} from '../dal/services/userService.js';

export const handleListUsers = async (req, res, next) => {
  try {
    const result = await getUsers(req.query);
    return res.status(200).json({
      success: true,
      data: result.users,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};

export const handleGetUser = async (req, res, next) => {
  try {
    const user = await getUserProfile(req.params.id);
    return res.status(200).json({
      success: true,
      data: user
    });
  } catch (err) {
    next(err);
  }
};

export const handleCreateUser = async (req, res, next) => {
  try {
    const newUser = await createAdminUser(req.body);
    return res.status(201).json({
      success: true,
      data: newUser
    });
  } catch (err) {
    next(err);
  }
};

export const handleUpdateUser = async (req, res, next) => {
  try {
    const updated = await updateAdminUser(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

export const handleUnlockUser = async (req, res, next) => {
  try {
    await unlockUserAccount(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Account unlocked successfully. Failed attempt counters cleared.'
    });
  } catch (err) {
    next(err);
  }
};
