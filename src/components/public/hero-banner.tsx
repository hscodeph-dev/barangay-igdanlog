import Link from 'next/link';
import '@/styles/hero-banner.css';
import type { HomeSection } from '@/lib/homepage';
import { HERO_DEFAULTS, heroBackgroundStyle, resolveHeroSettings, visibleHeroButtons } from '@/lib/homepage-hero';

// Public hero banner. Reads the published hero only. Draft content is never passed to this component.
export function HeroBanner({ hero, imageUrl }: { hero: HomeSection | undefined; imageUrl: string | null }) {
  const settings = resolveHeroSettings(hero?.settings);
  const buttons = visibleHeroButtons(settings);
  const background = imageUrl ? heroBackgroundStyle(imageUrl, settings) : undefined;

  return (
    <section className="p4-hero" style={background}>
      <div className="p4-container">
        <span className="p4-welcome">WELCOME TO</span>
        <h1>BARANGAY <span>IGDANLOG</span></h1>
        <h2>{hero?.title || HERO_DEFAULTS.title}</h2>
        {hero?.subtitle ? <p className="p4-hero-sub">{hero.subtitle}</p> : null}
        <p>{hero?.body || HERO_DEFAULTS.body}</p>
        <div className="p4-buttons">
          {buttons.map((b) => (
            <Link key={b.href + b.label} href={b.href}>{b.label}</Link>
          ))}
        </div>
      </div>
    </section>
  );
}
