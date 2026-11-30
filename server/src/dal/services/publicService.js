import * as publicRepo from '../repositories/publicRepository.js';
import { getClub } from './clubService.js';
import { updateMemberById } from '../repositories/memberRepository.js';
import { sanitizeTipTapHtml } from '../../utils/sanitizer.js';
import { computeProjectStatus } from '../../utils/dateHelper.js';
import { verifyUnsubscribeToken } from '../../utils/unsubscribeToken.js';
import { enqueueEmail } from '../../services/notificationService.js';
import { logger } from '../../utils/logger.js';
import { getAdminBaseUrl } from '../../utils/urlHelper.js';

const ENQUIRY_ALERT_WINDOW_MS = 60 * 60 * 1000;
const MAX_ENQUIRY_ALERTS_PER_HOUR = 20;
let enquiryAlertTimestamps = [];
let suppressedEnquiryCount = 0;

export const resetEnquiryAlertLimiterState = () => {
  enquiryAlertTimestamps = [];
  suppressedEnquiryCount = 0;
};

export const escapeRegex = (str) => {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Positive Whitelist Projections
 * Guarantees zero sensitive data leakage by picking only explicitly allowed public fields.
 */
export const projectPublicSettings = (club) => {
  if (!club) {
    return {
      clubName: 'Club Management Software',
      motto: 'Service Above Self • We Serve',
      logoUrl: '',
      email: '',
      phone: '',
      address: '',
      contactPerson: '',
      officeInfo: '',
      websiteUrl: '',
      socialLinks: {},
      googleMapsUrl: ''
    };
  }

  return {
    clubName: club.clubName || '',
    motto: 'Service Above Self • We Serve',
    logoUrl: club.logoUrl || '',
    email: club.email || '',
    phone: club.phone || '',
    address: club.address || '',
    contactPerson: club.contactPerson || '',
    officeInfo: club.officeInfo || '',
    websiteUrl: club.websiteUrl || '',
    socialLinks: club.socialLinks || {},
    googleMapsUrl: club.googleMapsUrl || ''
  };
};

export const projectPublicMember = (member) => {
  return {
    firstName: member.firstName || '',
    lastName: member.lastName || '',
    title: member.title || '',
    clubRole: member.clubRole || '',
    businessName: member.businessName || '',
    businessClassification: member.businessClassification || '',
    profilePhotoUrl: member.profilePhotoUrl || ''
  };
};

export const projectPublicProject = (project) => {
  const chairmanName =
    project.chairmanId && typeof project.chairmanId === 'object'
      ? `${project.chairmanId.firstName || ''} ${project.chairmanId.lastName || ''}`.trim()
      : '';

  const sponsors = Array.isArray(project.sponsors)
    ? project.sponsors.map((s) => ({
        name: s.name || '',
        logoUrl: s.logoUrl || '',
        description: s.description || ''
      }))
    : [];

  return {
    _id: String(project._id),
    title: project.title || '',
    category: project.category || '',
    description: sanitizeTipTapHtml(project.description || ''),
    venue: project.venue || '',
    startDate: project.startDate,
    endDate: project.endDate,
    startTime: project.startTime || '',
    endTime: project.endTime || '',
    status: computeProjectStatus(project.startDate, project.endDate),
    photos: project.photos || [],
    beneficiaryCount: project.beneficiaryCount || 0,
    manHours: project.manHours || 0,
    sponsors,
    chairmanName
  };
};

export const projectPublicMeeting = (meeting) => {
  const sponsors = Array.isArray(meeting.sponsors)
    ? meeting.sponsors.map((s) => ({
        name: s.name || '',
        logoUrl: s.logoUrl || '',
        description: s.description || ''
      }))
    : [];

  const specialGuests = Array.isArray(meeting.specialGuests)
    ? meeting.specialGuests.map((g) => ({
        name: g.name || '',
        designation: g.designation || '',
        organization: g.organization || '',
        invitedBy: g.invitedBy || ''
      }))
    : [];

  return {
    _id: String(meeting._id),
    title: meeting.title || '',
    meetingType: meeting.meetingType || 'Regular',
    meetingDate: meeting.meetingDate,
    startTime: meeting.startTime || '',
    endTime: meeting.endTime || '',
    venue: meeting.venue || '',
    description: meeting.description || '',
    photos: meeting.photos || [],
    sponsors,
    specialGuests
  };
};

export const projectPublicNews = (article) => {
  let authorName = 'Staff';
  if (article.authorId && typeof article.authorId === 'object') {
    if (article.authorId.memberId && typeof article.authorId.memberId === 'object') {
      authorName = `${article.authorId.memberId.firstName || ''} ${article.authorId.memberId.lastName || ''}`.trim();
    } else if (article.authorId.roleId?.name) {
      authorName = article.authorId.roleId.name;
    }
  }

  return {
    _id: String(article._id),
    title: article.title || '',
    slug: article.slug || '',
    featuredImageUrl: article.featuredImageUrl || '',
    contentHtml: sanitizeTipTapHtml(article.contentHtml || ''),
    authorName,
    category: article.category || 'News',
    tags: article.tags || [],
    publishedAt: article.publishedAt || article.createdAt
  };
};

export const projectPublicPage = (page) => {
  return {
    _id: String(page._id),
    title: page.title || '',
    slug: page.slug || '',
    contentHtml: sanitizeTipTapHtml(page.contentHtml || ''),
    heroImageUrl: page.heroImageUrl || '',
    gallery: page.gallery || [],
    buttons: (page.buttons || []).map((b) => ({ label: b.label, url: b.url })),
    seo: {
      metaTitle: page.seo?.metaTitle || '',
      metaDescription: page.seo?.metaDescription || '',
      ogImageUrl: page.seo?.ogImageUrl || ''
    },
    publishedAt: page.publishedAt || page.createdAt
  };
};

// ==========================================
// Service Methods
// ==========================================

export const getPublicClubSettings = async () => {
  const club = await getClub();
  return projectPublicSettings(club);
};

export const listPublicMembers = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.search) {
    const escaped = escapeRegex(query.search.trim());
    const searchRegex = new RegExp(escaped, 'i');
    filter.$or = [
      { firstName: searchRegex },
      { lastName: searchRegex },
      { businessName: searchRegex },
      { businessClassification: searchRegex }
    ];
  }

  const { data, total } = await publicRepo.findPublicMembers({
    filter,
    skip,
    limit
  });

  return {
    data: data.map(projectPublicMember),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const listPublicProjects = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }

  const { data, total } = await publicRepo.findPublicProjects({
    filter,
    skip,
    limit
  });

  return {
    data: data.map(projectPublicProject),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const getPublicProjectById = async (id) => {
  const project = await publicRepo.findPublicProjectById(id);
  if (!project) {
    const err = new Error('Resource not found.');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }
  return projectPublicProject(project);
};

export const listPublicMeetings = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const { data, total } = await publicRepo.findPublicMeetings({
    filter: {},
    skip,
    limit
  });

  return {
    data: data.map(projectPublicMeeting),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const listPublicNews = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.category) {
    filter.category = query.category.trim();
  }
  if (query.search) {
    const escaped = escapeRegex(query.search.trim());
    filter.title = new RegExp(escaped, 'i');
  }

  const { data, total } = await publicRepo.findPublicNews({
    filter,
    skip,
    limit
  });

  return {
    data: data.map(projectPublicNews),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const getPublicNewsBySlug = async (slug) => {
  const article = await publicRepo.findPublicNewsBySlug(slug);
  if (!article) {
    const err = new Error('Resource not found.');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }
  return projectPublicNews(article);
};

export const listPublicPages = async () => {
  const pages = await publicRepo.findPublicPages();
  return pages.map((p) => ({
    _id: String(p._id),
    title: p.title || '',
    slug: p.slug || ''
  }));
};

export const getPublicPageBySlug = async (slug) => {
  const page = await publicRepo.findPublicPageBySlug(slug);
  if (!page) {
    const err = new Error('Resource not found.');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }
  return projectPublicPage(page);
};

export const submitPublicEnquiry = async (payload, clientIp = '') => {
  // Honeypot check: If website_hp is filled, silently discard and return 200 success
  if (payload.website_hp && String(payload.website_hp).trim().length > 0) {
    return {
      success: true,
      message: 'Enquiry submitted successfully.'
    };
  }

  // Store in database with status New
  const createdEnquiry = await publicRepo.createPublicEnquiry({
    name: payload.name.trim(),
    email: payload.email.toLowerCase().trim(),
    phone: payload.phone ? payload.phone.trim() : '',
    subject: payload.subject.trim(),
    message: payload.message.trim(),
    status: 'New',
    ipAddress: clientIp
  });

  // Queue enquiry alert asynchronously; never fail or alter visitor response on error
  try {
    const club = await getClub();
    const recipients = Array.isArray(club?.enquiryNotificationEmails)
      ? club.enquiryNotificationEmails.map((e) => String(e).trim()).filter(Boolean)
      : [];

    if (recipients.length > 0) {
      const now = Date.now();
      enquiryAlertTimestamps = enquiryAlertTimestamps.filter((ts) => now - ts < ENQUIRY_ALERT_WINDOW_MS);

      if (enquiryAlertTimestamps.length >= MAX_ENQUIRY_ALERTS_PER_HOUR) {
        suppressedEnquiryCount += 1;
      } else {
        const extraCount = suppressedEnquiryCount;
        suppressedEnquiryCount = 0;
        enquiryAlertTimestamps.push(now);

        const adminUrl = getAdminBaseUrl();
        await enqueueEmail({
          type: 'ENQUIRY_ALERT',
          to: recipients.join(', '),
          templateData: {
            enquirySummary: {
              name: createdEnquiry.name,
              email: createdEnquiry.email,
              phone: createdEnquiry.phone,
              subject: createdEnquiry.subject,
              message: createdEnquiry.message,
              createdAt: createdEnquiry.createdAt || new Date()
            },
            adminEnquiriesUrl: `${adminUrl}/admin/enquiries`,
            extraCount
          }
        });
      }
    }
  } catch (alertErr) {
    logger.error({ err: alertErr?.message || 'Enquiry alert error' }, 'Failed to queue enquiry alert email');
  }

  return {
    success: true,
    message: 'Enquiry submitted successfully.'
  };
};

export const unsubscribeMemberReminders = async (token) => {
  const verified = verifyUnsubscribeToken(token);
  if (!verified) {
    const err = new Error('Invalid or tampered unsubscribe link.');
    err.status = 400;
    err.code = 'INVALID_UNSUBSCRIBE_TOKEN';
    throw err;
  }

  const updated = await updateMemberById(verified.memberId, { emailOptOut: true });
  if (!updated) {
    const err = new Error('Invalid or tampered unsubscribe link.');
    err.status = 400;
    err.code = 'INVALID_UNSUBSCRIBE_TOKEN';
    throw err;
  }

  return {
    success: true,
    message: 'You have been unsubscribed from subscription reminder emails.'
  };
};
