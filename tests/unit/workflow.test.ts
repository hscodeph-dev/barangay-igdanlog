import { describe, expect, it } from 'vitest';
import { rowPermissions, isScheduled, type CmsCaps } from '@/lib/cms/workflow';

const ALL: CmsCaps = { draft: true, approve: true, publish: true };
const DRAFTER: CmsCaps = { draft: true, approve: false, publish: false };
const ME = 'u1';
const OTHER = 'u2';

describe('rowPermissions', () => {
  it('lets a drafter edit and submit their own draft only', () => {
    const p = rowPermissions('draft', ME, ME, DRAFTER);
    expect(p.edit).toBe(true);
    expect(p.actions).toContain('submit');
    expect(p.actions).not.toContain('publish');
  });
  it('does not let a drafter touch someone else draft', () => {
    const p = rowPermissions('draft', OTHER, ME, DRAFTER);
    expect(p.edit).toBe(false);
    expect(p.actions).not.toContain('submit');
  });
  it('never offers approve or publish to the author of pending content', () => {
    const p = rowPermissions('pending_review', ME, ME, ALL);
    expect(p.actions).not.toContain('approve');
    expect(p.actions).not.toContain('publish');
    expect(p.waitingForOtherReviewer).toBe(true);
  });
  it('lets a reviewer approve pending content from someone else', () => {
    const p = rowPermissions('pending_review', OTHER, ME, ALL);
    expect(p.actions).toContain('approve');
    expect(p.actions).toContain('reject');
    expect(p.waitingForOtherReviewer).toBe(false);
  });
  it('lets a publisher publish approved content from someone else', () => {
    const p = rowPermissions('approved', OTHER, ME, ALL);
    expect(p.actions).toContain('publish');
  });
  it('never allows editing a published item', () => {
    const p = rowPermissions('published', OTHER, ME, ALL);
    expect(p.edit).toBe(false);
    expect(p.actions).not.toContain('delete');
    expect(p.actions).toContain('revert');
  });
  it('allows editing a rejected item it authored', () => {
    const p = rowPermissions('rejected', ME, ME, DRAFTER);
    expect(p.edit).toBe(true);
    expect(p.actions).toContain('submit');
  });
  it('offers no workflow buttons without any capability', () => {
    const none: CmsCaps = { draft: false, approve: false, publish: false };
    const p = rowPermissions('draft', ME, ME, none);
    expect(p.edit).toBe(false);
    expect(p.actions).toEqual([]);
  });
  it('treats legacy rows with no creator as not owned by the user', () => {
    const p = rowPermissions('draft', null, ME, DRAFTER);
    expect(p.edit).toBe(false);
  });
  it('offers delete on archived items to approvers, and to the author who can draft (as the database allows)', () => {
    expect(rowPermissions('archived', OTHER, ME, ALL).actions).toContain('delete');
    expect(rowPermissions('archived', ME, ME, DRAFTER).actions).toContain('delete');
    expect(rowPermissions('archived', OTHER, ME, DRAFTER).actions).not.toContain('delete');
  });
});

describe('isScheduled', () => {
  const now = Date.parse('2026-12-13T00:00:00Z');
  it('is true only for published items with a future publish date', () => {
    expect(isScheduled('published', '2026-12-20T00:00:00Z', now)).toBe(true);
    expect(isScheduled('published', '2026-12-01T00:00:00Z', now)).toBe(false);
    expect(isScheduled('draft', '2026-12-20T00:00:00Z', now)).toBe(false);
    expect(isScheduled('published', null, now)).toBe(false);
    expect(isScheduled('published', 'not a date', now)).toBe(false);
  });
});
