import {
  createMeeting as createMeetingRepo,
  findMeetingById as findMeetingByIdRepo,
  findMeetings as findMeetingsRepo,
  updateMeeting as updateMeetingRepo,
  softDeleteMeeting as softDeleteMeetingRepo,
  updateMeetingAttendance as updateMeetingAttendanceRepo,
  getMemberAttendanceAggregation
} from '../repositories/meetingRepository.js';
import { findMemberById, findMembersByIds } from '../repositories/memberRepository.js';
import { sanitizeTipTapHtml } from '../../utils/sanitizer.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';

/**
 * Computes attendance breakdown counts from a meeting document or attendance array.
 */
export const computeAttendanceCounts = (attendance = []) => {
  let present = 0;
  let excused = 0;
  let absent = 0;

  for (const item of attendance) {
    if (item.status === 'Present') {
      present++;
    } else if (item.status === 'Excused') {
      excused++;
    } else if (item.status === 'Absent') {
      absent++;
    }
  }

  return {
    total: attendance.length,
    present,
    excused,
    absent
  };
};

/**
 * Creates a meeting record.
 */
export const createMeeting = async (payload, user) => {
  const meetingData = {
    ...payload,
    title: payload.title,
    createdBy: user._id,
    updatedBy: user._id
  };

  if (payload.minutesOfMeeting) {
    meetingData.minutesOfMeeting = sanitizeTipTapHtml(payload.minutesOfMeeting);
  }

  const meeting = await createMeetingRepo(meetingData);
  const result = meeting.toObject ? meeting.toObject() : meeting;
  result.attendanceCounts = computeAttendanceCounts(result.attendance);
  invalidateCacheByTag('meetings');
  return result;
};

/**
 * Retrieves a single meeting by ID with attendance breakdown.
 */
export const getMeetingById = async (id) => {
  const meeting = await findMeetingByIdRepo(id);
  if (!meeting) {
    const err = new Error('Meeting not found');
    err.statusCode = 404;
    err.code = 'MEETING_NOT_FOUND';
    throw err;
  }

  const result = meeting.toObject ? meeting.toObject() : meeting;
  result.attendanceCounts = computeAttendanceCounts(result.attendance);
  return result;
};

/**
 * Lists meetings with date range, search, and type filters.
 */
export const listMeetings = async (query) => {
  const { page, limit, meetingType, startDate, endDate, isApprovedForWebsite, search } = query;

  const filter = {};
  if (meetingType) filter.meetingType = meetingType;
  if (startDate) filter.startDate = startDate;
  if (endDate) filter.endDate = endDate;
  if (typeof isApprovedForWebsite === 'boolean') filter.isApprovedForWebsite = isApprovedForWebsite;
  if (search) filter.search = search;

  const result = await findMeetingsRepo(filter, { page, limit });

  result.docs = result.docs.map((doc) => ({
    ...doc,
    attendanceCounts: computeAttendanceCounts(doc.attendance)
  }));

  return result;
};

/**
 * Updates meeting details, minutes, or schedule.
 */
export const updateMeeting = async (id, payload, user) => {
  const existing = await findMeetingByIdRepo(id);
  if (!existing) {
    const err = new Error('Meeting not found');
    err.statusCode = 404;
    err.code = 'MEETING_NOT_FOUND';
    throw err;
  }

  const updateData = {
    ...payload,
    updatedBy: user._id
  };

  if (payload.minutesOfMeeting) {
    updateData.minutesOfMeeting = sanitizeTipTapHtml(payload.minutesOfMeeting);
  }

  const updated = await updateMeetingRepo(id, updateData);
  const result = updated.toObject ? updated.toObject() : updated;
  result.attendanceCounts = computeAttendanceCounts(result.attendance);
  invalidateCacheByTag('meetings');
  return result;
};

/**
 * Soft deletes a meeting record (isDeleted = true).
 */
export const deleteMeeting = async (id, user) => {
  const existing = await findMeetingByIdRepo(id);
  if (!existing) {
    const err = new Error('Meeting not found');
    err.statusCode = 404;
    err.code = 'MEETING_NOT_FOUND';
    throw err;
  }

  await softDeleteMeetingRepo(id, user._id);
  invalidateCacheByTag('meetings');
  return {
    success: true,
    message: 'Meeting deleted successfully'
  };
};

/**
 * Submits the complete member attendance checklist for a meeting.
 *
 * Rules:
 * - Expected body: { attendance: [{ memberId, status: 'Present' | 'Absent' | 'Excused', notes }] }
 * - Atomic replacement of the entire checklist.
 * - Rejects duplicate memberIds in the payload with 422 DUPLICATE_ATTENDANCE_MEMBER.
 * - Rejects any unknown memberIds with 422 MEMBER_NOT_FOUND.
 * - Rejects members who are Deactivated at the time with 422 MEMBER_DEACTIVATED.
 */
export const recordMeetingAttendance = async (meetingId, checklistPayload, user) => {
  const meeting = await findMeetingByIdRepo(meetingId);
  if (!meeting) {
    const err = new Error('Meeting not found');
    err.statusCode = 404;
    err.code = 'MEETING_NOT_FOUND';
    throw err;
  }

  const rawList = Array.isArray(checklistPayload)
    ? checklistPayload
    : checklistPayload?.attendance || [];

  if (rawList.length === 0) {
    const err = new Error('Attendance checklist cannot be empty');
    err.statusCode = 422;
    err.code = 'EMPTY_ATTENDANCE_CHECKLIST';
    throw err;
  }

  // 1. Detect duplicates
  const memberIdStrings = rawList.map((item) => String(item.memberId));
  const uniqueMemberIds = new Set(memberIdStrings);
  if (uniqueMemberIds.size !== memberIdStrings.length) {
    const err = new Error('Duplicate member IDs found in attendance submission');
    err.statusCode = 422;
    err.code = 'DUPLICATE_ATTENDANCE_MEMBER';
    throw err;
  }

  // 2. Fetch members and validate existence and active status
  const members = await findMembersByIds(Array.from(uniqueMemberIds));
  const memberMap = new Map(members.map((m) => [String(m._id), m]));

  for (const idStr of uniqueMemberIds) {
    const member = memberMap.get(idStr);
    if (!member) {
      const err = new Error(`Member with ID "${idStr}" not found`);
      err.statusCode = 422;
      err.code = 'MEMBER_NOT_FOUND';
      throw err;
    }
    if (member.status === 'Deactivated') {
      const err = new Error(`Cannot record attendance for deactivated member "${member.firstName} ${member.lastName}"`);
      err.statusCode = 422;
      err.code = 'MEMBER_DEACTIVATED';
      throw err;
    }
  }

  // 3. Atomically replace attendance
  const transformedAttendance = rawList.map((item) => ({
    memberId: item.memberId,
    status: item.status,
    notes: item.notes || ''
  }));

  const updated = await updateMeetingAttendanceRepo(meetingId, transformedAttendance, user._id);
  const result = updated.toObject ? updated.toObject() : updated;
  result.attendanceCounts = computeAttendanceCounts(result.attendance);

  return result;
};

/**
 * Retrieves attendance summary metrics for a member across all meetings.
 */
export const getMemberAttendanceSummary = async (memberId) => {
  const member = await findMemberById(memberId);
  if (!member) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    err.code = 'MEMBER_NOT_FOUND';
    throw err;
  }

  const aggregation = await getMemberAttendanceAggregation(memberId);

  return {
    memberId: member._id,
    firstName: member.firstName,
    lastName: member.lastName,
    status: member.status,
    ...aggregation
  };
};
