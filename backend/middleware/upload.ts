import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

export const uploadsDir = path.resolve(process.cwd(), 'backend', 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype];
    if (!ext) {
      cb(new Error('Unsupported image format. Please upload JPG, PNG, or WebP.'), '');
      return;
    }
    cb(null, `room-${crypto.randomUUID()}${ext}`);
  },
});

export const uploadRoomImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(new Error('Only JPG, PNG, and WebP images are permitted.'));
      return;
    }
    cb(null, true);
  },
});
