import { z } from 'zod';
import mongoose from 'mongoose';
import { isFutureDateKolkata } from '../utils/dateHelper.js';
import {
  ALL_TRANSACTION_CATEGORIES,
  isValidCategoryForType
} from '../constants/transactionCategories.js';
import { isValidCloudinaryUrl } from '../utils/cloudinaryHelper.js';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const transactionIdParamSchema = z.object({
  id: objectIdSchema
});

export const projectIdParamSchema = z.object({
  projectId: objectIdSchema
});

export const reverseTransactionBodySchema = z.object({
  reason: z
    .string({ required_error: 'Reversal reason is required' })
    .trim()
    .min(5, 'Reversal reason must be at least 5 characters long')
    .max(250, 'Reversal reason cannot exceed 250 characters')
});

export const createTransactionBodySchema = z
  .object({
    type: z.enum(['Income', 'Expense'], {
      errorMap: () => ({ message: 'Transaction type must be Income or Expense' })
    }),
    category: z.enum(ALL_TRANSACTION_CATEGORIES, {
      errorMap: () => ({ message: 'Invalid transaction category' })
    }),
    amount: z
      .number({
        required_error: 'Transaction amount is required',
        invalid_type_error: 'Transaction amount must be a number'
      })
      .int('Transaction amount must be an integer in paise')
      .positive('Transaction amount must be at least 1 paise'),
    transactionDate: z
      .union([z.string(), z.date()])
      .refine((val) => !isNaN(new Date(val).getTime()), {
        message: 'Invalid transaction date format'
      })
      .refine((val) => !isFutureDateKolkata(val), {
        message: 'Transaction date cannot be in the future (Asia/Kolkata)'
      }),
    paymentMode: z.enum(['Cash', 'Bank Transfer', 'Cheque', 'UPI', 'Other'], {
      errorMap: () => ({ message: 'Payment mode must be Cash, Bank Transfer, Cheque, UPI, or Other' })
    }),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(1, 'Description is required')
      .max(250, 'Description cannot exceed 250 characters'),
    payerPayee: z.string().trim().max(150, 'Payer/Payee cannot exceed 150 characters').optional().default(''),
    receiptDocumentUrl: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((url) => !url || isValidCloudinaryUrl(url), {
        message: 'Receipt document URL must be a Cloudinary URL under the configured account (https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/)'
      }),
    relatedProjectId: objectIdSchema.nullable().optional(),
    relatedMeetingId: objectIdSchema.nullable().optional(),
    relatedMemberId: objectIdSchema.nullable().optional()
  })
  .superRefine((data, ctx) => {
    if (data.category === 'Subscription') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'Category "Subscription" is reserved for auto-generated payment records'
      });
    } else if (!isValidCategoryForType(data.category, data.type)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: `Category "${data.category}" is not valid for transaction type "${data.type}"`
      });
    }
  });

export const updateTransactionBodySchema = z
  .object({
    type: z.any().optional(),
    amount: z.any().optional(),
    category: z
      .enum(ALL_TRANSACTION_CATEGORIES, {
        errorMap: () => ({ message: 'Invalid transaction category' })
      })
      .refine((cat) => cat !== 'Subscription', {
        message: 'Category "Subscription" is reserved for auto-generated payment records'
      })
      .optional(),
    paymentMode: z
      .enum(['Cash', 'Bank Transfer', 'Cheque', 'UPI', 'Other'], {
        errorMap: () => ({ message: 'Payment mode must be Cash, Bank Transfer, Cheque, UPI, or Other' })
      })
      .optional(),
    description: z.string().trim().min(1, 'Description cannot be empty').max(250).optional(),
    payerPayee: z.string().trim().max(150).optional(),
    receiptDocumentUrl: z
      .string()
      .trim()
      .optional()
      .refine((url) => !url || isValidCloudinaryUrl(url), {
        message: 'Receipt document URL must be a Cloudinary URL under the configured account (https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/)'
      }),
    relatedProjectId: objectIdSchema.nullable().optional(),
    relatedMeetingId: objectIdSchema.nullable().optional(),
    relatedMemberId: objectIdSchema.nullable().optional()
  })
  .refine((data) => data.amount === undefined, {
    message: 'Transaction amount cannot be modified',
    path: ['amount']
  })
  .refine((data) => data.type === undefined, {
    message: 'Transaction type cannot be modified',
    path: ['type']
  });

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  type: z.enum(['Income', 'Expense']).optional(),
  category: z.string().optional(),
  paymentMode: z.enum(['Cash', 'Bank Transfer', 'Cheque', 'UPI', 'Other']).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  relatedProjectId: objectIdSchema.optional(),
  relatedMeetingId: objectIdSchema.optional(),
  relatedMemberId: objectIdSchema.optional(),
  isReversal: z
    .preprocess((val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      return val;
    }, z.boolean().optional()),
  search: z.string().optional()
});

export const summaryQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional()
});
