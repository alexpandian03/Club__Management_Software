import { z } from 'zod';
import { toStartOfDayKolkata, toEndOfDayKolkata } from '../utils/dateHelper.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const positiveIntegerPaise = z
  .number({ required_error: 'Amount is required' })
  .int('Amount must be an integer in paise')
  .min(1, 'Amount must be at least 1 paise (strictly positive)');

export const planIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid subscription plan ID format')
});

export const createSubscriptionPlanSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(100),
    fiscalYear: z
      .string()
      .trim()
      .min(4, 'Fiscal year must be at least 4 characters')
      .max(20)
      .regex(/^\d{4}(-\d{2,4})?$/, 'Fiscal year must be a string format like "2026-27" or "2026"'),
    amountPayable: positiveIntegerPaise,
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    cycle: z.enum(['Annual', 'Monthly', 'Quarterly', 'Custom']).default('Annual'),
    description: z.string().trim().max(500).default('').optional(),
    isActive: z.boolean().default(true).optional()
  })
  .transform((data) => {
    const startDate = toStartOfDayKolkata(data.startDate);
    const endDate = toEndOfDayKolkata(data.endDate);

    return {
      title: data.title,
      fiscalYear: data.fiscalYear,
      amountPayable: data.amountPayable,
      startDate,
      endDate,
      cycle: data.cycle || 'Annual',
      description: data.description || '',
      isActive: data.isActive !== undefined ? data.isActive : true
    };
  })
  .refine((data) => data.endDate.getTime() > data.startDate.getTime(), {
    message: 'End date must be strictly after start date',
    path: ['endDate']
  });

export const updateSubscriptionPlanSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    fiscalYear: z
      .string()
      .trim()
      .min(4)
      .max(20)
      .regex(/^\d{4}(-\d{2,4})?$/, 'Fiscal year must be a string format like "2026-27" or "2026"')
      .optional(),
    amountPayable: positiveIntegerPaise.optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    cycle: z.enum(['Annual', 'Monthly', 'Quarterly', 'Custom']).optional(),
    description: z.string().trim().max(500).optional(),
    isActive: z.boolean().optional()
  })
  .transform((data) => {
    const res = {};
    if (data.title) res.title = data.title;
    if (data.fiscalYear) res.fiscalYear = data.fiscalYear;
    if (data.amountPayable !== undefined) {
      res.amountPayable = data.amountPayable;
    }
    if (data.startDate) res.startDate = toStartOfDayKolkata(data.startDate);
    if (data.endDate) res.endDate = toEndOfDayKolkata(data.endDate);
    if (data.cycle) res.cycle = data.cycle;
    if (data.description !== undefined) res.description = data.description;
    if (data.isActive !== undefined) res.isActive = data.isActive;
    return res;
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.endDate.getTime() > data.startDate.getTime();
      }
      return true;
    },
    {
      message: 'End date must be strictly after start date',
      path: ['endDate']
    }
  );

export const listSubscriptionPlansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  fiscalYear: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false', 'all'])
    .optional()
    .transform((val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      return undefined;
    }),
  search: z.string().trim().optional()
});
