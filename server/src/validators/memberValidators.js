import { z } from 'zod';
import { isValidCloudinaryUrl } from '../utils/cloudinaryHelper.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const customFieldSchema = z.object({
  key: z.string().trim().min(1, 'Custom field key is required'),
  label: z.string().trim().min(1, 'Custom field label is required'),
  value: z.string().trim().default('')
});

const flexibleDateSchema = z
  .union([
    z.string().datetime({ offset: true }),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD or ISO 8601')
  ])
  .nullable()
  .optional();

export const memberIdParamSchema = z.object({
  id: z.string().regex(OBJECT_ID_REGEX, 'Invalid Member ID format')
});

export const listMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().optional(),
  status: z.enum(['Active', 'Inactive', 'Deactivated']).optional(),
  membershipType: z.string().trim().optional()
});

export const createMemberSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(50),
  lastName: z.string().trim().min(1, 'Last name is required').max(50),
  title: z.string().trim().max(50).optional().default(''),
  clubRole: z.string().trim().max(50).optional().default(''),
  dateOfBirth: flexibleDateSchema,
  weddingAnniversary: flexibleDateSchema,
  familyDetails: z.string().trim().max(500).optional().default(''),
  businessName: z.string().trim().max(100).optional().default(''),
  businessClassification: z.string().trim().max(100).optional().default(''),
  profilePhotoUrl: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((url) => !url || isValidCloudinaryUrl(url), {
      message: 'Profile photo URL must be a Cloudinary URL under the configured account (https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/)'
    }),
  phone: z.string().trim().min(1, 'Phone number is required'),
  email: z.string().trim().email('Invalid email address').nullable().optional(),
  address: z.string().trim().max(300).optional().default(''),
  membershipType: z.string().trim().optional().default('Regular'),
  joiningDate: flexibleDateSchema,
  customFields: z.array(customFieldSchema).optional().default([]),
  isApprovedForWebsite: z.boolean().optional().default(false),
  emailOptOut: z.boolean().optional().default(false)
});

export const updateMemberSchema = createMemberSchema.partial();

export const deactivateMemberSchema = z.object({
  deactivationReason: z
    .string({ required_error: 'Deactivation reason is required' })
    .trim()
    .min(1, 'Deactivation reason cannot be empty')
    .max(300, 'Deactivation reason cannot exceed 300 characters')
});
