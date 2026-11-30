import {
  createProject as createProjectRepo,
  findProjectById as findProjectByIdRepo,
  findProjects as findProjectsRepo,
  updateProject as updateProjectRepo,
  softDeleteProject as softDeleteProjectRepo,
  getProjectFinancials,
  getMultipleProjectsFinancials,
  findUserAccessibleProjects
} from '../repositories/projectRepository.js';
import { findMemberById, findMemberByEmail } from '../repositories/memberRepository.js';
import { getRolePermissions } from './roleService.js';
import { sanitizeTipTapHtml } from '../../utils/sanitizer.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';
import { computeProjectStatus } from '../../utils/dateHelper.js';

export const userHasPermission = async (user, permission) => {
  const roleId = user?.roleId?._id || user?.roleId;
  if (!roleId) return false;
  const permissions = await getRolePermissions(roleId);
  return permissions.includes('*') || permissions.includes(permission);
};

export const canUserApproveForWebsite = async (user) => {
  const roleName = user?.roleId?.name;
  if (roleName === 'Super Admin' || roleName === 'Club Admin') return true;
  const roleId = user?.roleId?._id || user?.roleId;
  const permissions = await getRolePermissions(roleId);
  if (permissions.includes('*')) return true;
  return permissions.includes('settings:update') && roleName !== 'Project Manager';
};

/**
 * Checks Project Manager ownership & approval constraints:
 * - Cannot modify or delete approved projects (403 PROJECT_LOCKED_APPROVED).
 * - May only modify or delete projects they created or chair (403 FORBIDDEN).
 */
export const checkProjectManagerScope = async (project, user) => {
  const roleName = user?.roleId?.name;
  if (roleName !== 'Project Manager') return;

  if (project.isApprovedForWebsite) {
    const err = new Error('Approved projects cannot be modified or deleted by Project Manager');
    err.statusCode = 403;
    err.code = 'PROJECT_LOCKED_APPROVED';
    throw err;
  }

  const isCreator = project.createdBy && String(project.createdBy) === String(user._id);

  let isChair = false;
  const chairmanMemberId = project.chairmanId?._id
    ? String(project.chairmanId._id)
    : String(project.chairmanId || '');

  if (user.memberId && String(user.memberId) === chairmanMemberId) {
    isChair = true;
  } else if (chairmanMemberId) {
    const chairMember = await findMemberById(chairmanMemberId);
    if (
      chairMember &&
      chairMember.email &&
      user.email &&
      chairMember.email.toLowerCase() === user.email.toLowerCase()
    ) {
      isChair = true;
    }
  }

  if (!isCreator && !isChair) {
    const err = new Error('Project Manager may only edit or delete projects they created or chair');
    err.statusCode = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }
};

export const isUserProjectOwnerOrChair = async (project, user) => {
  if (!project || !user) return false;
  const isCreator = project.createdBy && String(project.createdBy) === String(user._id);
  if (isCreator) return true;

  const chairmanMemberId = project.chairmanId?._id
    ? String(project.chairmanId._id)
    : String(project.chairmanId || '');

  if (user.memberId && chairmanMemberId && String(user.memberId) === chairmanMemberId) {
    return true;
  }

  // Check populated email on chairmanId if present
  if (
    project.chairmanId &&
    typeof project.chairmanId === 'object' &&
    project.chairmanId.email &&
    user.email &&
    project.chairmanId.email.toLowerCase() === user.email.toLowerCase()
  ) {
    return true;
  }

  if (chairmanMemberId && user.email) {
    const chairMember = await findMemberById(chairmanMemberId);
    if (
      chairMember &&
      chairMember.email &&
      chairMember.email.toLowerCase() === user.email.toLowerCase()
    ) {
      return true;
    }
  }
  return false;
};

/**
 * Computes canEdit and canDelete booleans for a project based on caller permissions & scope:
 * - Super Admin / Club Admin: canEdit if projects:update, canDelete if projects:delete.
 * - Project Manager: canEdit/canDelete only if unapproved AND (creator or chair).
 * - Other roles without update/delete: false.
 */
