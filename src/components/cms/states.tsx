import Link from 'next/link';

export function CmsLoading() {
  return (
    <div className="cm-loading" role="status" aria-live="polite">
      <span className="cm-sr">Loading</span>
      <div className="cm-skel cm-skel-title" />
      <div className="cm-skel" />
      <div className="cm-skel" />
      <div className="cm-skel" />
      <div className="cm-skel cm-skel-short" />
    </div>
  );
}

type Variant = 'unauthorized' | 'error' | 'empty' | 'setup' | 'planned';

const copy: Record<Variant, { title: string; text: string }> = {
  unauthorized: {
    title: 'You do not have access to this section',
    text: 'Your role or module assignment does not include this content. If you think this is a mistake, ask a Super Admin.',
  },
  error: {
    title: 'The list could not be loaded',
    text: 'Something went wrong while reading the content. Reload the page. If it keeps happening, contact the administrator.',
  },
  empty: { title: 'Nothing here yet', text: '' },
  setup: {
    title: 'Database update required',
    text: 'The CMS database functions are not installed yet. Ask the administrator to run the latest Supabase migration (202612130001_cms_foundation.sql).',
  },
  planned: { title: 'Not available yet', text: '' },
};

export function CmsState({
  variant,
  text,
  backHref,
  children,
}: {
  variant: Variant;
  text?: string;
  backHref?: string;
  children?: React.ReactNode;
}) {
  const c = copy[variant];
  return (
    <section className={`d15-panel cm-state cm-state-${variant}`} role={variant === 'error' ? 'alert' : undefined}>
      <h2>{c.title}</h2>
      <p>{text ?? c.text}</p>
      {children}
      {backHref ? (
        <p>
          <Link href={backHref} className="cm-link">
            Back to the dashboard
          </Link>
        </p>
      ) : null}
    </section>
  );
}
