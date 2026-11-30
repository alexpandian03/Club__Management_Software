import { uploadMediaFile } from '../../utils/storageAdapter.js';

export const handleUpload = async ({ buffer, folder, mimeType, extension }) => {
  return uploadMediaFile(buffer, folder, { mimeType, extension });
};
