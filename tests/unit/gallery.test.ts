import { describe, expect, it } from 'vitest';
import { parseForm, type FormSource } from '@/lib/cms/forms';
import { cmsDocumentModules, cmsGalleryModules, cmsModules, cmsProjectModules, cmsSkModules, cmsKeyedModules, getModule } from '@/lib/cms/registry';
import { galleryImage } from '@/lib/gallery';
import { localImage } from '@/lib/news';

const src = (o: Record<string, string>): FormSource => ({ get: (n: string) => (n in o ? o[n] : null) });
const video = cmsGalleryModules.gallery_videos;
const videoBase = { title: 'Fun Run', platform: 'youtube', video_url: 'https://www.youtube.com/watch?v=abc', description: '', thumbnail_path: '', category_id: '', published_on: '', featured: '', display_order: '' };

describe('gallery videos (YouTube and Facebook only)', () => {
  it('accepts a YouTube link for a YouTube video', () => {
    expect(parseForm(video.fields, src(videoBase), video.crossCheck).ok).toBe(true);
  });
  it('accepts a Facebook link for a Facebook video', () => {
    expect(parseForm(video.fields, src({ ...videoBase, platform: 'facebook', video_url: 'https://www.facebook.com/watch/?v=1' }), video.crossCheck).ok).toBe(true);
  });
  it('refuses another website, a plain http link, and a Facebook link under YouTube', () => {
    expect(parseForm(video.fields, src({ ...videoBase, video_url: 'https://evil.example/watch' }), video.crossCheck).ok).toBe(false);
    expect(parseForm(video.fields, src({ ...videoBase, video_url: 'http://www.youtube.com/watch?v=abc' }), video.crossCheck).ok).toBe(false);
    expect(parseForm(video.fields, src({ ...videoBase, video_url: 'https://www.facebook.com/x' }), video.crossCheck).ok).toBe(false);
  });
  it('refuses pasted embed code (HTML) instead of a link', () => {
    expect(parseForm(video.fields, src({ ...videoBase, video_url: '<iframe src="https://www.youtube.com/embed/abc"></iframe>' }), video.crossCheck).ok).toBe(false);
  });
});

describe('upload fields', () => {
  it('every image field in every module is an upload field', () => {
    const all = [...Object.values(cmsModules), ...Object.values(cmsGalleryModules), ...Object.values(cmsSkModules), ...Object.values(cmsProjectModules), ...Object.values(cmsKeyedModules)];
    for (const m of all) {
      for (const f of m.fields) {
        if (['image_path', 'banner_path', 'photo_path', 'cover_path', 'thumbnail_path'].includes(f.name)) expect(f.type).toBe('image');
      }
    }
  });
  it('the PDF document module uses a document field', () => {
    const f = cmsDocumentModules.service_forms.fields.find((x) => x.name === 'file_path')!;
    expect(f.type).toBe('document');
    expect(getModule('service_forms')?.table).toBe('service_forms');
  });
  it('a photo needs a picture; the album is chosen from the albums', () => {
    expect(parseForm(cmsGalleryModules.gallery_photos.fields, src({ title: 'x', image_path: '', alt_text: '', caption: '', album_id: '', category_id: '', taken_on: '', display_order: '' })).ok).toBe(false);
    const album = cmsGalleryModules.gallery_photos.fields.find((f) => f.name === 'album_id')!;
    expect(album.relation).toEqual({ table: 'gallery_albums', label: 'title' });
  });
  it('the public helpers now accept uploaded files as well as the older /images paths', () => {
    expect(galleryImage('/media/public-images/2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp')).not.toBe(null);
    expect(localImage('/images/news/a.jpg')).not.toBe(null);
    expect(galleryImage('https://evil.example/a.png')).toBe(null);
    expect(galleryImage('/media/private-documents/2026/12/x.pdf')).toBe(null);
  });
});
