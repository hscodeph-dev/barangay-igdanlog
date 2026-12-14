import '@/styles/public-header.css';
import Link from 'next/link';
import { HeaderClock } from './header-clock';
import { HeaderNav } from './header-nav';
import { SocialIcon } from './social-icons';
import { publicBrand, publicNavigation } from '@/constants/public-navigation';
import { getPublicSocial, getPublishedCustomization } from '@/lib/website-customization';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const SOCIAL_LABEL: Record<string, string> = { facebook: 'Facebook', youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' };
const SOCIAL_ORDER = ['facebook', 'youtube', 'instagram', 'tiktok'];

// Two-part header: dark green top bar (name, tagline, date and time, social links) and a white
// navigation bar (menu). The header stays fixed to the top of the screen. The menu is built in;
// social links come from the Website Customization page. Both bars use the same centred column as the page content.
export async function PublicHeader() {
  const site = await getPublishedCustomization();
  const social = (await getPublicSocial())
    .filter((s) => SOCIAL_ORDER.includes(s.platform))
    .sort((a, b) => SOCIAL_ORDER.indexOf(a.platform) - SOCIAL_ORDER.indexOf(b.platform));
  const barColour = HEX.test(site.primary_color) ? site.primary_color : '#00583f';
  const words = site.website_name.trim().split(/\s+/);
  const first = words[0] ?? '';
  const rest = words.slice(1).join(' ');

  return (
    <header className="phdr">
      <div className="phdr-top" style={{ background: barColour }}>
        <div className="phdr-wrap">
          <Link href="/" className="phdr-brand">
            <span className="phdr-seal" aria-hidden="true">{publicBrand.seal ? (
              // The seal URL may point to any host, so a plain <img> is used (same as before).
              // eslint-disable-next-line @next/next/no-img-element
              <img src={publicBrand.seal} alt="" width={60} height={60} />
            ) : 'BI'}</span>
            <span className="phdr-name">
              <strong>{rest ? <>{first} <em>{rest}</em></> : first}</strong>
              {site.tagline ? <small>{site.tagline}</small> : null}
            </span>
          </Link>
          <div className="phdr-meta">
            <HeaderClock />
            {social.length > 0 ? (
              <div className="phdr-follow">
                <span>Follow Us:</span>
                {social.map((s) => (
                  <a key={s.platform} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_LABEL[s.platform] ?? s.platform}>
                    <SocialIcon platform={s.platform} />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="phdr-main">
        <div className="phdr-wrap">
          <HeaderNav items={publicNavigation} />
        </div>
      </div>
    </header>
  );
}
