import {
  Member,
  Project,
  Meeting,
  NewsArticle,
  DynamicPage,
  Enquiry
} from '../../models/index.js';
import { buildProjectStatusFilter } from '../../utils/dateHelper.js';

export const findPublicMembers = async ({ filter = {}, skip = 0, limit = 20 }) => {
  const finalFilter = {
    ...filter,
    isApprovedForWebsite: true,
    status: 'Active'
  };

  const [data, total] = await Promise.all([
    Member.aggregate([
      { $match: finalFilter },
      {
        $addFields: {
          rolePriority: {
            $switch: {
              branches: [
                {
                  case: { $eq: [{ $toLower: { $trim: { input: { $ifNull: ['$clubRole', ''] } } } }, 'president'] },
                  then: 1
                },
                {
                  case: { $eq: [{ $toLower: { $trim: { input: { $ifNull: ['$clubRole', ''] } } } }, 'vice president'] },
                  then: 2
                },
                {
                  case: { $eq: [{ $toLower: { $trim: { input: { $ifNull: ['$clubRole', ''] } } } }, 'treasurer'] },
                  then: 3
                },
                {
                  case: { $eq: [{ $toLower: { $trim: { input: { $ifNull: ['$clubRole', ''] } } } }, 'secretary'] },
                  then: 4
                }
              ],
              default: 5
            }
          }
        }
      },
      { $sort: { rolePriority: 1, lastName: 1, firstName: 1 } },
      { $skip: skip },
      { $limit: limit },
      { $project: { rolePriority: 0 } }
    ]),
    Member.countDocuments(finalFilter)
  ]);

  return { data, total };
};

export const findPublicProjects = async ({ filter = {}, skip = 0, limit = 20 }) => {
  const { status, ...restFilter } = filter;
  const finalFilter = {
    ...restFilter,
    ...(status ? buildProjectStatusFilter(status) : {}),
    isApprovedForWebsite: true,
    isDeleted: false
  };

  const [data, total] = await Promise.all([
    Project.find(finalFilter)
      .populate('chairmanId', 'firstName lastName')
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Project.countDocuments(finalFilter)
  ]);

  return { data, total };
};

export const findPublicProjectById = async (id) => {
  return Project.findOne({
    _id: id,
    isApprovedForWebsite: true,
    isDeleted: false
  })
    .populate('chairmanId', 'firstName lastName')
    .lean();
};

export const findPublicMeetings = async ({ filter = {}, skip = 0, limit = 20 }) => {
  const finalFilter = {
    ...filter,
    isApprovedForWebsite: true,
    isDeleted: false
  };

  const [data, total] = await Promise.all([
    Meeting.find(finalFilter)
      .sort({ meetingDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Meeting.countDocuments(finalFilter)
  ]);

  return { data, total };
};

export const findPublicNews = async ({ filter = {}, skip = 0, limit = 20 }) => {
  const finalFilter = {
    ...filter,
    status: 'Published'
  };

  const [data, total] = await Promise.all([
    NewsArticle.find(finalFilter)
      .populate({
        path: 'authorId',
        select: 'roleId memberId',
        populate: [
          { path: 'roleId', select: 'name' },
          { path: 'memberId', select: 'firstName lastName' }
        ]
      })
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    NewsArticle.countDocuments(finalFilter)
  ]);

  return { data, total };
};

export const findPublicNewsBySlug = async (slug) => {
  return NewsArticle.findOne({
    slug: String(slug).toLowerCase().trim(),
    status: 'Published'
  })
    .populate({
      path: 'authorId',
      select: 'roleId memberId',
      populate: [
        { path: 'roleId', select: 'name' },
        { path: 'memberId', select: 'firstName lastName' }
      ]
    })
    .lean();
};

export const findPublicPageBySlug = async (slug) => {
  return DynamicPage.findOne({
    slug: String(slug).toLowerCase().trim(),
    status: 'Published'
  }).lean();
};

export const findPublicPages = async () => {
  return DynamicPage.find({ status: 'Published' })
    .select('title slug publishedAt createdAt')
    .sort({ title: 1 })
    .lean();
};

export const createPublicEnquiry = async (enquiryData) => {
  return Enquiry.create(enquiryData);
};
