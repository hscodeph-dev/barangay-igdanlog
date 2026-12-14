import '@/styles/dashboards.css';
import '@/styles/cms-module.css';
import { requireApprovedUser } from '@/lib/auth/guard';
import { getDashboardData } from '@/lib/dashboard-data';
import { getPublishedCustomization } from '@/lib/website-customization';
import { createClient } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/dashboards/dashboard-shell';
import { IdentityForm } from '@/components/admin/identity-form';
import { NavEditor, type NavRow } from '@/components/admin/nav-editor';
import { AppearanceForm, SiteDetailsForm } from '@/components/admin/site-forms';
import { Notice } from '@/components/cms/notice';

type Params = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { user } = await requireApprovedUser(['super_admin']);
  const data = await getDashboardData(user.id, 'super_admin');
  const settings = await getPublishedCustomization();
  const client = await createClient();

  const nav = await client.from('navigation_items').select('label,href,enabled').order('display_order');
  const navRows: NavRow[] = ((nav.data ?? []) as { label: string; href: string; enabled: boolean }[]).map((r) => ({ label: r.label, href: r.href, enabled: r.enabled }));
  const appearance = await client.from('website_appearance').select('primary_color,secondary_color').maybeSingle();
  const social = await client.from('social_media_links').select('platform,url,enabled');
  const socialRows = (social.data ?? []) as { platform: string; url: string; enabled: boolean }[];
  const socialFor = (p: string) => socialRows.find((s) => s.platform === p);

  return (
    <DashboardShell role="super_admin" email={user.email || 'Authorized user'} data={data} activeSlug="appearance-customization">
      <div className="d15-greeting">
        <div>
          <h1>Appearance &amp; Customization</h1>
          <p>Change the website name, menu, colours and contact details. Each section saves on its own.</p>
        </div>
      </div>
      <Notice searchParams={sp} />

      <section className="d15-panel">
        <h2>Website name and tagline</h2>
        <IdentityForm name={settings.website_name} tagline={settings.tagline} />
      </section>

      <section className="d15-panel" id="navigation">
        <h2>Navigation menu</h2>
        <NavEditor initial={navRows} />
      </section>

      <section className="d15-panel">
        <h2>Colours</h2>
        <AppearanceForm primary={appearance.data?.primary_color ?? '#005c40'} secondary={appearance.data?.secondary_color ?? '#102149'} />
      </section>

      <section className="d15-panel" id="site">
        <h2>Contact, footer and social links</h2>
        <SiteDetailsForm
          email={settings.contact_email ?? ''}
          phone={settings.contact_phone ?? ''}
          footer={settings.footer_text ?? ''}
          social={{
            facebook: socialFor('facebook') ?? { platform: 'facebook', url: '', enabled: false },
            youtube: socialFor('youtube') ?? { platform: 'youtube', url: '', enabled: false },
            tiktok: socialFor('tiktok') ?? { platform: 'tiktok', url: '', enabled: false },
          }}
        />
      </section>
    </DashboardShell>
  );
}
