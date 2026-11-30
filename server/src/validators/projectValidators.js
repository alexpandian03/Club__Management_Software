import { z } from 'zod';
import mongoose from 'mongoose';
import { isValidCloudinaryUrl } from '../utils/cloudinaryHelper.js';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const timeFormatRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const cloudinaryUrlSchema = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .refine((url) => isValidCloudinaryUrl(url), {
    message: 'URL must be a valid Cloudinary URL under the configured account (https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/)'
  });

export const projectIdParamSchema = z.object({
  id: objectIdSchema
});

export const sponsorItemSchema = z.object({
  name: z.string().trim().min(1, 'Sponsor name is required').max(100, 'Sponsor name cannot exceed 100 characters'),
  logoUrl: z.union([cloudinaryUrlSchema, z.literal('')]).optional().default(''),
  description: z.string().trim().max(250, 'Sponsor description cannot exceed 250 characters').optional().default('')
});

export const createProjectBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Project title is required').max(120, 'Title cannot exceed 120 characters'),
    category: z.string().trim().max(100, 'Category cannot exceed 100 characters').optional().default(''),
    description: z.string().trim().min(1, 'Description is required'),
    chairmanId: objectIdSchema,
    startDate: z.union([z.string(), z.date()]).refine((val) => !isNaN(new Date(val).getTime()), {
      message: 'Invalid start date format'
    }),
    endDate: z.union([z.string(), z.date()]).refine((val) => !isNaN(new Date(val).getTime()), {
      message: 'Invalid end date format'
    }),
    startTime: z.string().trim().regex(timeFormatRegex, 'Start time must be in HH:mm 24-hr format (e.g. 10:00)').optional().or(z.literal('')),
    endTime: z.string().trim().regex(timeFormatRegex, 'End time must be in HH:mm 24-hr format (e.g. 16:00)').optional().or(z.literal('')),
    venue: z.string().trim().min(1, 'Venue is required').max(150, 'Venue cannot exceed 150 characters'),
    status: z.enum(['Upcoming', 'Ongoing', 'Completed']).optional().default('Upcoming'),
    recurringSchedule: z.enum(['None', 'Weekly', 'Monthly', 'Quarterly', 'Yearly']).optional().default('None'),
    remarks: z.string().trim().max(500, 'Remarks cannot exceed 500 characters').optional().default(''),
    beneficiaryCount: z
      .number({ invalid_type_error: 'beneficiaryCount must be a number' })
      .int('beneficiaryCount must be an integer')
      .min(0, 'beneficiaryCount cannot be negative')
      .optional()
      .default(0),
    manHours: z
      .number({ invalid_type_error: 'manHours must be a number' })
      .min(0, 'manHours cannot be negative')
      .refine((val) => Math.round(val * 100) === val * 100, {
        message: 'manHours cannot have more than 2 decimal places'
      })
      .optional()
      .default(0),
    sponsors: z.array(sponsorItemSchema).max(20, 'Cannot exceed 20 sponsors').optional().default([]),
    budgetedIncome: z
      .number({ invalid_type_error: 'budgetedIncome must be a number' })
      .int('budgetedIncome must be an integer in paise')
      .min(0, 'budgetedIncome cannot be negative')
      .optional()
      .default(0),
    budgetedExpense: z
      .number({ invalid_type_error: 'budgetedExpense must be a number' })
      .int('budgetedExpense must be an integer in paise')
      .min(0, 'budgetedExpense cannot be negative')
      .optional()
      .default(0),
    photos: z.array(cloudinaryUrlSchema).optional().default([]),
    documents: z.array(cloudinaryUrlSchema).optional().default([]),
    isApprovedForWebsite: z.boolean().optional().default(false)
  })
  .refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
    message: 'End date cannot be earlier than start date',
    path: ['endDate']
  })
  .refine(
    (data) => {
      if (data.startTime && data.endTime && data.startDate && data.endDate) {
        const startDay = new Date(data.startDate).toISOString().slice(0, 10);
        const endDay = new Date(data.endDate).toISOString().slice(0, 10);
        if (startDay === endDay) {
          return data.endTime > data.startTime;
        }
      }
      return true;
    },
    {
      message: 'End time must be after start time on the same date',
      path: ['endTime']
    }
  );

export const updateProjectBodySchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    category: z.string().trim().max(100).optional(),
    description: z.string().trim().min(1).optional(),
    chairmanId: objectIdSchema.optional(),
    startDate: z.union([z.string(), z.date()]).refine((val) => !isNaN(new Date(val).getTime()), {
      message: 'Invalid start date format'
    }).optional(),
    endDate: z.union([z.string(), z.date()]).refine((val) => !isNaN(new Date(val).getTime()), {
      message: 'Invalid end date format'
    }).optional(),
    startTime: z.string().trim().regex(timeFormatRegex, 'Start time must be in HH:mm 24-hr format').optional().or(z.literal('')),
    endTime: z.string().trim().regex(timeFormatRegex, 'End time must be in HH:mm 24-hr format').optional().or(z.literal('')),
    venue: z.string().trim().min(1).max(150).optional(),
    status: z.enum(['Upcoming', 'Ongoing', 'Completed']).optional(),
    recurringSchedule: z.enum(['None', 'Weekly', 'Monthly', 'Quarterly', 'Yearly']).optional(),
    remarks: z.string().trim().max(500).optional(),
    beneficiaryCount: z
      .number()
      .int('beneficiaryCount must be an integer')
      .min(0, 'beneficiaryCount cannot be negative')
      .optional(),
    manHours: z
      .number()
      .min(0, 'manHours cannot be negative')
      .refine((val) => Math.round(val * 100) === val * 100, {
        message: 'manHours cannot have more than 2 decimal places'
      })
      .optional(),
    sponsors: z.array(sponsorItemSchema).max(20, 'Cannot exceed 20 sponsors').optional(),
    budgetedIncome: z
      .number()
      .int('budgetedIncome must be an integer in paise')
      .min(0, 'budgetedIncome cannot be negative')
      .optional(),
    budgetedExpense: z
      .number()
      .int('budgetedExpense must be an integer in paise')
      .min(0, 'budgetedExpense cannot be negative')
      .optional(),
    photos: z.array(cloudinaryUrlSchema).optional(),
    documents: z.array(cloudinaryUrlSchema).optional(),
    isApprovedForWebsite: z.boolean().optional()
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.endDate) >= new Date(data.startDate);
      }
      return true;
    },
    {
      message: 'End date cannot be earlier than start date',
      path: ['endDate']
    }
  )
  .refine(
    (data) => {
      if (data.startTime && data.endTime && data.startDate && data.endDate) {
        const startDay = new Date(data.startDate).toISOString().slice(0, 10);
        const endDay = new Date(data.endDate).toISOString().slice(0, 10);
        if (startDay === endDay) {
          return data.endTime > data.startTime;
        }
      }
      return true;
    },
    {
      message: 'End time must be after start time on the same date',
      path: ['endTime']
    }
  );

export const listProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(['Upcoming', 'Ongoing', 'Completed']).optional(),
  isApprovedForWebsite: z
    .preprocess((val) => {
      if (val === 'true' || val === true) return true;
      if (val === 'false' || val === false) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
  search: z.string().trim().optional()
});
