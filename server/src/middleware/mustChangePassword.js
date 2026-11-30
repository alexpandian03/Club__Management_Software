/**
 * Mandatory Password Change Gate
 * While mustChangePassword === true, all protected endpoints except
 * change-password, logout, and me return HTTP 403 PASSWORD_CHANGE_REQUIRED.
 */
export const mustChangePasswordGate = (req, res, next) => {
  if (req.user && req.user.mustChangePassword) {
    const rawUrl = req.originalUrl || req.url || '';
    const cleanPath = rawUrl.split('?')[0].replace(/\/+$/, '');

    // Allowable endpoints during forced password reset
    const isExempt =
      cleanPath.endsWith('/auth/change-password') ||
      cleanPath.endsWith('/auth/logout') ||
      cleanPath.endsWith('/auth/me');

    if (!isExempt) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'PASSWORD_CHANGE_REQUIRED',
          message: 'Password change is required before accessing other resources.'
        }
      });
    }
  }

  next();
};
