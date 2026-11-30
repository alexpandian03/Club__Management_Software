import { z } from 'zod';
import mongoose from 'mongoose';
import { isValidCloudinaryUrl } from '../utils/cloudinaryHelper.js';

export const RESERVED_SLUGS = Object.freeze([
  'admin',
  'api',
  'login',
  'news',
  'projects',
  'members',
  'meetings',
  'contact',
  'about',
  'pages'
]);

export const isReservedSlug = (slug) => {
  if (!slug) return false;
  return RESERVED_SLUGS.includes(String(slug).toLowerCase().trim());
};

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const optionalCloudinaryUrlSchema = z
  .string()
  .trim()
  .refine((url) => !url || isValidCloudinaryUrl(url), {
    message: 'Must be a valid Cloudinary URL under the configured account or empty'
  })
  .optional()
  .default('');

export const buttonSchema = z.object({
  label: z.string().trim().min(1, 'Button label is required').max(50, 'Button label cannot exceed 50 characters'),
  url: z
    .string()
    .trim()
    .refine((val) => /^(https?:\/\/|mailto:)/i.test(val), {
      message: 'Button URL must use http, https, or mailto scheme'
    })
});

export const seoSchema = z
  .object({
    metaTitle: z.string().trim().max(70, 'Meta title cannot exceed 70 characters').optional().default(''),
    metaDescription: z.string().trim().max(160, 'Meta description cannot exceed 160 characters').optional().default(''),
    ogImageUrl: optionalCloudinaryUrlSchema
  })
  .optional()
  .default({});

export const pageIdParamSchema = z.object({
  id: objectIdSchema
});

export const createPageBodySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100, 'Title cannot exceed 100 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugRegex, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  contentHtml: z.string().trim().min(1, 'contentHtml is required'),
  heroImageUrl: optionalCloudinaryUrlSchema,
  gallery: z
    .array(
      z.string().trim().refine((url) => isValidCloudinaryUrl(url), {
        message: 'Gallery item must be a valid Cloudinary URL'
      })
    )
    .optional()
    .default([]),
  buttons: z.array(buttonSchema).optional().default([]),
  seo: seoSchema,
  status: z.enum(['Draft', 'Published', 'Archived']).optional().default('Draft')
});

export const updatePageBodySchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(100, 'Title cannot exceed 100 characters').optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugRegex, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  contentHtml: z.string().trim().min(1, 'contentHtml cannot be empty').optional(),
  heroImageUrl: optionalCloudinaryUrlSchema,
  gallery: z
    .array(
      z.string().trim().refine((url) => isValidCloudinaryUrl(url), {
        message: 'Gallery item must be a valid Cloudinary URL'
      })
    )
    .optional(),
  buttons: z.array(buttonSchema).optional(),
  seo: seoSchema,
  status: z.enum(['Draft', 'Published', 'Archived']).optional()
});

export const listPagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['Draft', 'Published', 'Archived']).optional(),
  search: z.string().trim().optional()
});
