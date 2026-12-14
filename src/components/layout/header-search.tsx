// Search box. Submits to /search (a normal form, so it works without JavaScript).
export function HeaderSearch() {
  return (
    <form action="/search" method="get" role="search" className="phdr-search">
      <label htmlFor="phdr-q" className="cm-sr">Search the site</label>
      <input id="phdr-q" name="q" type="search" placeholder="Search the site..." minLength={2} maxLength={80} />
      <button type="submit" aria-label="Search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" focusable="false">
          <circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.6-4.6" />
        </svg>
      </button>
    </form>
  );
}
