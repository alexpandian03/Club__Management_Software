import {
  listMembers,
  getMemberById,
  registerMember,
  updateMember,
  deactivateMember,
  reactivateMember,
  exportMembersCsv
} from '../dal/services/memberService.js';

export const handleListMembers = async (req, res, next) => {
  try {
    const result = await listMembers(req.query);
    return res.status(200).json({
      success: true,
      data: result.members,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};

export const handleGetMember = async (req, res, next) => {
  try {
    const member = await getMemberById(req.params.id);
    return res.status(200).json({
      success: true,
      data: member
    });
  } catch (err) {
    next(err);
  }
};

export const handleCreateMember = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const member = await registerMember(req.body, userId);
    return res.status(201).json({
      success: true,
      data: member
    });
  } catch (err) {
    next(err);
  }
};

export const handleUpdateMember = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const updated = await updateMember(req.params.id, req.body, userId);
    return res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

export const handleDeactivateMember = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const reason =
      req.body?.deactivationReason ||
      req.query?.reason ||
      'Deactivated by administrator';
    const deactivated = await deactivateMember(req.params.id, reason, userId);
    return res.status(200).json({
      success: true,
      data: deactivated
    });
  } catch (err) {
    next(err);
  }
};

export const handleReactivateMember = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const reactivated = await reactivateMember(req.params.id, userId);
    return res.status(200).json({
      success: true,
      data: reactivated
    });
  } catch (err) {
    next(err);
  }
};

export const handleExportMembers = async (req, res, next) => {
  try {
    const csvContent = await exportMembersCsv(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="members.csv"');
    return res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
};
