import { User } from '../../models/index.js';

/**
 * User Repository (DAL)
 * Encapsulates raw database queries for the User collection.
 */
export const findUserByEmail = async (email, includePassword = false) => {
  const query = User.findOne({ email: email.toLowerCase().trim() }).populate('roleId');
  if (includePassword) {
    query.select('+passwordHash');
  }
  return query.exec();
};

export const findUserById = async (id, includePassword = false) => {
  const query = User.findById(id).populate('roleId');
  if (includePassword) {
    query.select('+passwordHash');
  }
  return query.exec();
};

export const createUser = async (userData) => {
  return User.create(userData);
};

export const updateUserById = async (id, updateData) => {
  return User.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).populate('roleId');
};

export const listUsers = async (filter = {}, { page = 1, limit = 25 } = {}) => {
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('roleId', 'name description permissions isSystemRole')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter)
  ]);

  return {
    users,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const countActiveSuperAdmins = async (superAdminRoleId) => {
  return User.countDocuments({
    roleId: superAdminRoleId,
    isActive: true
  });
};
