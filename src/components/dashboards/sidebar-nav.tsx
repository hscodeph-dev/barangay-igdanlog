'use client';

import type { ReactNode } from 'react';
import { useLayoutEffect, useRef } from 'react';

// Keeps the sidebar's scroll position when the person moves to another page.
// The position is saved while scrolling and restored before the first paint.
const KEY = 'dv2-sidebar-scroll';

export function SidebarNav({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const saved = Number(window.sessionStorage.getItem(KEY) ?? '0');
    if (Number.isFinite(saved) && saved > 0) el.scrollTop = saved;
  }, []);

  return (
    <nav
      ref={ref}
      className="dv2-nav"
      aria-label={label}
      onScroll={(e) => {
        try {
          window.sessionStorage.setItem(KEY, String(e.currentTarget.scrollTop));
        } catch {
          // storage can be unavailable (private mode); the menu then simply starts at the top
        }
      }}
    >
      {children}
    </nav>
  );
}
