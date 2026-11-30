import {
  findMembers,
  findAllMembersMatching,
  findMemberById,
  findMemberByEmail,
  createMember,
  updateMemberById
} from '../repositories/memberRepository.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';

export const escapeRegex = (str) => {
  if (typeof str !== 'string') return '';
  return str.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
};

const buildMemberFilter = (query = {}) => {
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.membershipType) {
    filter.membershipType = query.membershipType;
  }

  if (query.search && query.search.trim()) {
    const rawSearch = query.search.trim();
    const escaped = escapeRegex(rawSearch);
    const regex = new RegExp(escaped, 'i');
    const words = rawSearch.split(/\s+/).map(escapeRegex).filter(Boolean);

    const searchConditions = [
      { firstName: regex },
      { lastName: regex },
      { title: regex },
      { businessClassification: regex },
      { businessName: regex }
    ];

    if (words.length > 1) {
      searchConditions.push({
        $and: [
          { firstName: new RegExp(words[0], 'i') },
          { lastName: new RegExp(words[1], 'i') }
        ]
      });
    }

    filter.$or = searchConditions;
  }

  return filter;
};

export const listMembers = async (query = {}) => {
  const filter = buildMemberFilter(query);

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const { data, total } = await findMembers(filter, {
    skip,
    limit,
    sort: { lastName: 1, firstName: 1 }
  });

  const totalPages = Math.ceil(total / limit) || 1;

  return {
    members: data,
    meta: {
      page,
      limit,
      total,
      totalPages
    }
  };
};

export const getMemberById = async (id) => {
  const member = await findMemberById(id);
  if (!member) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }
  return member;
};

export const registerMember = async (memberData, userId) => {
  if (memberData.email && memberData.email.trim()) {
    const normalizedEmail = memberData.email.toLowerCase().trim();
    const existing = await findMemberByEmail(normalizedEmail);
    if (existing) {
      const err = new Error('A member with this email address already exists.');
      err.statusCode = 409;
      err.code = 'CONFLICT';
      throw err;
    }
  }

  const payload = {
    ...memberData,
    createdBy: userId,
    updatedBy: userId
  };

  if (payload.isApprovedForWebsite) {
    payload.consentRecordedAt = payload.consentRecordedAt || new Date();
  } else {
    payload.consentRecordedAt = null;
  }

  const created = await createMember(payload);
  invalidateCacheByTag('members');
  invalidateCacheByTag('projects');
  invalidateCacheByTag('news');
  return created;
};

export const updateMember = async (id, updateData, userId) => {
  const existing = await findMemberById(id);
  if (!existing) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (updateData.email && updateData.email.trim()) {
    const normalizedEmail = updateData.email.toLowerCase().trim();
    if (existing.email !== normalizedEmail) {
      const emailConflict = await findMemberByEmail(normalizedEmail);
      if (emailConflict && emailConflict._id.toString() !== id) {
        const err = new Error('A member with this email address already exists.');
        err.statusCode = 409;
        err.code = 'CONFLICT';
        throw err;
      }
    }
  }

  const payload = {
    ...updateData,
    updatedBy: userId
  };

  if (payload.isApprovedForWebsite !== undefined) {
    if (payload.isApprovedForWebsite) {
      payload.consentRecordedAt = existing.consentRecordedAt || new Date();
    } else {
      payload.consentRecordedAt = null;
    }
  }

  const updated = await updateMemberById(id, payload);
  invalidateCacheByTag('members');
  invalidateCacheByTag('projects');
  invalidateCacheByTag('news');
  return updated;
};

export const deactivateMember = async (id, reason, userId) => {
  const existing = await findMemberById(id);
  if (!existing) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (existing.status === 'Deactivated') {
    const err = new Error('Member is already deactivated.');
    err.statusCode = 422;
    err.code = 'MEMBER_ALREADY_DEACTIVATED';
    throw err;
  }

  const updatePayload = {
    status: 'Deactivated',
    deactivatedBy: userId,
    deactivatedAt: new Date(),
    deactivationReason: reason,
    updatedBy: userId
  };

  const deactivated = await updateMemberById(id, updatePayload);
  invalidateCacheByTag('members');
  invalidateCacheByTag('projects');
  invalidateCacheByTag('news');
  return deactivated;
};

export const reactivateMember = async (id, userId) => {
  const existing = await findMemberById(id);
  if (!existing) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (existing.status !== 'Deactivated') {
    const err = new Error('Member is not deactivated.');
    err.statusCode = 422;
    err.code = 'MEMBER_NOT_DEACTIVATED';
    throw err;
  }

  const updatePayload = {
    status: 'Active',
    reactivatedBy: userId,
    reactivatedAt: new Date(),
    updatedBy: userId
  };

  const reactivated = await updateMemberById(id, updatePayload);
  invalidateCacheByTag('members');
  invalidateCacheByTag('projects');
  invalidateCacheByTag('news');
  return reactivated;
};

const sanitizeCsvCell = (val) => {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  // CSV Injection prevention: prepend single quote if starting with formula triggers
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const exportMembersCsv = async (query = {}) => {
  const filter = buildMemberFilter(query);
  const members = await findAllMembersMatching(filter, { lastName: 1, firstName: 1 });

  const headers = [
    'Member ID',
    'First Name',
    'Last Name',
    'Title',
    'Phone',
    'Email',
    'Membership Type',
    'Status',
    'Joining Date',
    'Business Name',
    'Business Classification',
    'Address',
    'Website Directory Consent'
  ];

  const rows = members.map((m) => [
    sanitizeCsvCell(m._id),
    sanitizeCsvCell(m.firstName),
    sanitizeCsvCell(m.lastName),
    sanitizeCsvCell(m.title),
    sanitizeCsvCell(m.phone),
    sanitizeCsvCell(m.email || ''),
    sanitizeCsvCell(m.membershipType),
    sanitizeCsvCell(m.status),
    sanitizeCsvCell(m.joiningDate ? new Date(m.joiningDate).toISOString().split('T')[0] : ''),
    sanitizeCsvCell(m.businessName),
    sanitizeCsvCell(m.businessClassification),
    sanitizeCsvCell(m.address),
    sanitizeCsvCell(m.isApprovedForWebsite ? 'Yes' : 'No')
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  return csvContent;
};
