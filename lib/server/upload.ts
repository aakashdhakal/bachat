import { isAbsolute, resolve } from 'path';
import { existsSync } from 'fs';

/**
 * Returns the resolved directory for file uploads.
 * - Respects process.env.UPLOAD_DIR (supports both absolute paths like '/uploads' and relative paths like './uploads').
 * - In container environments with volume mounted to '/uploads', automatically detects and uses '/uploads'.
 * - Otherwise falls back to '<cwd>/uploads'.
 */
export function getUploadDir(): string {
  if (process.env.UPLOAD_DIR) {
    return isAbsolute(process.env.UPLOAD_DIR)
      ? resolve(process.env.UPLOAD_DIR)
      : resolve(process.cwd(), process.env.UPLOAD_DIR);
  }

  // Auto-detect container volume mounted at /uploads
  if (existsSync('/uploads')) {
    return '/uploads';
  }

  return resolve(process.cwd(), 'uploads');
}
