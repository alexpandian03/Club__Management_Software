import { Role } from '../../models/index.js';

/**
 * Role Repository (DAL)
 * Encapsulates raw database queries for the Role collection.
 */
export const findRoleById = async (id) => {
  return Role.findById(id).lean();
};

export const findRoleByName = async (name) => {
  return Role.findOne({ name }).lean();
};

export const listRoles = async () => {
  return Role.find().sort({ createdAt: 1 }).lean();
};

export const updateRoleById = async (id, updateData) => {
  return Role.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).lean();
};
