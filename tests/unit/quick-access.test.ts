import { describe, expect, it } from 'vitest';
import {
  QUICK_DEFAULT_CARDS,
  QUICK_ICON_GLYPH,
  QUICK_MAX_CARDS,
  validateQuickContent,
  visibleQuickCards,
} from '@/lib/homepage-quick';

const good = {
  visible: true,
  cards: [{ title: 'Services', description: 'Requirements', href: '/services', icon: 'services', visible: true }],
};

describe('quick access cards', () => {
  it('the defaults keep the seven approved cards and glyphs', () => {
    expect(QUICK_DEFAULT_CARDS).toHaveLength(7);
    expect(QUICK_DEFAULT_CARDS[0].title).toBe('Barangay Services');
    expect(QUICK_ICON_GLYPH.services).toBe('▤');
    expect(QUICK_MAX_CARDS).toBe(7);
  });

  it('accepts a valid card list', () => {
    expect(validateQuickContent(good).ok).toBe(true);
  });

  it('refuses external links, javascript links and unknown icons', () => {
    expect(validateQuickContent({ ...good, cards: [{ ...good.cards[0], href: 'https://evil.example' }] }).ok).toBe(false);
    expect(validateQuickContent({ ...good, cards: [{ ...good.cards[0], href: 'javascript:alert(1)' }] }).ok).toBe(false);
    expect(validateQuickContent({ ...good, cards: [{ ...good.cards[0], icon: '<img>' }] }).ok).toBe(false);
  });

  it('refuses more than seven cards and a visible section with no cards', () => {
    const eight = Array.from({ length: 8 }, () => good.cards[0]);
    expect(validateQuickContent({ ...good, cards: eight }).ok).toBe(false);
    expect(validateQuickContent({ visible: true, cards: [] }).ok).toBe(false);
  });

  it('the public list keeps only visible cards with safe links', () => {
    const cards = visibleQuickCards([
      { title: 'Shown', description: '', href: '/news', icon: 'news', visible: true },
      { title: 'Hidden', description: '', href: '/news', icon: 'news', visible: false },
      { title: 'Unsafe', description: '', href: '//evil.example', icon: 'news', visible: true },
    ]);
    expect(cards.map((c) => c.title)).toEqual(['Shown']);
  });

  it('accepts a well-formed uploaded icon and refuses a malformed one', () => {
    const withIcon = (icon_image: string) => ({
      visible: true,
      cards: [{ title: 'Custom', description: '', href: '/news', icon: 'news', visible: true, icon_image }],
    });
    const ok = validateQuickContent(withIcon('2026/12/11111111-2222-3333-4444-555555555555.png'));
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.cards[0].icon_image).toBe('2026/12/11111111-2222-3333-4444-555555555555.png');
    expect(validateQuickContent(withIcon('../../etc/passwd')).ok).toBe(false);
    expect(validateQuickContent(withIcon('2026/12/x.svg')).ok).toBe(false);
  });
});
