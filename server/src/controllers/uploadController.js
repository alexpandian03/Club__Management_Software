import * as uploadService from '../dal/services/uploadService.js';

export const uploadMedia = async (req, res, next) => {
  try {
    const file = req.file;
    const folder = req.body.folder;
    const detectedType = req.detectedFileType;

    const result = await uploadService.handleUpload({
      buffer: file.buffer,
      folder,
      mimeType: detectedType.mime,
      extension: detectedType.ext
    });

    res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};