export const computeProjectPermissions = async (project, user) => {
  if (!project || !user) {
    return { canEdit: false, canDelete: false };
  }

  const roleName = user?.roleId?.name;
  const hasUpdate = await userHasPermission(user, 'projects:update');
  const hasDelete = await userHasPermission(user, 'projects:delete');

  if (roleName === 'Project Manager') {
    if (project.isApprovedForWebsite) {
      return { canEdit: false, canDelete: false };
    }
    const isOwnerOrChair = await isUserProjectOwnerOrChair(project, user);
    return {
      canEdit: Boolean(hasUpdate && isOwnerOrChair),
      canDelete: Boolean(hasDelete && isOwnerOrChair)
    };
  }

  return {
    canEdit: Boolean(hasUpdate),
    canDelete: Boolean(hasDelete)
  };
};

export const getAccessibleProjectIdsForUser = async (user) => {
  if (!user) return [];
  const chairmanMemberIds = [];
  if (user.memberId) {
    chairmanMemberIds.push(user.memberId);
  }
  if (user.email) {
    const member = await findMemberByEmail(user.email);
    if (member) {
      chairmanMemberIds.push(member._id);
    }
  }
  const projects = await findUserAccessibleProjects(user._id, chairmanMemberIds);
  return projects.map((p) => p._id);
};

/**
 * Creates a community service project.
 */
export const createProject = async (payload, user) => {
  // 1. Verify Chairman exists and is an Active member
  const chairman = await findMemberById(payload.chairmanId);
  if (!chairman) {
    const err = new Error('Project Chairman member not found');
    err.statusCode = 404;
    err.code = 'CHAIRMAN_NOT_FOUND';
    throw err;
  }

  if (chairman.status !== 'Active') {
    const err = new Error('Project Chairman must be an Active member');
    err.statusCode = 422;
    err.code = 'CHAIRMAN_MUST_BE_ACTIVE';
    throw err;
  }

  // 2. Validate website approval permission
  const canApprove = await canUserApproveForWebsite(user);
  if (payload.isApprovedForWebsite && !canApprove) {
    const err = new Error('Only Club Admin or Super Admin may approve projects for website display');
    err.statusCode = 403;
    err.code = 'CANNOT_APPROVE_PROJECT';
    throw err;
  }

  // 3. TipTap HTML sanitization
  const sanitizedDescription = sanitizeTipTapHtml(payload.description);

  // 4. Automated Project Status based on dates
  const computedStatus = computeProjectStatus(payload.startDate, payload.endDate);

  const projectData = {
    ...payload,
    title: payload.title,
    description: sanitizedDescription,
    status: computedStatus,
    isApprovedForWebsite: canApprove ? Boolean(payload.isApprovedForWebsite) : false,
    createdBy: user._id,
    updatedBy: user._id
  };

  const project = await createProjectRepo(projectData);
  const result = project.toObject ? project.toObject() : project;
  result.status = computeProjectStatus(result.startDate, result.endDate);
  result.status = computedStatus;

  // 4. Attach derived actualIncome/actualExpense if permitted
  const hasAccountsRead = await userHasPermission(user, 'accounts:read');
  if (hasAccountsRead) {
    result.actualIncome = 0;
    result.actualExpense = 0;
  }

  // 5. Attach computed permissions
  const perms = await computeProjectPermissions(project, user);
  result.canEdit = perms.canEdit;
  result.canDelete = perms.canDelete;

  invalidateCacheByTag('projects');
  return result;
};

/**
 * Retrieves a single project by ID with derived actualIncome & actualExpense and canEdit/canDelete.
 */
export const getProjectById = async (id, user) => {
  const project = await findProjectByIdRepo(id);
  if (!project) {
    const err = new Error('Project not found');
    err.statusCode = 404;
    err.code = 'PROJECT_NOT_FOUND';
    throw err;
  }

  const result = project.toObject ? project.toObject() : project;
  result.status = computeProjectStatus(result.startDate, result.endDate);

  // Derived financials net of reversals
  const hasAccountsRead = await userHasPermission(user, 'accounts:read');
  if (hasAccountsRead) {
    const financials = await getProjectFinancials(project._id);
    result.actualIncome = financials.actualIncome;
    result.actualExpense = financials.actualExpense;
  }

  // Attach computed permissions
  const perms = await computeProjectPermissions(project, user);
  result.canEdit = perms.canEdit;
  result.canDelete = perms.canDelete;

  return result;
};

/**
 * Lists projects with filters, derived financials, and canEdit/canDelete.
 */
