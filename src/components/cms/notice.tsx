import { errorTexts, noticeTexts } from '@/lib/cms/messages';

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Success and error banners. Only short codes from the address are looked up in fixed texts. */
export function Notice({ searchParams }: { searchParams: Params }) {
  const notice = first(searchParams.notice);
  const error = first(searchParams.error);
  const okText = notice && Object.prototype.hasOwnProperty.call(noticeTexts, notice) ? noticeTexts[notice] : null;
  const errText = error && Object.prototype.hasOwnProperty.call(errorTexts, error) ? errorTexts[error] : null;
  if (!okText && !errText) return null;
  return (
    <div className="cm-notices">
      {okText ? (
        <p className="cm-alert cm-alert-ok" role="status">
          {okText}
        </p>
      ) : null}
      {errText ? (
        <p className="cm-alert cm-alert-error" role="alert">
          {errText}
        </p>
      ) : null}
    </div>
  );
}
