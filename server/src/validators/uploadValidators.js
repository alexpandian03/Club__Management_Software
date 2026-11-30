import { z } from 'zod';
import { ALLOWED_UPLOAD_FOLDERS } from '../utils/storageAdapter.js';

export const uploadBodySchema = z.object({
  folder: z.enum(ALLOWED_UPLOAD_FOLDERS, {
    errorMap: () => ({
      message: `Invalid upload folder. Must be one of: ${ALLOWED_UPLOAD_FOLDERS.join(', ')}`
    })
  })
});
