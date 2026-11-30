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
