import { z } from 'zod';
import mongoose from 'mongoose';
import { isValidCloudinaryUrl } from '../utils/cloudinaryHelper.js';
import { RESERVED_SLUGS, isReservedSlug, slugRegex, optionalCloudinaryUrlSchema } from './pageValidators.js';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const tagsSchema = z
  .array(z.string().trim().min(1, 'Tag cannot be empty').max(30, 'Tag cannot exceed 30 characters'))
  .max(10, 'Cannot exceed 10 tags')
  .transform((tags) => {
    // lowercase, trimmed, deduplicated
    const normalized = tags.map((t) => t.toLowerCase().trim()).filter(Boolean);
    return Array.from(new Set(normalized));
  });

export const newsIdParamSchema = z.object({
  id: objectIdSchema
});

export const createNewsBodySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120, 'Title cannot exceed 120 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugRegex, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  featuredImageUrl: optionalCloudinaryUrlSchema,
  contentHtml: z.string().trim().min(1, 'contentHtml is required'),
  authorId: objectIdSchema.optional(),
  category: z.string().trim().max(40, 'Category cannot exceed 40 characters').optional().default('News'),
  tags: tagsSchema.optional().default([]),
  status: z.enum(['Draft', 'Published', 'Archived']).optional().default('Draft')
});

export const updateNewsBodySchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(120, 'Title cannot exceed 120 characters').optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugRegex, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  featuredImageUrl: optionalCloudinaryUrlSchema,
  contentHtml: z.string().trim().min(1, 'contentHtml cannot be empty').optional(),
  authorId: objectIdSchema.optional(),
  category: z.string().trim().max(40, 'Category cannot exceed 40 characters').optional(),
  tags: tagsSchema.optional(),
  status: z.enum(['Draft', 'Published', 'Archived']).optional()
});

export const listNewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['Draft', 'Published', 'Archived']).optional(),
  category: z.string().trim().optional(),
  tag: z.string().trim().optional(),
  search: z.string().trim().optional()
});
