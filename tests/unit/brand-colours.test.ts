import { describe, expect, it } from 'vitest';
import { PublicColours } from '@/components/layout/brand-colours';

function cssOf(primary: string): string {
  const el = PublicColours({ primary }) as unknown as { props: { dangerouslySetInnerHTML: { __html: string } } };
  return el.props.dangerouslySetInnerHTML.__html;
}

describe('public brand colour', () => {
  it('uses a valid saved colour for the header and footer', () => {
    expect(cssOf('#0a6b3f')).toContain('background:#0a6b3f!important');
  });
  it('refuses anything that is not a six-digit hex value (no CSS injection)', () => {
    const css = cssOf('red;}body{display:none');
    expect(css).not.toContain('display:none');
    expect(css).toContain('#005c40');
  });
});
