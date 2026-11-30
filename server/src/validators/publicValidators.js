import { z } from 'zod';
import mongoose from 'mongoose';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const publicProjectIdParamSchema = z.object({
  id: objectIdSchema
});

export const publicSlugParamSchema = z.object({
  slug: z.string().trim().min(1, 'Slug is required')
});

export const publicLimitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .default(20)
  .transform((val) => Math.min(50, val));

export const listPublicMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: publicLimitSchema,
  search: z.string().trim().optional()
});

export const listPublicProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: publicLimitSchema,
  status: z.enum(['Upcoming', 'Ongoing', 'Completed']).optional()
});

export const listPublicMeetingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: publicLimitSchema
});

export const listPublicNewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: publicLimitSchema,
  category: z.string().trim().optional(),
  search: z.string().trim().optional()
});

export const publicEnquiryBodySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60, 'Name cannot exceed 60 characters'),
  email: z.string().trim().toLowerCase().email('Invalid email address format'),
  phone: z.string().trim().max(30, 'Phone cannot exceed 30 characters').optional().default(''),
  subject: z.string().trim().min(1, 'Subject is required').max(100, 'Subject cannot exceed 100 characters'),
  message: z.string().trim().min(1, 'Message is required').max(1000, 'Message cannot exceed 1000 characters'),
  website_hp: z.string().optional().default('')
});

export const publicUnsubscribeBodySchema = z.object({
  token: z.string().trim().min(10, 'Invalid or missing unsubscribe token')
});
