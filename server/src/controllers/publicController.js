import * as publicService from '../dal/services/publicService.js';
import { getWorkflowOverview } from '../dal/services/workflowService.js';

export const getPublicSettings = async (req, res, next) => {
  try {
    const data = await publicService.getPublicClubSettings();
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const listPublicMembers = async (req, res, next) => {
  try {
    const result = await publicService.listPublicMembers(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const listPublicProjects = async (req, res, next) => {
  try {
    const result = await publicService.listPublicProjects(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const getPublicProjectById = async (req, res, next) => {
  try {
    const data = await publicService.getPublicProjectById(req.params.id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const listPublicMeetings = async (req, res, next) => {
  try {
    const result = await publicService.listPublicMeetings(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const listPublicNews = async (req, res, next) => {
  try {
    const result = await publicService.listPublicNews(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const getPublicNewsBySlug = async (req, res, next) => {
  try {
    const data = await publicService.getPublicNewsBySlug(req.params.slug);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const listPublicPages = async (req, res, next) => {
  try {
    const data = await publicService.listPublicPages();
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const getPublicPageBySlug = async (req, res, next) => {
  try {
    const data = await publicService.getPublicPageBySlug(req.params.slug);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const submitPublicEnquiry = async (req, res, next) => {
  try {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';
    const result = await publicService.submitPublicEnquiry(req.body, clientIp);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const getSystemWorkflow = async (req, res, next) => {
  try {
    const overview = await getWorkflowOverview();
    res.status(200).json({
      success: true,
      data: overview
    });
  } catch (err) {
    next(err);
  }
};

export const unsubscribeReminders = async (req, res, next) => {
  try {
    const result = await publicService.unsubscribeMemberReminders(req.body.token);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};
