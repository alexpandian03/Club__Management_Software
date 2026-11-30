import { getAllRoles, updateRolePermissions } from '../dal/services/roleService.js';

export const handleListRoles = async (req, res, next) => {
  try {
    const roles = await getAllRoles();
    return res.status(200).json({
      success: true,
      data: roles
    });
  } catch (err) {
    next(err);
  }
};

export const handleUpdateRole = async (req, res, next) => {
  try {
    const { permissions } = req.body;
    const updated = await updateRolePermissions(req.params.id, permissions);
    return res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    next(err);
  }
};
