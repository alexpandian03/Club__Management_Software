import * as newsService from '../dal/services/newsService.js';

export const listNews = async (req, res, next) => {
  try {
    const result = await newsService.listNews(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const getNewsById = async (req, res, next) => {
  try {
    const data = await newsService.getNewsById(req.params.id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const createNews = async (req, res, next) => {
  try {
    const data = await newsService.createNews(req.body, req.user._id);
    res.status(201).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const updateNews = async (req, res, next) => {
  try {
    const data = await newsService.updateNews(req.params.id, req.body, req.user._id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const deleteNews = async (req, res, next) => {
  try {
    const data = await newsService.archiveNews(req.params.id, req.user._id);
    res.status(200).json({
      success: true,
      message: 'News article archived successfully.',
      data
    });
  } catch (err) {
    next(err);
  }
};
