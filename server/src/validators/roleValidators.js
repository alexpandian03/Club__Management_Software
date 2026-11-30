import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const roleIdParamSchema = z.object({
  id: z.string().regex(OBJECT_ID_REGEX, 'Invalid Role ID format')
});

export const updateRoleSchema = z.object({
  permissions: z.array(z.string().min(1, 'Permission string cannot be empty')).min(1, 'At least one permission must be specified')
});
