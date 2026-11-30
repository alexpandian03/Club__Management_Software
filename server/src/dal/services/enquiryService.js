import * as enquiryRepo from '../repositories/enquiryRepository.js';
import { findMemberById } from '../repositories/memberRepository.js';
import { escapeRegex } from '../../utils/regexHelper.js';

export const resolveUserDisplayName = async (user) => {
  if (!user) return 'Staff';

  if (user.memberId) {
    try {
      const member = await findMemberById(user.memberId);
      if (member && (member.firstName || member.lastName)) {
        const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim();
        if (fullName) return fullName;
      }
    } catch {
      // ignore error, fall back to role name
    }
  }

  if (user.roleId && typeof user.roleId === 'object' && user.roleId.name) {
    return user.roleId.name;
  }

  return 'Staff';
};

export const listEnquiries = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const searchRegex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [
      { name: searchRegex },
      { email: searchRegex },
      { phone: searchRegex },
      { subject: searchRegex }
    ];
  }

  const { data, total } = await enquiryRepo.findEnquiries({
    filter,
    skip,
    limit,
    sort: { createdAt: -1 }
  });

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const getEnquiryById = async (id) => {
  const enquiry = await enquiryRepo.findEnquiryById(id);
  if (!enquiry) {
    const err = new Error('Enquiry not found.');
    err.statusCode = 404;
    err.code = 'ENQUIRY_NOT_FOUND';
    throw err;
  }
  return enquiry;
};

export const updateEnquiryStatus = async (id, { status, note }, user) => {
  const existing = await enquiryRepo.findEnquiryById(id);
  if (!existing) {
    const err = new Error('Enquiry not found.');
    err.statusCode = 404;
    err.code = 'ENQUIRY_NOT_FOUND';
    throw err;
  }

  let noteEntry = null;
  if (note && note.trim()) {
    const authorName = await resolveUserDisplayName(user);
    noteEntry = {
      authorId: user._id,
      authorName,
      note: note.trim(),
      createdAt: new Date()
    };
  }

  const updated = await enquiryRepo.updateEnquiryStatusAndAddNote(id, {
    status,
    noteEntry
  });

  return updated;
};

export const getEnquiryCounts = async () => {
  const rows = await enquiryRepo.countEnquiriesByStatus();
  const counts = {
    New: 0,
    'In Progress': 0,
    Resolved: 0,
    Archived: 0,
    total: 0
  };

  for (const row of rows) {
    if (row._id && Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
    }
    counts.total += row.count || 0;
  }

  return counts;
};
