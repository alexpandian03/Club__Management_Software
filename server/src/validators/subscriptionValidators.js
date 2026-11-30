import { z } from 'zod';
import { toStartOfDayKolkata, toEndOfDayKolkata } from '../utils/dateHelper.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const positiveIntegerPaise = z
  .number()
  .int('Amount must be an integer in paise')
  .min(1, 'Amount must be at least 1 paise');

export const subscriptionIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid subscription ID format')
});

export const assignSubscriptionSchema = z
  .object({
    planId: z.string().regex(objectIdRegex, 'Valid planId is required'),
    memberId: z.string().regex(objectIdRegex, 'Invalid memberId format').optional(),
    memberIds: z.array(z.string().regex(objectIdRegex, 'Invalid memberId format')).optional(),
    dueDate: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    amountPayable: positiveIntegerPaise.optional()
  })
  .refine((data) => data.memberId || (data.memberIds && data.memberIds.length > 0), {
    message: 'At least one memberId or memberIds array is required',
    path: ['memberIds']
  })
  .transform((data) => {
    let rawIds = [];
    if (data.memberIds && Array.isArray(data.memberIds)) {
      rawIds = data.memberIds;
    } else if (data.memberId) {
      rawIds = [data.memberId];
    }

    // Deduplicate member IDs preserving order
    const memberIds = [...new Set(rawIds)];

    return {
      planId: data.planId,
      memberIds,
      dueDate: data.dueDate ? toEndOfDayKolkata(data.dueDate) : undefined,
      startDate: data.startDate ? toStartOfDayKolkata(data.startDate) : undefined,
      endDate: data.endDate ? toEndOfDayKolkata(data.endDate) : undefined,
      amountPayable: data.amountPayable
    };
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

export const listSubscriptionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  memberId: z.string().regex(objectIdRegex).optional(),
  planId: z.string().regex(objectIdRegex).optional(),
  fiscalYear: z.string().trim().optional(),
  status: z.enum(['Active', 'Partial', 'Pending', 'Expired', 'Inactive']).optional(),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      return undefined;
    })
});
