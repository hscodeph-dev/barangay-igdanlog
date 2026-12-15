import Link from 'next/link';
import '@/styles/hero-banner.css';
import type { HomeSection } from '@/lib/homepage';
import { introButton } from '@/lib/homepage-text';

// Published welcome message or Barangay introduction. Draft content never reaches this component.
export function IntroBlock({ section }: { section: HomeSection }) {
  const button = introButton(section.settings);
  return (
    <section className="p4-intro">
      <h2>{section.title}</h2>
      {section.body ? <p>{section.body}</p> : null}
      {button ? <Link className="p4-intro-btn" href={button.href}>{button.label}</Link> : null}
    </section>
  );
}
