'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

// Main navigation. The current page is highlighted. On smaller screens the links open from a menu button.
export function HeaderNav({ items }: { items: readonly { label: string; href: string }[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <>
      <button type="button" className="phdr-toggle" aria-expanded={open} aria-controls="phdr-menu" onClick={() => setOpen(!open)}>
        <span className="cm-sr">{open ? 'Close menu' : 'Open menu'}</span>
        <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
      </button>
      <nav id="phdr-menu" className={`phdr-nav${open ? ' is-open' : ''}`} aria-label="Main navigation">
        <ul>
          {items.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? 'page' : undefined} className={active ? 'is-active' : undefined} onClick={() => setOpen(false)}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
