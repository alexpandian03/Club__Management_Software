import * as newsRepo from '../repositories/newsRepository.js';
import { isReservedSlug } from '../../validators/pageValidators.js';
import { generateSlug } from './dynamicPageService.js';
import { sanitizeTipTapHtml } from '../../utils/sanitizer.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';
import { escapeRegex } from '../../utils/regexHelper.js';

export const listNews = async (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }
  if (query.category) {
    filter.category = query.category.trim();
  }
  if (query.tag) {
    filter.tags = query.tag.toLowerCase().trim();
  }
  if (query.search) {
    const searchRegex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: searchRegex }, { slug: searchRegex }];
  }

  const { data, total } = await newsRepo.findNewsArticles({
    filter,
    skip,
    limit,
    sort: { publishedAt: -1, createdAt: -1 }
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

export const getNewsById = async (id) => {
  const article = await newsRepo.findNewsById(id);
  if (!article) {
    const err = new Error('News article not found.');
    err.statusCode = 404;
    err.code = 'ARTICLE_NOT_FOUND';
    throw err;
  }
  return article;
};

export const createNews = async (newsData, userId) => {
  const finalSlug = (newsData.slug ? newsData.slug.toLowerCase().trim() : generateSlug(newsData.title));

  if (!finalSlug) {
    const err = new Error('Unable to generate a valid slug from article title.');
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

  const existing = await newsRepo.findNewsBySlug(finalSlug);
  if (existing) {
    const err = new Error(`An article with slug '${finalSlug}' already exists.`);
    err.statusCode = 409;
    err.code = 'SLUG_EXISTS';
    throw err;
  }

  const sanitizedContent = sanitizeTipTapHtml(newsData.contentHtml);
  const publishedAt = newsData.status === 'Published' ? new Date() : null;
  const authorId = newsData.authorId || userId;

  try {
    const newArticle = await newsRepo.createNews({
      ...newsData,
      slug: finalSlug,
      authorId,
      contentHtml: sanitizedContent,
      publishedAt,
      createdBy: userId,
      updatedBy: userId
    });

    const created = await newsRepo.findNewsById(newArticle._id);
    invalidateCacheByTag('news');
    return created;
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error(`An article with slug '${finalSlug}' already exists.`);
      err.statusCode = 409;
      err.code = 'SLUG_EXISTS';
      throw err;
    }
    throw error;
  }
};

export const updateNews = async (id, updateData, userId) => {
  const existing = await newsRepo.findNewsById(id);
  if (!existing) {
    const err = new Error('News article not found.');
    err.statusCode = 404;
    err.code = 'ARTICLE_NOT_FOUND';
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
    const slugCollision = await newsRepo.findNewsBySlug(finalSlug);
    if (slugCollision && String(slugCollision._id) !== String(id)) {
      const err = new Error(`An article with slug '${finalSlug}' already exists.`);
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
    updates.publishedAt = existing.publishedAt || new Date();
  }

  try {
    const updated = await newsRepo.updateNewsById(id, updates);
    invalidateCacheByTag('news');
    return updated;
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error('An article with this slug already exists.');
      err.statusCode = 409;
      err.code = 'SLUG_EXISTS';
      throw err;
    }
    throw error;
  }
};

export const archiveNews = async (id, userId) => {
  const existing = await newsRepo.findNewsById(id);
  if (!existing) {
    const err = new Error('News article not found.');
    err.statusCode = 404;
    err.code = 'ARTICLE_NOT_FOUND';
    throw err;
  }

  const updated = await newsRepo.updateNewsById(id, {
    status: 'Archived',
    updatedBy: userId
  });

  invalidateCacheByTag('news');
  return updated;
};
