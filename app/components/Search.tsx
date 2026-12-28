"use client";

/**
 * Client-side search over the lean org index: name fragment or exact EIN.
 * The index (≈9.7k lean rows) is fetched once, lazily, on first interaction;
 * tests inject it through the `index` prop instead.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import type { OrgIndexEntry } from "@/app/lib/data";
import {
  count,
  einDigits,
  formatEin,
  HOLDER_LIKE_CAPTION,
  money,
  OFFICIAL_SITE,
} from "@/app/lib/format";

const MAX_RESULTS = 20;

type Props = { index?: OrgIndexEntry[] };

export default function Search({ index }: Props) {
  const [query, setQuery] = useState("");
  const [fetched, setFetched] = useState<OrgIndexEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);

  const orgs = index ?? fetched;

  const load = useCallback(() => {
    if (index || fetched || loading.current) return;
    loading.current = true;
    setFailed(false);
    fetch("/api/orgs")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((rows: OrgIndexEntry[]) => setFetched(rows))
      .catch(() => {
        setFailed(true);
        loading.current = false;
      });
  }, [index, fetched]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q || !orgs) return [];
    const ein = einDigits(q);
    const hits = ein
      ? orgs.filter((o) => o.ein === ein)
      : orgs.filter((o) => o.name.toUpperCase().includes(q.toUpperCase()));
    return hits.sort((a, b) => b.total - a.total).slice(0, MAX_RESULTS);
  }, [query, orgs]);

  const searched = query.trim().length > 0 && orgs !== null;

  return (
    <div className="search">
      <label className="search-label" htmlFor="org-search">
        Search your nonprofit by name or EIN
      </label>
      <input
        id="org-search"
        type="search"
        className="search-input"
        placeholder="e.g. “food bank” or 95-1234567"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onFocus={load}
        onChange={(event) => {
          load();
          setQuery(event.target.value);
        }}
      />
      {query.trim().length > 0 && orgs === null && !failed && (
        <p className="search-note" role="status">
          Loading the organization list…
        </p>
      )}
      {failed && (
        <p className="search-note" role="alert">
          The organization list could not be loaded. Try again, or search the{" "}
          <a href={OFFICIAL_SITE} rel="noopener">
            official state site, claimit.ca.gov
          </a>
          .
        </p>
      )}
      {searched && results.length > 0 && (
        <ul className="search-results" aria-label="Matching organizations">
          {results.map((org) => (
            <li key={org.ein}>
              <a className="search-hit" href={`/org/${org.ein}`}>
                <span className="search-hit-name">{org.name}</span>
                <span className="search-hit-meta">
                  {org.city} · EIN {formatEin(org.ein)} ·{" "}
                  {org.matchCount === 1 ? "1 property" : `${count(org.matchCount)} properties`}
                </span>
                <span className="search-hit-amount">{money(org.total)}</span>
              </a>
              {org.holderLike && <p className="search-hit-caution">{HOLDER_LIKE_CAPTION}</p>}
            </li>
          ))}
        </ul>
      )}
      {searched && !failed && results.length === 0 && (
        <p className="search-note">
          No match in our data. That doesn’t settle it: we list only nonprofit matches, from
          the state’s bulk files that start at $100. Search the{" "}
          <a href={OFFICIAL_SITE} rel="noopener">
            official state site, claimit.ca.gov
          </a>
          , yourself; it holds every record.
        </p>
      )}
    </div>
  );
}
