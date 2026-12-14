import { describe, expect, it } from 'vitest';
import { buildObjectName, checkUpload, detectType, mediaPath } from '@/lib/upload/policy';

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0]);
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // a Windows program
const html = new TextEncoder().encode('<html><script>alert(1)</script>');
const dbPattern = /^[0-9]{4}\/[0-9]{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp|pdf)$/;

describe('file content detection', () => {
  it('recognises JPEG, PNG, WebP and PDF by their first bytes', () => {
    expect(detectType(jpeg)).toBe('jpeg');
    expect(detectType(png)).toBe('png');
    expect(detectType(webp)).toBe('webp');
    expect(detectType(pdf)).toBe('pdf');
  });
  it('rejects programs, HTML and other content even when renamed to .jpg', () => {
    expect(detectType(exe)).toBe(null);
    expect(detectType(html)).toBe(null);
  });
});

describe('bucket rules', () => {
  it('accepts a real photo in the image bucket and a PDF in the document bucket', () => {
    expect(checkUpload('public-images', jpeg)).toMatchObject({ ok: true, ext: 'jpg' });
    expect(checkUpload('public-documents', pdf)).toMatchObject({ ok: true, ext: 'pdf' });
  });
  it('refuses a PDF in the image bucket, and a photo in the document bucket', () => {
    expect(checkUpload('public-images', pdf)).toEqual({ ok: false, code: 'upload_type' });
    expect(checkUpload('public-documents', png)).toEqual({ ok: false, code: 'upload_type' });
  });
  it('refuses an empty file', () => {
    expect(checkUpload('public-images', new Uint8Array(0))).toEqual({ ok: false, code: 'upload_empty' });
  });
  it('refuses a file over the size limit (5 MB for images, 10 MB for documents)', () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(jpeg);
    expect(checkUpload('public-images', big)).toEqual({ ok: false, code: 'upload_size' });
    const doc = new Uint8Array(10 * 1024 * 1024 + 1);
    doc.set(pdf);
    expect(checkUpload('public-documents', doc)).toEqual({ ok: false, code: 'upload_size' });
  });
});

describe('storage names and paths', () => {
  it('generated names match the database rule (YYYY/MM/uuid.ext) and never keep the original name', () => {
    const name = buildObjectName('webp', new Date('2026-12-13T00:00:00Z'), '0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f');
    expect(name).toBe('2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp');
    expect(name).toMatch(dbPattern);
  });
  it('random names are unique and valid', () => {
    const a = buildObjectName('pdf');
    const b = buildObjectName('pdf');
    expect(a).not.toBe(b);
    expect(a).toMatch(dbPattern);
  });
  it('the public path is /media/<bucket>/<name>', () => {
    expect(mediaPath('public-images', '2026/12/x.jpg')).toBe('/media/public-images/2026/12/x.jpg');
  });
});
