import {
  createProject as createProjectService,
  getProjectById as getProjectByIdService,
  listProjects as listProjectsService,
  updateProject as updateProjectService,
  deleteProject as deleteProjectService
} from '../dal/services/projectService.js';

export const createProject = async (req, res, next) => {
  try {
    const data = await createProjectService(req.body, req.user);
    res.status(201).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const getProject = async (req, res, next) => {
  try {
    const data = await getProjectByIdService(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const listProjects = async (req, res, next) => {
  try {
    const result = await listProjectsService(req.query, req.user);
    res.status(200).json({
      success: true,
      data: result.docs,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages
      }
    });
  } catch (err) {
    next(err);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const data = await updateProjectService(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    const result = await deleteProjectService(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};
