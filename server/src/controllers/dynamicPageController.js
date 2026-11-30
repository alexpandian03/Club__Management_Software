import * as dynamicPageService from '../dal/services/dynamicPageService.js';

export const listPages = async (req, res, next) => {
  try {
    const result = await dynamicPageService.listPages(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const getPageById = async (req, res, next) => {
  try {
    const data = await dynamicPageService.getPageById(req.params.id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const createPage = async (req, res, next) => {
  try {
    const data = await dynamicPageService.createPage(req.body, req.user._id);
    res.status(201).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const updatePage = async (req, res, next) => {
  try {
    const data = await dynamicPageService.updatePage(req.params.id, req.body, req.user._id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const deletePage = async (req, res, next) => {
  try {
    const data = await dynamicPageService.archivePage(req.params.id, req.user._id);
    res.status(200).json({
      success: true,
      message: 'Page archived successfully.',
      data
    });
  } catch (err) {
    next(err);
  }
};
