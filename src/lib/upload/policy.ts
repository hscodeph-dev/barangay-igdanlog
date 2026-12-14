// Upload rules. A file is accepted only if its CONTENT matches the type it claims and the
// bucket allows that type. The browser's file name and declared type are never trusted.

export type UploadBucket = 'public-images' | 'public-documents';
export type DetectedType = 'jpeg' | 'png' | 'webp' | 'pdf';

export const BUCKET_LIMITS: Record<UploadBucket, { maxBytes: number; types: DetectedType[] }> = {
  'public-images': { maxBytes: 5 * 1024 * 1024, types: ['jpeg', 'png', 'webp'] },
  'public-documents': { maxBytes: 10 * 1024 * 1024, types: ['pdf'] },
};

const EXT: Record<DetectedType, string> = { jpeg: 'jpg', png: 'png', webp: 'webp', pdf: 'pdf' };
const MIME: Record<DetectedType, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

/** Identify the file type from its first bytes (magic numbers). Returns null for anything else. */
export function detectType(bytes: Uint8Array): DetectedType | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0xff, 0xd8, 0xff])) return 'jpeg';
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'webp';
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf';
  return null;
}

export type UploadCheck =
  | { ok: true; type: DetectedType; ext: string; mime: string }
  | { ok: false; code: 'upload_empty' | 'upload_size' | 'upload_type' };

export function checkUpload(bucket: UploadBucket, bytes: Uint8Array): UploadCheck {
  const limits = BUCKET_LIMITS[bucket];
  if (bytes.byteLength === 0) return { ok: false, code: 'upload_empty' };
  if (bytes.byteLength > limits.maxBytes) return { ok: false, code: 'upload_size' };
  const type = detectType(bytes);
  if (!type || !limits.types.includes(type)) return { ok: false, code: 'upload_type' };
  return { ok: true, type, ext: EXT[type], mime: MIME[type] };
}

/** A generated, unguessable storage name: YYYY/MM/<uuid>.<ext>. The original name is never used. */
export function buildObjectName(ext: string, now: Date = new Date(), id: string = crypto.randomUUID()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}/${month}/${id}.${ext}`;
}

/** The public address of an uploaded file, as stored in the database and served by /media. */
export function mediaPath(bucket: UploadBucket, objectName: string): string {
  return `/media/${bucket}/${objectName}`;
}
