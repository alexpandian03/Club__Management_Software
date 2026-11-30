import {
  createMeeting as createMeetingService,
  getMeetingById as getMeetingByIdService,
  listMeetings as listMeetingsService,
  updateMeeting as updateMeetingService,
  deleteMeeting as deleteMeetingService,
  recordMeetingAttendance as recordMeetingAttendanceService,
  getMemberAttendanceSummary as getMemberAttendanceSummaryService
} from '../dal/services/meetingService.js';

export const createMeeting = async (req, res, next) => {
  try {
    const data = await createMeetingService(req.body, req.user);
    res.status(201).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const getMeeting = async (req, res, next) => {
  try {
    const data = await getMeetingByIdService(req.params.id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const listMeetings = async (req, res, next) => {
  try {
    const result = await listMeetingsService(req.query);
    res.status(200).json({
      success: true,
      data: result.docs,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages
      }
    });
  } catch (err) {
    next(err);
  }
};

export const updateMeeting = async (req, res, next) => {
  try {
    const data = await updateMeetingService(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const deleteMeeting = async (req, res, next) => {
  try {
    const result = await deleteMeetingService(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const recordAttendance = async (req, res, next) => {
  try {
    const data = await recordMeetingAttendanceService(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const getMemberAttendanceSummary = async (req, res, next) => {
  try {
    const data = await getMemberAttendanceSummaryService(req.params.id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};