export const listProjects = async (query, user) => {
  const { page, limit, status, isApprovedForWebsite, search } = query;

  const filter = {};
  if (status) filter.status = status;
  if (typeof isApprovedForWebsite === 'boolean') filter.isApprovedForWebsite = isApprovedForWebsite;
  if (search) filter.search = search;

  const result = await findProjectsRepo(filter, { page, limit });

  const hasAccountsRead = await userHasPermission(user, 'accounts:read');
  let financialsMap = new Map();
  if (hasAccountsRead && result.docs.length > 0) {
    const projectIds = result.docs.map((doc) => doc._id);
    financialsMap = await getMultipleProjectsFinancials(projectIds);
  }

  result.docs = await Promise.all(
    result.docs.map(async (doc) => {
      const perms = await computeProjectPermissions(doc, user);
      const docObj = {
        ...doc,
        status: computeProjectStatus(doc.startDate, doc.endDate),
        canEdit: perms.canEdit,
        canDelete: perms.canDelete
      };
      if (hasAccountsRead) {
        const financials = financialsMap.get(String(doc._id)) || { actualIncome: 0, actualExpense: 0 };
        docObj.actualIncome = financials.actualIncome;
        docObj.actualExpense = financials.actualExpense;
      }
      return docObj;
    })
  );

  return result;
};

/**
 * Updates project details and manages website approval.
 */
export const updateProject = async (id, payload, user) => {
  const existing = await findProjectByIdRepo(id);
  if (!existing) {
    const err = new Error('Project not found');
    err.statusCode = 404;
    err.code = 'PROJECT_NOT_FOUND';
    throw err;
  }

  const canApprove = await canUserApproveForWebsite(user);

  // If payload contains website approval toggle, only approved roles can set it
  if (payload.isApprovedForWebsite !== undefined && payload.isApprovedForWebsite !== existing.isApprovedForWebsite) {
    if (!canApprove) {
      const err = new Error('Only Club Admin or Super Admin may toggle website approval');
      err.statusCode = 403;
      err.code = 'CANNOT_APPROVE_PROJECT';
      throw err;
    }
  }

  // Check Project Manager scope (creator/chair and unapproved)
  await checkProjectManagerScope(existing, user);

  // If chairman changed, verify new chairman
  if (payload.chairmanId && String(payload.chairmanId) !== String(existing.chairmanId?._id || existing.chairmanId)) {
    const newChairman = await findMemberById(payload.chairmanId);
    if (!newChairman) {
      const err = new Error('Project Chairman member not found');
      err.statusCode = 404;
      err.code = 'CHAIRMAN_NOT_FOUND';
      throw err;
    }
    if (newChairman.status !== 'Active') {
      const err = new Error('Project Chairman must be an Active member');
      err.statusCode = 422;
      err.code = 'CHAIRMAN_MUST_BE_ACTIVE';
      throw err;
    }
  }

  const effectiveStartDate = payload.startDate || existing.startDate;
  const effectiveEndDate = payload.endDate || existing.endDate;
  const computedStatus = computeProjectStatus(effectiveStartDate, effectiveEndDate);

  const updateData = {
    ...payload,
    status: computedStatus,
    updatedBy: user._id
  };

  if (payload.description) {
    updateData.description = sanitizeTipTapHtml(payload.description);
  }

  if (!canApprove) {
    delete updateData.isApprovedForWebsite;
  }

  const updated = await updateProjectRepo(id, updateData);
  const result = updated.toObject ? updated.toObject() : updated;
  result.status = computedStatus;

  const hasAccountsRead = await userHasPermission(user, 'accounts:read');
  if (hasAccountsRead) {
    const financials = await getProjectFinancials(updated._id);
    result.actualIncome = financials.actualIncome;
    result.actualExpense = financials.actualExpense;
  }

  // Attach computed permissions
  const perms = await computeProjectPermissions(updated, user);
  result.canEdit = perms.canEdit;
  result.canDelete = perms.canDelete;

  invalidateCacheByTag('projects');
  return result;
};

/**
 * Soft deletes a project (isDeleted = true).
 */
export const deleteProject = async (id, user) => {
  const existing = await findProjectByIdRepo(id);
  if (!existing) {
    const err = new Error('Project not found');
    err.statusCode = 404;
    err.code = 'PROJECT_NOT_FOUND';
    throw err;
  }

  // Check Project Manager scope (creator/chair and unapproved)
  await checkProjectManagerScope(existing, user);

  await softDeleteProjectRepo(id, user._id);
  invalidateCacheByTag('projects');
  return {
    success: true,
    message: 'Project deleted successfully'
  };
};
