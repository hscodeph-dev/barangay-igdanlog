import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { CmsForm } from '@/components/cms/cms-form';
import { CmsTable, Pagination } from '@/components/cms/cms-table';
import { CmsToolbar } from '@/components/cms/cms-toolbar';
import { CmsState } from '@/components/cms/states';
import { HistoryPanel } from '@/components/cms/history-panel';
import { Notice } from '@/components/cms/notice';
import { RecordView } from '@/components/cms/record-view';
import { saveRecord, transitionRecord } from '@/app/admin/cms-actions';
import { toFormValue } from '@/lib/cms/forms';
import { PAGE_SIZE, listRecords, loadCaps, loadCategories, loadHistory, loadRecord, loadStaffNames, parsePage } from '@/lib/cms/data';
import type { CmsModuleDef } from '@/lib/cms/registry';
import { isStatus, modulePermissions, type CmsStatus } from '@/lib/cms/workflow';
import { CommitteePanel } from '@/components/cms/committee-panel';
import { loadCommitteeState, loadRequirements } from '@/lib/cms/data';
import { RequirementsPanel } from '@/components/cms/requirements-panel';
import { ProjectUpdatesPanel } from '@/components/cms/project-updates-panel';
import { loadFieldOptions, loadProjectUpdates, loadTournamentEngine } from '@/lib/cms/data';
import { TournamentEnginePanel } from '@/components/cms/tournament-engine-panel';
import { CatalogModule } from '@/components/cms/catalog-module';
import { listConfigOf } from '@/lib/cms/registry';

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Header({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="d15-greeting">
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      {children}
    </div>
  );
}

/**
 * One content module inside the dashboard: list, create, edit and view.
 * Reads and writes use the signed-in user's session; the database enforces permissions.
 */
