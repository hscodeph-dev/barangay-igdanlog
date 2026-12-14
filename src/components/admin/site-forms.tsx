import { saveAppearance, saveSiteDetails } from '@/app/admin/customization-actions';

type Social = { platform: string; url: string; enabled: boolean };

export function AppearanceForm({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <form action={saveAppearance} className="site-form">
      <div className="site-grid">
        <div className="cm-field">
          <label htmlFor="ap-primary">Primary colour</label>
          <input id="ap-primary" name="primary" type="color" defaultValue={primary} />
          <small className="cm-help">Used for main accents and buttons.</small>
        </div>
        <div className="cm-field">
          <label htmlFor="ap-secondary">Secondary colour</label>
          <input id="ap-secondary" name="secondary" type="color" defaultValue={secondary} />
          <small className="cm-help">Used for headings and dark areas.</small>
        </div>
      </div>
      <button type="submit" className="cm-btn cm-btn-primary">Save colours</button>
      <p className="cm-row-note">Colours are saved now. Applying them across the public site is a separate step.</p>
    </form>
  );
}

export function SiteDetailsForm({ email, phone, footer, social }: { email: string; phone: string; footer: string; social: Record<'facebook' | 'youtube' | 'instagram' | 'tiktok', Social> }) {
  return (
    <form action={saveSiteDetails} className="site-form">
      <div className="site-grid">
        <div className="cm-field"><label htmlFor="sd-email">Contact email</label><input id="sd-email" name="email" type="email" defaultValue={email} maxLength={254} /></div>
        <div className="cm-field"><label htmlFor="sd-phone">Contact phone</label><input id="sd-phone" name="phone" type="text" defaultValue={phone} maxLength={35} /></div>
        <div className="cm-field cm-wide"><label htmlFor="sd-footer">Footer text</label><textarea id="sd-footer" name="footer" rows={2} maxLength={300} defaultValue={footer} /></div>
      </div>
      <fieldset className="cm-check-group">
        <legend>Social media links (shown when enabled)</legend>
        {(['facebook', 'youtube', 'instagram', 'tiktok'] as const).map((p) => (
          <div className="site-social" key={p}>
            <label className="cm-check"><input type="checkbox" name={`${p}_enabled`} defaultChecked={social[p].enabled} /><span>{p === 'facebook' ? 'Facebook' : p === 'youtube' ? 'YouTube' : p === 'instagram' ? 'Instagram' : 'TikTok'}</span></label>
            <input aria-label={`${p} address`} name={`${p}_url`} type="url" placeholder="https://" defaultValue={social[p].url} maxLength={300} />
          </div>
        ))}
      </fieldset>
      <button type="submit" className="cm-btn cm-btn-primary">Save contact and footer</button>
    </form>
  );
}
