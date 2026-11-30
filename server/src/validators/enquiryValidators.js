import { z } from 'zod';
import mongoose from 'mongoose';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const enquiryIdParamSchema = z.object({
  id: objectIdSchema
});

export const updateEnquiryStatusBodySchema = z.object({
  status: z.enum(['New', 'In Progress', 'Resolved', 'Archived'], {
    errorMap: () => ({ message: 'Status must be one of: New, In Progress, Resolved, Archived' })
  }),
  note: z.string().trim().min(1, 'Note cannot be empty').max(1000, 'Note cannot exceed 1000 characters').optional()
});

export const listEnquiriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['New', 'In Progress', 'Resolved', 'Archived']).optional(),
  search: z.string().trim().optional()
});
