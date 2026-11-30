import { z } from 'zod';
import mongoose from 'mongoose';
import { isValidCloudinaryUrl } from '../utils/cloudinaryHelper.js';

export const isFutureDateInAsiaKolkata = (dateInput, now = new Date()) => {
  if (!dateInput) return false;
  const parsed = new Date(dateInput);
  if (isNaN(parsed.getTime())) return false;

  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const kolkataDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(now);
    return dateInput.trim() > kolkataDateStr;
  }

  return parsed.getTime() > now.getTime() + 60000;
};

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format'
});

export const paymentIdParamSchema = z.object({
  id: objectIdSchema
});

export const subscriptionIdParamSchema = z.object({
  id: objectIdSchema
});

const paymentBodyFields = {
  amount: z
    .number({
      required_error: 'Payment amount is required',
      invalid_type_error: 'Payment amount must be a number'
    })
    .int('Payment amount must be an integer in paise')
    .positive('Payment amount must be at least 1 paise'),
  paymentDate: z
    .union([z.string(), z.date()])
    .optional()
    .refine((val) => !val || !isNaN(new Date(val).getTime()), {
      message: 'Invalid payment date format'
    })
    .refine((val) => !val || !isFutureDateInAsiaKolkata(val), {
      message: 'Payment date cannot be in the future (Asia/Kolkata)'
    }),
  paymentMode: z.enum(['Cash', 'Cheque', 'Bank Transfer', 'UPI', 'Other'], {
    errorMap: () => ({ message: 'Payment mode must be Cash, Cheque, Bank Transfer, UPI, or Other' })
  }),
  referenceNumber: z.string().trim().max(100, 'Reference number cannot exceed 100 characters').optional().default(''),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional().default(''),
  proofImageUrl: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((url) => !url || isValidCloudinaryUrl(url), {
      message: 'Proof image URL must be a Cloudinary URL under the configured account'
    })
};

export const createPaymentBodySchema = z.object(paymentBodyFields);

export const reversePaymentBodySchema = z.object({
  reason: z
    .string({ required_error: 'Reversal reason is required' })
    .trim()
    .min(5, 'Reversal reason must be at least 5 characters')
    .max(300, 'Reversal reason cannot exceed 300 characters')
});

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(25),
  subscriptionId: objectIdSchema.optional(),
  memberId: objectIdSchema.optional(),
  paymentMode: z.enum(['Cash', 'Cheque', 'Bank Transfer', 'UPI', 'Other']).optional()
});

export const listSubscriptionPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(25)
});
