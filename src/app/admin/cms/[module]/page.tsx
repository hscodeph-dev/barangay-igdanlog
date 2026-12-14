import '@/styles/cms.css';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getModule } from '@/lib/cms/modules';
import { cmsAccess } from '@/lib/cms/permissions';
import { adminDb } from '@/lib/cms/admin-client';
import { CmsEditor } from '@/components/admin/cms-editor';

export default async function Page({ params }: { params: Promise<{ module: string }> }) {
  const { module: key } = await params;
  // The Home Page menu item now opens the dedicated hero editor.
  if (key === 'homepage_sections') redirect('/admin/cms/homepage');
  const cmsModule = getModule(key);
  if (!cmsModule) notFound();

  await cmsAccess(cmsModule, 'read');

  const db = adminDb();
  const { data, error } = await db.from(cmsModule.table).select('*').limit(50);
  const rows = error ? [] : data || [];

  return (
    <main className="cms161">
      <header>
        <div>
          <small>CONTENT MANAGEMENT</small>
          <h1>{cmsModule.title}</h1>
          <p>Create and manage verified content for Barangay Igdanlog.</p>
        </div>
        <Link href="/admin/cms">← All Modules</Link>
      </header>
      {error && <p className="cms161-error">This module cannot be loaded: {error.message}</p>}
      <CmsEditor module={cmsModule} rows={rows} />
    </main>
  );
}