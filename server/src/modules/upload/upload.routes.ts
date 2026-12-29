import { randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler, ok } from '../../utils/http';

export const uploadRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const IMAGE_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

uploadRouter.post(
  '/',
  authenticate,
  (req, res, next) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        next(ApiError.badRequest('图片不能超过 5MB', 40042));
        return;
      }
      next(err);
    });
  },
  asyncHandler(async (req, res) => {
    if (!req.file) throw ApiError.badRequest('请选择要上传的图片', 40041);

    const ext = IMAGE_EXT[req.file.mimetype];
    if (!ext) throw ApiError.badRequest('仅支持 jpg/png 图片', 40041);

    const now = new Date();
    const folder = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const targetDir = path.join(env.uploadDir, folder);
    await fs.promises.mkdir(targetDir, { recursive: true });

    const filename = `${randomBytes(12).toString('hex')}.${ext}`;
    await fs.promises.writeFile(path.join(targetDir, filename), req.file.buffer);

    ok(res, { url: `/uploads/${folder}/${filename}` });
  }),
);
