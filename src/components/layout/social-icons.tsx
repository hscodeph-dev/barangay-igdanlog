// White icons for the top header, drawn as plain SVG (no image files, no external requests).
export function SocialIcon({ platform }: { platform: string }) {
  const common = { width: 28, height: 28, viewBox: '0 0 28 28', 'aria-hidden': true as const, focusable: false as const };
  if (platform === 'facebook') {
    return (
      <svg {...common}><circle cx="14" cy="14" r="13" fill="#fff" /><path d="M15.6 22v-6.4h2.1l.4-2.5h-2.5v-1.6c0-.7.3-1.3 1.3-1.3h1.3V8.1c-.3 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5v2h-2.2v2.5h2.2V22z" fill="#00583f" /></svg>
    );
  }
  if (platform === 'youtube') {
    return (
      <svg {...common}><rect x="1" y="5" width="26" height="18" rx="5" fill="#fff" /><path d="M11.5 10.5v7l6-3.5z" fill="#00583f" /></svg>
    );
  }
  if (platform === 'instagram') {
    return (
      <svg {...common} fill="none" stroke="#fff" strokeWidth="2.2"><rect x="2.5" y="2.5" width="23" height="23" rx="7" /><circle cx="14" cy="14" r="5.4" /><circle cx="21" cy="7" r="1.2" fill="#fff" stroke="none" /></svg>
    );
  }
  return null;
}
