import '@/styles/auth-redesign.css';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

// Assets from the Barangay Igdanlog design. Add these files to /public/images/ when available.
// Until then the green gradient and the "BI" mark are shown, so the page never breaks.
const BACKGROUND = '/images/auth-background.jpg';
const SEAL = '/images/barangay-seal.png';

function Icon({ d, size = 30 }: { d: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {d}
    </svg>
  );
}

const FEATURES: { label: string; icon: ReactNode }[] = [
  { label: 'People First', icon: <Icon d={<><circle cx="9" cy="8" r="3.2" /><path d="M3 19c0-3.2 2.7-5 6-5s6 1.8 6 5" /><circle cx="17" cy="9" r="2.6" /><path d="M16 14.2c2.5.2 5 1.6 5 4.5" /></>} /> },
  { label: 'Progress Together', icon: <Icon d={<><path d="M12 3l7 3v5c0 4.5-3 8-7 9.5C8 19 5 15.5 5 11V6z" /><path d="m9 12 2 2 4-4" /></>} /> },
  { label: 'Stronger Community', icon: <Icon d={<><path d="M12 21V11" /><path d="M12 11c0-4 2.5-6.5 7-7-.3 4.4-2.8 7-7 7z" /><path d="M12 14c0-3-2-5-6-5.3.2 3.6 2.4 5.3 6 5.3z" /></>} /> },
  { label: 'A Brighter Tomorrow', icon: <Icon d={<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />} /> },
];

export function AuthShell({ title, subtitle, children, backHref }: { title: string; subtitle: string; children: ReactNode; backHref?: string }) {
  const i = title.lastIndexOf(' ');
  const style = { '--ax-bg': `url("${BACKGROUND}")`, '--ax-seal': `url("${SEAL}")` } as CSSProperties;
  return (
    <main className="ax-page" style={style}>
      <section className="ax-brand" aria-label="Barangay Igdanlog">
        <div className="ax-brand-inner">
          <div className="ax-seal" role="img" aria-label="Barangay Igdanlog seal"><span>BI</span></div>
          <h2 className="ax-name"><span>Barangay</span><b>Igdanlog</b></h2>
          <p className="ax-tagline">A Stronger, Safer, Greener<br />Barangay for Everyone.</p>
          <span className="ax-rule" aria-hidden="true" />
          <ul className="ax-features">
            {FEATURES.map((f) => (
              <li key={f.label}><span className="ax-feature-icon">{f.icon}</span><span>{f.label}</span></li>
            ))}
          </ul>
        </div>
        <p className="ax-quote">“Sama-sama tayo para sa<br />mas maunlad na komunidad.”</p>
      </section>

      <section className="ax-form-side">
        <div className="ax-card">
          <h1 className="ax-title">{i < 0 ? title : <>{title.slice(0, i)} <span>{title.slice(i + 1)}</span></>}</h1>
          <p className="ax-sub">{subtitle}</p>
          <span className="ax-rule-sm" aria-hidden="true" />
          {children}
          {backHref ? <Link href={backHref} className="ax-back">← Back to Login</Link> : null}
        </div>
        <footer className="ax-footer">
          <p>© {new Date().getFullYear()} Barangay Igdanlog. All rights reserved.</p>
          <nav aria-label="Legal"><Link href="/privacy">Privacy Policy</Link><span aria-hidden="true">|</span><Link href="/terms">Terms of Use</Link><span aria-hidden="true">|</span><Link href="/accessibility">Accessibility</Link></nav>
        </footer>
      </section>
    </main>
  );
}
