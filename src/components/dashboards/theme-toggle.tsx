'use client';

import { useLayoutEffect } from 'react';

const KEY = 'dv2-theme';

// Applies the saved theme before the page is painted, and lets the person switch it.
export function ThemeToggle() {
  useLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(KEY);
    } catch {
      // storage unavailable: the light theme is used
    }
    document.documentElement.dataset.dashTheme = saved === 'dark' ? 'dark' : 'light';
  }, []);

  function toggle() {
    const next = document.documentElement.dataset.dashTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.dashTheme = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // the choice applies for this visit only
    }
  }

  return (
    <button type="button" className="dv2-theme-btn" onClick={toggle} aria-label="Switch between dark and light mode">
      <span className="dv2-when-light">☾ Dark mode</span>
      <span className="dv2-when-dark">☀ Light mode</span>
    </button>
  );
}
