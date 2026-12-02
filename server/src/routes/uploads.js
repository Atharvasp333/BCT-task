import { Router } from 'express';
import multer from 'multer';
import { services } from '../services/index.js';
import { asyncHandler as h, ok } from '../utils/http.js';
import { AppError } from '../utils/errors.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(new AppError(400, 'INVALID_FILE', 'Only image files are allowed')),
});

// multipart field name: "file"
router.post('/upload', upload.single('file'), h(async (req, res) => {
  if (!req.file) throw new AppError(400, 'BAD_REQUEST', 'Attach an image in the "file" field');
  res.status(201).json(ok(await services.uploadImage(req.file.buffer, req.file.originalname)));
}));

export default router;
