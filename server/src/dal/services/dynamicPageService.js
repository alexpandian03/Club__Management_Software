import * as dynamicPageRepo from '../repositories/dynamicPageRepository.js';
import { isReservedSlug } from '../../validators/pageValidators.js';
import { sanitizeTipTapHtml } from '../../utils/sanitizer.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';
import { escapeRegex } from '../../utils/regexHelper.js';

export const generateSlug = (text) => {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const listPages = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const searchRegex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: searchRegex }, { slug: searchRegex }];
  }

  const { data, total } = await dynamicPageRepo.findPages({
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

export const getPageById = async (id) => {
  const page = await dynamicPageRepo.findPageById(id);
  if (!page) {
    const err = new Error('Page not found.');
    err.statusCode = 404;
    err.code = 'PAGE_NOT_FOUND';
    throw err;
  }
  return page;
};

export const createPage = async (pageData, userId) => {
  const finalSlug = (pageData.slug ? pageData.slug.toLowerCase().trim() : generateSlug(pageData.title));

  if (!finalSlug) {
    const err = new Error('Unable to generate a valid slug from page title.');
    err.statusCode = 400;
    err.code = 'INVALID_SLUG';
    throw err;
  }

  if (isReservedSlug(finalSlug)) {
    const err = new Error(`Slug '${finalSlug}' is a reserved system route.`);
    err.statusCode = 400;
    err.code = 'RESERVED_SLUG';
    throw err;
  }

  const existing = await dynamicPageRepo.findPageBySlug(finalSlug);
  if (existing) {
    const err = new Error(`A page with slug '${finalSlug}' already exists.`);
    err.statusCode = 409;
    err.code = 'SLUG_EXISTS';
    throw err;
  }

  const sanitizedContent = sanitizeTipTapHtml(pageData.contentHtml);
  const publishedAt = pageData.status === 'Published' ? new Date() : null;

  try {
    const newPage = await dynamicPageRepo.createPage({
      ...pageData,
      slug: finalSlug,
      contentHtml: sanitizedContent,
      publishedAt,
      createdBy: userId,
      updatedBy: userId
    });

    const created = await dynamicPageRepo.findPageById(newPage._id);
    invalidateCacheByTag('pages');
    return created;
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error(`A page with slug '${finalSlug}' already exists.`);
      err.statusCode = 409;
      err.code = 'SLUG_EXISTS';
      throw err;
    }
    throw error;
  }
};

export const updatePage = async (id, updateData, userId) => {
  const existingPage = await dynamicPageRepo.findPageById(id);
  if (!existingPage) {
    const err = new Error('Page not found.');
    err.statusCode = 404;
    err.code = 'PAGE_NOT_FOUND';
    throw err;
  }

  const updates = { ...updateData, updatedBy: userId };

  if (updateData.slug) {
    const finalSlug = updateData.slug.toLowerCase().trim();
    if (isReservedSlug(finalSlug)) {
      const err = new Error(`Slug '${finalSlug}' is a reserved system route.`);
      err.statusCode = 400;
      err.code = 'RESERVED_SLUG';
      throw err;
    }
    const slugCollision = await dynamicPageRepo.findPageBySlug(finalSlug);
    if (slugCollision && String(slugCollision._id) !== String(id)) {
      const err = new Error(`A page with slug '${finalSlug}' already exists.`);
      err.statusCode = 409;
      err.code = 'SLUG_EXISTS';
      throw err;
    }
    updates.slug = finalSlug;
  }

  if (updateData.contentHtml !== undefined) {
    updates.contentHtml = sanitizeTipTapHtml(updateData.contentHtml);
  }

  if (updateData.status === 'Published') {
    updates.publishedAt = existingPage.publishedAt || new Date();
  }

  try {
    const updated = await dynamicPageRepo.updatePageById(id, updates);
    invalidateCacheByTag('pages');
    return updated;
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error('A page with this slug already exists.');
      err.statusCode = 409;
      err.code = 'SLUG_EXISTS';
      throw err;
    }
    throw error;
  }
};

export const archivePage = async (id, userId) => {
  const existingPage = await dynamicPageRepo.findPageById(id);
  if (!existingPage) {
    const err = new Error('Page not found.');
    err.statusCode = 404;
    err.code = 'PAGE_NOT_FOUND';
    throw err;
  }

  const updated = await dynamicPageRepo.updatePageById(id, {
    status: 'Archived',
    updatedBy: userId
  });

  invalidateCacheByTag('pages');
  return updated;
};
