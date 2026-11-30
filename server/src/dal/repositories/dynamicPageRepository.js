import DynamicPage from '../../models/DynamicPage.js';

export const findPages = async ({ filter = {}, skip = 0, limit = 20, sort = { createdAt: -1 } }) => {
  const [data, total] = await Promise.all([
    DynamicPage.find(filter)
      .populate('createdBy', 'email')
      .populate('updatedBy', 'email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    DynamicPage.countDocuments(filter)
  ]);

  return { data, total };
};

export const findPageById = async (id) => {
  return DynamicPage.findById(id)
    .populate('createdBy', 'email')
    .populate('updatedBy', 'email')
    .lean();
};

export const findPageDocById = async (id) => {
  return DynamicPage.findById(id);
};

export const findPageBySlug = async (slug) => {
  return DynamicPage.findOne({ slug: slug.toLowerCase().trim() }).lean();
};

export const createPage = async (pageData) => {
  return DynamicPage.create(pageData);
};

export const updatePageById = async (id, updateData) => {
  return DynamicPage.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true })
    .populate('createdBy', 'email')
    .populate('updatedBy', 'email')
    .lean();
};
