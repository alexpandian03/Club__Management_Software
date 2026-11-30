import ClubSettings from '../../models/ClubSettings.js';

export const findClubSettings = async () => {
  return ClubSettings.findOne().lean();
};

export const updateClubSettingsDocument = async (updateData) => {
  return ClubSettings.findOneAndUpdate({}, { $set: updateData }, { new: true, runValidators: true }).lean();
};
