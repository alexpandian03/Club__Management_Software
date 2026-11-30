import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const idParamSchema = z.object({
  id: z.string().regex(OBJECT_ID_REGEX, 'Invalid ID parameter format')
});

export const createUserSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(100),
  roleId: z.string().regex(OBJECT_ID_REGEX, 'Valid Role ID is required'),
  memberId: z.string().regex(OBJECT_ID_REGEX, 'Invalid Member ID format').optional().nullable()
}).strict();

export const updateUserSchema = z.object({
  roleId: z.string().regex(OBJECT_ID_REGEX, 'Invalid Role ID format').optional(),
  isActive: z.boolean().optional()
}).refine((data) => data.roleId !== undefined || data.isActive !== undefined, {
  message: 'At least one field (roleId or isActive) must be provided for update.'
});

export const listUsersQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  roleId: z.string().regex(OBJECT_ID_REGEX, 'Invalid Role ID format').optional(),
  isActive: z.enum(['true', 'false']).optional(),
  search: z.string().max(100).optional()
});
