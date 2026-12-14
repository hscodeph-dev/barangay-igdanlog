import Link from 'next/link';
import { publicBrand, publicNavigation } from '@/constants/public-navigation';
import { getPublicNavigation, getPublicSocial, getPublishedCustomization } from '@/lib/website-customization';

const SOCIAL_LABEL: Record<string, string> = { facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok' };

// Footer: brand, emergency numbers, useful links (from the menu), contact details and social links.
// Contact details, footer text, menu and social links come from the Website customization page.
export async function PublicFooter() {
  const site = await getPublishedCustomization();
  const links = await getPublicNavigation(publicNavigation);
  const social = await getPublicSocial();
  return (
    <footer className="ig-footer">
      <div className="ig-container ig-footer-grid">
        <section className="ig-footer-brand">
          <span className="ig-seal">BI</span>
          <div>
            <strong>{site.website_name.toUpperCase()}</strong>
            {publicBrand.location && <p>{publicBrand.location}</p>}
            <p>{site.footer_text || 'A Stronger, Safer, Greener Igdanlog for Everyone.'}</p>
          </div>
        </section>
        <section>
          <h2>Emergency Contact</h2>
          {publicBrand.emergency.length ? publicBrand.emergency.map((x) => <p key={x.name}>{x.name}: {x.phone}</p>) : <p>Verified emergency numbers will be added after confirmation.</p>}
        </section>
        <section>
          <h2>Useful Links</h2>
          <div className="ig-footer-links">{links.map((x) => <Link key={x.href} href={x.href}>{x.label}</Link>)}</div>
        </section>
        {(site.contact_email || site.contact_phone || social.length > 0) ? (
          <section>
            <h2>Contact</h2>
            {site.contact_phone ? <p>{site.contact_phone}</p> : null}
            {site.contact_email ? <p><a href={`mailto:${site.contact_email}`}>{site.contact_email}</a></p> : null}
            {social.length > 0 ? (
              <div className="ig-footer-links">
                {social.map((s) => <a key={s.platform} href={s.url} target="_blank" rel="noopener noreferrer">{SOCIAL_LABEL[s.platform] ?? s.platform}</a>)}
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
      <div className="ig-container ig-footer-bottom">
        <span>© {new Date().getFullYear()} Barangay Igdanlog. All rights reserved.</span>
        <div>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/accessibility">Accessibility</Link>
        </div>
      </div>
    </footer>
  );
}
