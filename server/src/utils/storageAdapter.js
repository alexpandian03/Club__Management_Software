import crypto from 'crypto';
import cloudinary from 'cloudinary';
import { getCloudinaryCloudName, isValidCloudinaryUrl } from './cloudinaryHelper.js';

export const ALLOWED_UPLOAD_FOLDERS = Object.freeze([
  'members',
  'projects',
  'meetings',
  'news',
  'pages',
  'receipts',
  'club'
]);

export const PDF_ALLOWED_FOLDERS = Object.freeze([
  'receipts',
  'projects',
  'meetings'
]);

/**
 * Returns the namespaced storage folder prefix.
 * Reads from process.env.CLOUDINARY_FOLDER_PREFIX.
 * Invariant: Media paths must use getStorageFolder(subfolder) reading from env.
 */
export const getStorageFolder = (subfolder) => {
  const prefix = process.env.CLOUDINARY_FOLDER_PREFIX || 'club_mgmt_dev';
  return `${prefix}/${subfolder}`;
};

/**
 * Configures Cloudinary SDK with environment credentials
 */
const configureCloudinary = () => {
  if (process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    cloudinary.v2.config({
      cloud_name: getCloudinaryCloudName(),
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });
  }
};

/**
 * Default Cloudinary Storage Implementation
 */
const defaultCloudinaryStorage = {
  async upload(buffer, folder, { mimeType, extension }) {
    const cloudName = getCloudinaryCloudName();
    const publicId = crypto.randomUUID();
    const targetFolder = getStorageFolder(folder);
    const isPdf = mimeType === 'application/pdf' || extension === 'pdf';
    const resourceType = isPdf ? 'raw' : 'image';

    // If real Cloudinary credentials are not configured or in test environment, return mock structure
    if (process.env.NODE_ENV === 'test' || !process.env.CLOUDINARY_API_KEY) {
      const url = `https://res.cloudinary.com/${cloudName}/${resourceType}/upload/v1/${targetFolder}/${publicId}.${extension}`;
      return {
        url,
        publicId: `${targetFolder}/${publicId}`,
        bytes: buffer.length,
        format: extension
      };
    }

    configureCloudinary();

    try {
      return await new Promise((resolve, reject) => {
        try {
          const uploadStream = cloudinary.v2.uploader.upload_stream(
            {
              folder: targetFolder,
              public_id: publicId,
              resource_type: resourceType,
              format: extension
            },
            (error, result) => {
              if (error) return reject(error);
              resolve({
                url: result.secure_url,
                publicId: result.public_id,
                bytes: result.bytes || buffer.length,
                format: result.format || extension
              });
            }
          );
          uploadStream.end(buffer);
        } catch (streamErr) {
          reject(streamErr);
        }
      });
    } catch (err) {
      const detailedMessage =
        err?.error?.message ||
        err?.message ||
        'Upload failed. Please verify Cloudinary credentials and permissions.';
      const uploadError = new Error(`Cloudinary upload failed: ${detailedMessage}`);
      uploadError.statusCode = err?.http_code || 502;
      uploadError.code = 'STORAGE_UPLOAD_ERROR';
      throw uploadError;
    }
  }
};

let activeStorage = defaultCloudinaryStorage;

export const setStorageAdapter = (customAdapter) => {
  activeStorage = customAdapter;
};

export const resetStorageAdapter = () => {
  activeStorage = defaultCloudinaryStorage;
};

export const uploadMediaFile = async (buffer, folder, fileInfo) => {
  const result = await activeStorage.upload(buffer, folder, fileInfo);
  if (!isValidCloudinaryUrl(result.url)) {
    throw new Error('Storage adapter produced a URL not matching the club Cloudinary account.');
  }
  return result;
};
