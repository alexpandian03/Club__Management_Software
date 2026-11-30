import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const loginSchema = z.object({
  email: z.string().trim().email('A valid email address is required'),
  password: z.string().min(1, 'Password is required')
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long').max(100)
});

export const resetPasswordSchema = z.object({
  userId: z.string().regex(OBJECT_ID_REGEX, 'Invalid User ID format'),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(100).optional(),
  newPassword: z.string().min(8, 'Password must be at least 8 characters long').max(100).optional(),
  temporaryPassword: z.string().min(8, 'Password must be at least 8 characters long').max(100).optional()
}).refine((data) => Boolean(data.password || data.newPassword || data.temporaryPassword), {
  message: 'Password is required and must be at least 8 characters long'
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('A valid email address is required')
});

export const validateResetTokenSchema = z.object({
  token: z.string().trim().min(10, 'Invalid or missing reset token')
});

export const resetPasswordWithTokenSchema = z.object({
  token: z.string().trim().min(10, 'Invalid or missing reset token'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(100, 'Password cannot exceed 100 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character')
});
