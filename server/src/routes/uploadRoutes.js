import { Router } from 'express';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import { ALLOWED_UPLOAD_FOLDERS, PDF_ALLOWED_FOLDERS } from '../utils/storageAdapter.js';
import * as uploadController from '../controllers/uploadController.js';

const router = Router();

// Multer memory storage with 5MB limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
}).single('file');

const handleMulter = (req, res, next) => {
  upload(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          error: {
            code: 'FILE_TOO_LARGE',
            message: 'File size exceeds 5MB limit.'
          }
        });
      }
      return res.status(400).json({
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: err.message || 'File upload failed.'
        }
      });
    }
    next();
  });
};

const validateFileAndFolder = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'NO_FILE_UPLOADED',
        message: 'No file uploaded. Please attach a file in the "file" field.'
      }
    });
  }

  const folder = req.body?.folder?.trim();
  if (!folder || !ALLOWED_UPLOAD_FOLDERS.includes(folder)) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_FOLDER',
        message: `Upload folder must be one of: ${ALLOWED_UPLOAD_FOLDERS.join(', ')}`
      }
    });
  }

  req.body.folder = folder;
  next();
};

const verifyMagicBytes = async (req, res, next) => {
  try {
    const type = await fileTypeFromBuffer(req.file.buffer);
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

    if (!type || !allowedMimeTypes.includes(type.mime)) {
      return res.status(415).json({
        success: false,
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Unsupported file type. Only JPEG, PNG, WebP, and PDF files are allowed.'
        }
      });
    }

    if (type.mime === 'application/pdf' && !PDF_ALLOWED_FOLDERS.includes(req.body.folder)) {
      return res.status(415).json({
        success: false,
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: `PDF uploads are not permitted in folder "${req.body.folder}". Allowed folders for PDF: ${PDF_ALLOWED_FOLDERS.join(', ')}`
        }
      });
    }

    req.detectedFileType = type;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Upload Route
 * Enforces order: authenticate -> mustChangePasswordGate -> requirePermission('uploads:create') -> uploadLimiter -> multer (5MB) -> folder check -> magic-byte check -> controller
 */
router.post(
  '/',
  authenticate,
  mustChangePasswordGate,
  requirePermission('uploads:create'),
  uploadLimiter,
  handleMulter,
  validateFileAndFolder,
  verifyMagicBytes,
  uploadController.uploadMedia
);

export default router;
