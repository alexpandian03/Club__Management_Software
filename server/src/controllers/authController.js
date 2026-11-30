import {
  loginUser,
  rotateRefreshToken,
  logoutUser,
  changePassword,
  resetUserPassword,
  requestPasswordReset,
  validateResetToken,
  resetPasswordWithToken
} from '../dal/services/authService.js';
import { getRolePermissions } from '../dal/services/roleService.js';
import { getRefreshTokenCookieOptions, getClearCookieOptions } from '../utils/tokenHelper.js';

export const handleLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { accessToken, refreshToken, user } = await loginUser({ email, password });

    res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        user
      }
    });
  } catch (err) {
    next(err);
  }
};

export const handleRefresh = async (req, res, next) => {
  try {
    const oldRefreshToken = req.cookies?.refreshToken;
    const userAgent = req.headers['user-agent'] || '';
    const { accessToken, refreshToken } = await rotateRefreshToken(oldRefreshToken, { userAgent });

    if (refreshToken) {
      res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());
    }

    return res.status(200).json({
      success: true,
      data: {
        accessToken
      }
    });
  } catch (err) {
    next(err);
  }
};

export const handleLogout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken;
    await logoutUser(refreshToken);

    res.clearCookie('refreshToken', getClearCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  } catch (err) {
    next(err);
  }
};

export const handleGetMe = async (req, res, next) => {
  try {
    const user = req.user;
    const roleId = user.roleId?._id || user.roleId;
    const permissions = await getRolePermissions(roleId);

    return res.status(200).json({
      success: true,
      data: {
        user: {
          _id: user._id,
          email: user.email,
          role: user.roleId?.name || '',
          permissions,
          mustChangePassword: user.mustChangePassword
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

export const handleChangePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const { accessToken, refreshToken } = await changePassword({
      userId: req.user._id,
      currentPassword,
      newPassword
    });

    res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully. All other active sessions revoked.',
      data: {
        accessToken
      }
    });
  } catch (err) {
    next(err);
  }
};

export const handleResetPassword = async (req, res, next) => {
  try {
    const { userId, password, temporaryPassword, newPassword } = req.body;
    await resetUserPassword({
      targetUserId: userId,
      password,
      temporaryPassword,
      newPassword
    });

    return res.status(200).json({
      success: true,
      message: 'Password reset. User sessions revoked.'
    });
  } catch (err) {
    next(err);
  }
};

export const handleForgotPassword = async (req, res, next) => {
  try {
    await requestPasswordReset(req.body.email);

    return res.status(200).json({
      success: true,
      message: 'Password reset link sent. It expires in 30 minutes.'
    });
  } catch (err) {
    next(err);
  }
};

export const handleValidateResetToken = async (req, res, next) => {
  try {
    const result = await validateResetToken(req.body.token);

    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

export const handleResetPasswordWithToken = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    await resetPasswordWithToken({ token, newPassword });

    return res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.'
    });
  } catch (err) {
    next(err);
  }
};
