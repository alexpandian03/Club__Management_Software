import NewsArticle from '../../models/NewsArticle.js';

export const findNewsArticles = async ({ filter = {}, skip = 0, limit = 20, sort = { publishedAt: -1, createdAt: -1 } }) => {
  const [data, total] = await Promise.all([
    NewsArticle.find(filter)
      .populate('authorId', 'email memberId')
      .populate('createdBy', 'email')
      .populate('updatedBy', 'email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    NewsArticle.countDocuments(filter)
  ]);

  return { data, total };
};

export const findNewsById = async (id) => {
  return NewsArticle.findById(id)
    .populate('authorId', 'email memberId')
    .populate('createdBy', 'email')
    .populate('updatedBy', 'email')
    .lean();
};

export const findNewsBySlug = async (slug) => {
  return NewsArticle.findOne({ slug: slug.toLowerCase().trim() }).lean();
};

export const createNews = async (articleData) => {
  return NewsArticle.create(articleData);
};

export const updateNewsById = async (id, updateData) => {
  return NewsArticle.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true })
    .populate('authorId', 'email memberId')
    .populate('createdBy', 'email')
    .populate('updatedBy', 'email')
    .lean();
};
