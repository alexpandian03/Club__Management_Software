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

export const meetingIdParamSchema = z.object({
  id: objectIdSchema
});

export const sponsorItemSchema = z.object({
  name: z.string().trim().min(1, 'Sponsor name is required').max(100, 'Sponsor name cannot exceed 100 characters'),
  logoUrl: z.union([cloudinaryUrlSchema, z.literal('')]).optional().default(''),
  description: z.string().trim().max(250, 'Sponsor description cannot exceed 250 characters').optional().default('')
});

export const guestItemSchema = z.object({
  name: z.string().trim().min(1, 'Guest name is required').max(100, 'Guest name cannot exceed 100 characters'),
  designation: z.string().trim().max(100, 'Designation cannot exceed 100 characters').optional().default(''),
  organization: z.string().trim().max(100, 'Organization cannot exceed 100 characters').optional().default(''),
  invitedBy: z.string().trim().max(100, 'Invited by cannot exceed 100 characters').optional().default('')
});

export const attendanceItemSchema = z.object({
  memberId: objectIdSchema,
  status: z.enum(['Present', 'Absent', 'Excused'], {
    errorMap: () => ({ message: 'Attendance status must be Present, Absent, or Excused' })
  }),
  notes: z.string().trim().max(100, 'Notes cannot exceed 100 characters').optional().default('')
});

export const attendanceChecklistBodySchema = z.object({
  attendance: z.array(attendanceItemSchema).min(1, 'Attendance checklist cannot be empty')
});

export const createMeetingBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Meeting title is required').max(100, 'Title cannot exceed 100 characters'),
    meetingType: z.enum(['Regular', 'Board', 'AGM', 'Fellowship', 'Committee']).optional().default('Regular'),
    meetingDate: z.union([z.string(), z.date()]).refine((val) => !isNaN(new Date(val).getTime()), {
      message: 'Invalid meeting date format'
    }),
    startTime: z.string().trim().regex(timeFormatRegex, 'Start time must be in HH:mm 24-hr format (e.g. 19:00)'),
    endTime: z.string().trim().regex(timeFormatRegex, 'End time must be in HH:mm 24-hr format (e.g. 21:00)').optional().or(z.literal('')),
    venue: z.string().trim().min(1, 'Venue is required').max(150, 'Venue cannot exceed 150 characters'),
    description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional().default(''),
    minutesOfMeeting: z.string().optional().default(''),
    guests: z.array(guestItemSchema).max(20, 'Cannot exceed 20 guests').optional().default([]),
    specialGuests: z.array(guestItemSchema).max(20, 'Cannot exceed 20 special guests').optional().default([]),
    sponsors: z.array(sponsorItemSchema).max(20, 'Cannot exceed 20 sponsors').optional().default([]),
    photos: z.array(cloudinaryUrlSchema).optional().default([]),
    documents: z.array(cloudinaryUrlSchema).optional().default([]),
    isApprovedForWebsite: z.boolean().optional().default(false)
  })
  .refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return data.endTime > data.startTime;
      }
      return true;
    },
    {
      message: 'End time must be after start time',
      path: ['endTime']
    }
  );

export const updateMeetingBodySchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    meetingType: z.enum(['Regular', 'Board', 'AGM', 'Fellowship', 'Committee']).optional(),
    meetingDate: z.union([z.string(), z.date()]).refine((val) => !isNaN(new Date(val).getTime()), {
      message: 'Invalid meeting date format'
    }).optional(),
    startTime: z.string().trim().regex(timeFormatRegex, 'Start time must be in HH:mm 24-hr format').optional(),
    endTime: z.string().trim().regex(timeFormatRegex, 'End time must be in HH:mm 24-hr format').optional().or(z.literal('')),
    venue: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(500).optional(),
    minutesOfMeeting: z.string().optional(),
    guests: z.array(guestItemSchema).max(20, 'Cannot exceed 20 guests').optional(),
    specialGuests: z.array(guestItemSchema).max(20, 'Cannot exceed 20 special guests').optional(),
    sponsors: z.array(sponsorItemSchema).max(20, 'Cannot exceed 20 sponsors').optional(),
    photos: z.array(cloudinaryUrlSchema).optional(),
    documents: z.array(cloudinaryUrlSchema).optional(),
    isApprovedForWebsite: z.boolean().optional()
  })
  .refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return data.endTime > data.startTime;
      }
      return true;
    },
    {
      message: 'End time must be after start time',
      path: ['endTime']
    }
  );

export const listMeetingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  meetingType: z.enum(['Regular', 'Board', 'AGM', 'Fellowship', 'Committee']).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  isApprovedForWebsite: z
    .preprocess((val) => {
      if (val === 'true' || val === true) return true;
      if (val === 'false' || val === false) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
  search: z.string().trim().optional()
});
