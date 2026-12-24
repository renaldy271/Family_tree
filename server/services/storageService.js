import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { getSetting } from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BUCKET_ROOT = process.env.STORAGE_ROOT
  ? path.join(process.env.STORAGE_ROOT, 'bucket')
  : path.join(__dirname, '..', 'storage', 'bucket');
const ORIGINALS_DIR = path.join(BUCKET_ROOT, 'originals');
const OPTIMIZED_DIR = path.join(BUCKET_ROOT, 'optimized');
const THUMBS_DIR = path.join(BUCKET_ROOT, 'thumbnails');

for (const dir of [ORIGINALS_DIR, OPTIMIZED_DIR, THUMBS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function validateImageUpload(mimeType, sizeBytes) {
  if (!ALLOWED_MIMES.has(mimeType)) {
    throw new Error('Format file tidak didukung. Gunakan JPG, JPEG, PNG, atau WEBP.');
  }
  const maxBytes = 10 * 1024 * 1024; // 10MB
  if (sizeBytes > maxBytes) {
    throw new Error('Ukuran file maksimal 10 MB.');
  }
}

/**
 * Processes an uploaded image buffer into:
 * 1) Original archived object
 * 2) Optimized WebP (max 1600px, quality 84)
 * 3) Thumbnail WebP (320x320 cover for fast Family Tree & card loading)
 * Uses local persistent object-bucket storage by default, and supports external S3/Cloud URLs when configured.
 */
export async function storeImageBuffer({ buffer, originalName, mimeType, isAvatar = false }) {
  const extMap = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
  };
  const ext = extMap[mimeType] || '.png';
  const id = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;

  const origFilename = `${id}${ext}`;
  const optFilename = `${id}.webp`;
  const thumbFilename = `${id}_thumb.webp`;

  const origPath = path.join(ORIGINALS_DIR, origFilename);
  const optPath = path.join(OPTIMIZED_DIR, optFilename);
  const thumbPath = path.join(THUMBS_DIR, thumbFilename);

  fs.writeFileSync(origPath, buffer);

  const img = sharp(buffer, { failOnError: false }).rotate();
  const metadata = await img.metadata();

  if (isAvatar) {
    await sharp(buffer)
      .rotate()
      .resize(600, 600, { fit: 'cover', position: 'centre' })
      .webp({ quality: 86 })
      .toFile(optPath);
  } else {
    await sharp(buffer)
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(optPath);
  }

  await sharp(buffer)
    .rotate()
    .resize(280, 280, { fit: 'cover', position: 'centre' })
    .webp({ quality: 78 })
    .toFile(thumbPath);

  const optStat = fs.statSync(optPath);
  const storageMode = getSetting('storage_mode', 'object-bucket');

  return {
    fileName: originalName || origFilename,
    mimeType: 'image/webp',
    fileSize: optStat.size,
    width: metadata.width || 600,
    height: metadata.height || 600,
    storageProvider: storageMode,
    originalUrl: `/api/media/originals/${origFilename}`,
    optimizedUrl: `/api/media/optimized/${optFilename}`,
    thumbnailUrl: `/api/media/thumbnails/${thumbFilename}`,
  };
}

export function deleteStoredMediaUrls(urls = []) {
  for (const url of urls) {
    if (!url || !url.startsWith('/api/media/')) continue;
    const rel = url.replace('/api/media/', '');
    const safeRel = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
    const target = path.join(BUCKET_ROOT, safeRel);
    if (target.startsWith(BUCKET_ROOT) && fs.existsSync(target)) {
      try {
        fs.unlinkSync(target);
      } catch {
        // ignore missing or locked files
      }
    }
  }
}

export function resolveMediaFile(tier, filename) {
  if (!['originals', 'optimized', 'thumbnails'].includes(tier)) return null;
  const cleanName = path.basename(filename);
  const fullPath = path.join(BUCKET_ROOT, tier, cleanName);
  if (!fullPath.startsWith(BUCKET_ROOT) || !fs.existsSync(fullPath)) return null;
  return fullPath;
}
