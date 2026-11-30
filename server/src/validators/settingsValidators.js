import { z } from 'zod';

export const updateSettingsSchema = z.object({
  clubName: z.string().trim().min(1, 'Club name cannot be empty').max(120).optional(),
  logoUrl: z.string().trim().optional(),
  email: z.string().trim().email('Invalid email address').optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().min(1, 'Address cannot be empty').max(300).optional(),
  contactPerson: z.string().trim().max(100).optional(),
  officeInfo: z.string().trim().max(200).optional(),
  websiteUrl: z.string().trim().optional(),
  charterNumber: z.string().trim().optional(),
  socialLinks: z
    .object({
      facebook: z.string().trim().optional(),
      instagram: z.string().trim().optional(),
      linkedin: z.string().trim().optional(),
      youtube: z.string().trim().optional(),
      twitter: z.string().trim().optional()
    })
    .optional(),
  googleMapsUrl: z.string().trim().optional(),
  bankDetails: z
    .object({
      accountName: z.string().trim().optional(),
      accountNumber: z.string().trim().optional(),
      bankName: z.string().trim().optional(),
      ifscCode: z.string().trim().optional(),
      branch: z.string().trim().optional()
    })
    .optional(),
  fiscalYearStartMonth: z
    .number()
    .int('Fiscal year start month must be an integer')
    .min(1, 'Fiscal year start month must be between 1 and 12')
    .max(12, 'Fiscal year start month must be between 1 and 12')
    .optional(),
  emailReceiptsEnabled: z.boolean().optional(),
  enquiryNotificationEmails: z
    .array(z.string().trim().toLowerCase().email('Each enquiry alert address must be a valid email'))
    .max(5, 'At most 5 enquiry notification email addresses are allowed')
    .optional(),
  reminderSettings: z
    .object({
      dueSoonEnabled: z.boolean().optional(),
      dueSoonDays: z.number().int().min(0, 'Days must be between 0 and 60').max(60, 'Days must be between 0 and 60').optional(),
      dueTodayEnabled: z.boolean().optional(),
      overdueEnabled: z.boolean().optional(),
      overdueDays: z.number().int().min(0, 'Days must be between 0 and 60').max(60, 'Days must be between 0 and 60').optional(),
      endingSoonEnabled: z.boolean().optional(),
      endingSoonDays: z.number().int().min(0, 'Days must be between 0 and 60').max(60, 'Days must be between 0 and 60').optional()
    })
    .refine((obj) => Object.keys(obj).length <= 10, {
      message: 'At most 5 reminder kinds are allowed'
    })
    .optional()
});

export const runRemindersSchema = z.object({
  dryRun: z.boolean().optional().default(true)
});
