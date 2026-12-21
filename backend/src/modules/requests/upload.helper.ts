import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { BadRequestException } from '@nestjs/common';
import { imageExtensionForMime } from '../../common/security/image-types';

const UPLOAD_DIR = './uploads';

if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

type UploadedImage = { mimetype: string };

export const multerPhotoOptions = {
  storage: diskStorage({
    destination: (req, file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      // The extension comes from the checked image type, never from the client's file name.
      const ext = imageExtensionForMime(file.mimetype) ?? '.jpg';
      cb(null, `photo-${uniqueSuffix}${ext}`);
    }
  }),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB
    files: 1
  },
  fileFilter: (req: unknown, file: UploadedImage, cb: (error: Error | null, accept: boolean) => void) => {
    if (!imageExtensionForMime(file.mimetype)) {
      return cb(
        new BadRequestException('Faqat rasm fayllari (JPG, PNG, WEBP, GIF, HEIC, AVIF) qabul qilinadi'),
        false
      );
    }
    cb(null, true);
  }
};
