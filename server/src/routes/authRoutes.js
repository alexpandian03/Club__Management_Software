import express from 'express';
import {
  handleLogin,
  handleRefresh,
  handleLogout,
  handleGetMe,
  handleChangePassword,
  handleResetPassword,
  handleForgotPassword,
  handleValidateResetToken,
  handleResetPasswordWithToken
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  loginLimiter,
  forgotPasswordIpLimiter,
  forgotPasswordEmailLimiter
} from '../middleware/rateLimiter.js';
import {
  loginSchema,
  changePasswordSchema,
  resetPasswordSchema,
  forgotPasswordSchema,
  validateResetTokenSchema,
  resetPasswordWithTokenSchema
} from '../validators/authValidators.js';

const router = express.Router();

// Public auth endpoints
router.post('/login', loginLimiter, validate(loginSchema), handleLogin);
router.post('/refresh', handleRefresh);
router.post(
  '/forgot-password',
  forgotPasswordIpLimiter,
  forgotPasswordEmailLimiter,
  validate(forgotPasswordSchema),
  handleForgotPassword
);
router.post(
  '/validate-reset-token',
  validate(validateResetTokenSchema),
  handleValidateResetToken
);
router.post(
  '/reset-password-with-token',
  validate(resetPasswordWithTokenSchema),
  handleResetPasswordWithToken
);

// Authenticated auth endpoints (exempt from mustChangePassword gate)
router.post('/logout', authenticate, handleLogout);
router.get('/me', authenticate, handleGetMe);
router.post('/change-password', authenticate, validate(changePasswordSchema), handleChangePassword);

// Administrative reset endpoint (requires users:manage and passes through mustChangePassword gate)
router.post(
  '/reset-password',
  authenticate,
  mustChangePasswordGate,
  requirePermission('users:manage'),
  validate(resetPasswordSchema),
  handleResetPassword
);

export default router;