export async function CmsModule({
  def,
  userId,
  returnTo,
  backHref,
  searchParams,
}: {
  def: CmsModuleDef;
  userId: string;
  returnTo: string;
  backHref: string;
  searchParams: Params;
}) {
  const client = await createClient();
  const { caps, setupMissing } = await loadCaps(client, def);

  if (setupMissing) {
    return (
      <>
        <Header title={def.title} text={def.description} />
        <CmsState variant="setup" backHref={backHref} />
      </>
    );
  }
  if (!caps.draft && !caps.approve) {
    return (
      <>
        <Header title={def.title} text={def.description} />
        <CmsState variant="unauthorized" backHref={backHref} />
      </>
    );
  }

  if (listConfigOf(def).catalog) {
    return <CatalogModule def={def} returnTo={returnTo} backHref={backHref} caps={caps} searchParams={searchParams} />;
  }

  const categories = await loadCategories(client, def);
  const relations = await loadFieldOptions(client, def);
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  // ---------------------------------------------------------------- new
  if (one(searchParams.new) === '1') {
    if (!caps.draft) {
      return (
        <>
          <Header title={def.title} text={def.description} />
          <CmsState variant="unauthorized" backHref={returnTo} />
        </>
      );
    }
    return (
      <>
        <Header title={`New ${def.singular}`} text="It is saved as a draft. Nothing is public until it is approved and published." />
        <section className="d15-panel">
          <CmsForm
            action={saveRecord}
            moduleKey={def.key}
            recordId={null}
            returnTo={returnTo}
            fields={def.fields}
            categories={categories}
            relations={relations}
            initial={{}}
            canSubmit={caps.draft}
          />
        </section>
      </>
    );
  }

  // ---------------------------------------------------------------- edit / view
  const editId = one(searchParams.edit);
  const viewId = one(searchParams.view);
  const openId = editId ?? viewId;
  if (openId) {
    const record = await loadRecord(client, def, openId);
    if (!record) {
      return (
        <>
          <Header title={def.title} text={def.description} />
          <CmsState variant="empty" text="This item was not found, or you do not have access to it.">
            <p>
              <Link href={returnTo} className="cm-link">
                Back to the list
              </Link>
            </p>
          </CmsState>
        </>
      );
    }
    const status = record.publication_status as CmsStatus;
    const createdBy = typeof record.created_by === 'string' ? record.created_by : null;
    const history = await loadHistory(client, def, String(record.id));
    const names = await loadStaffNames(client, [createdBy, ...history.map((h) => h.actor_id)]);
    const perms = modulePermissions(def.flow ?? 'review', status, createdBy, userId, caps);
    const committeeState = def.key === 'officials' && perms.edit ? await loadCommitteeState(client, String(record.id)) : null;
    const requirementItems = def.key === 'services' && perms.edit ? await loadRequirements(client, String(record.id)) : null;
    const projectUpdates = def.key === 'projects' && caps.approve && !editId ? await loadProjectUpdates(client, String(record.id)) : null;
    const engine = def.key === 'tournaments' && (caps.draft || caps.approve) && !editId ? await loadTournamentEngine(client, String(record.id)) : null;
    const tournamentCanManage = perms.edit || caps.approve;

    if (editId && perms.edit) {
      const initial: Record<string, string> = {};
      for (const f of def.fields) initial[f.name] = toFormValue(f, record[f.name]);
      return (
        <>
          <Header title={`Edit ${def.singular}`} text="Changes stay in draft until the item is approved and published." />
          <Notice searchParams={searchParams} />
          <div className="cm-split">
            <section className="d15-panel">
              <CmsForm
                action={saveRecord}
                moduleKey={def.key}
                recordId={String(record.id)}
                returnTo={returnTo}
                fields={def.fields}
                categories={categories}
                relations={relations}
                initial={initial}
                canSubmit={perms.actions.includes('submit')}
                rejectionReason={status === 'rejected' && typeof record.rejection_reason === 'string' ? record.rejection_reason : null}
              />
              {committeeState ? <CommitteePanel officialId={String(record.id)} returnTo={returnTo} state={committeeState} /> : null}
              {requirementItems ? <RequirementsPanel serviceId={String(record.id)} returnTo={returnTo} items={requirementItems} /> : null}
            </section>
            <HistoryPanel
              entries={history}
              names={names}
              userId={userId}
              created={{ at: String(record.created_at), by: createdBy }}
            />
          </div>
        </>
      );
    }

    return (
      <>
        <Header title={def.title} text={editId ? 'This item cannot be edited in its current status.' : def.description} />
        <Notice searchParams={searchParams} />
        <div className="cm-split">
          <RecordView
            def={def}
            record={record}
            caps={caps}
            userId={userId}
            categories={categoryMap}
            returnTo={returnTo}
            transition={transitionRecord}
          />
          <HistoryPanel
            entries={history}
            names={names}
            userId={userId}
            created={{ at: String(record.created_at), by: createdBy }}
          />
        </div>
        {projectUpdates ? <ProjectUpdatesPanel projectId={String(record.id)} returnTo={returnTo} updates={projectUpdates} /> : null}
        {engine ? (
          <TournamentEnginePanel
            tournamentId={String(record.id)}
            returnTo={returnTo}
            engine={engine}
            canManage={tournamentCanManage}
            canResults={caps.approve}
            locked={engine.matches.length > 0}
            format={String(record.format ?? '')}
          />
        ) : null}
      </>
    );
  }

  // ---------------------------------------------------------------- list
  const q = (one(searchParams.q) ?? '').trim().slice(0, 80);
  const statusParam = one(searchParams.status) ?? '';
  const status = isStatus(statusParam) ? statusParam : '';
  const page = parsePage(one(searchParams.page));
  const { rows, total, error } = await listRecords(client, def, { q, status, page });
  const names = await loadStaffNames(client, rows.map((r) => r.created_by ?? null));
  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return qs ? `${returnTo}?${qs}` : returnTo;
  };
  const filtered = q !== '' || status !== '';

  return (
    <>
      <Header title={def.title} text={def.description}>
        {caps.draft ? (
          <Link href={`${returnTo}?new=1`} className="cm-btn cm-btn-primary">
            Add {def.singular}
          </Link>
        ) : null}
      </Header>
      <Notice searchParams={searchParams} />
      <section className="d15-panel cm-list">
        <CmsToolbar returnTo={returnTo} q={q} status={status} singular={def.singular} />
        {error ? (
          <CmsState variant="error" />
        ) : rows.length === 0 ? (
          <CmsState variant="empty" text={filtered ? 'No items match the search or filter.' : `There are no ${def.title.toLowerCase()} yet.`}>
            {!filtered && caps.draft ? (
              <p>
                <Link href={`${returnTo}?new=1`} className="cm-link">
                  Add the first {def.singular}
                </Link>
              </p>
            ) : null}
          </CmsState>
        ) : (
          <>
            <CmsTable
              def={def}
              rows={rows}
              caps={caps}
              userId={userId}
              names={names}
              categories={categoryMap}
              returnTo={returnTo}
              keep={{ q, status, page }}
              transition={transitionRecord}
            />
            <Pagination page={page} total={total} pageSize={PAGE_SIZE} hrefFor={hrefFor} />
          </>
        )}
      </section>
    </>
  );
}
