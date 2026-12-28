"use client";

/**
 * The matched properties of one org: every row shows the state record, the exact rule that
 * matched it, and the official claim link. Items under $100 sit behind a toggle (securities
 * stay visible — we never guess their dollar value); long lists paginate.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { MatchRow } from "@/app/lib/data";
import { count, money, OFFICIAL_SITE, TIER_LABELS } from "@/app/lib/format";

const FLOOR = 100;
const PAGE_SIZE = 50;

const isSmall = (m: MatchRow) => m.shares === null && (m.amount ?? 0) < FLOOR;

function amountText(m: MatchRow): string {
  if (m.shares !== null) {
    const shares = `${count(m.shares)} share${m.shares === 1 ? "" : "s"}`;
    return m.amount ? `${money(m.amount)} + ${shares}` : shares;
  }
  return m.amount ? money(m.amount) : "Value not listed";
}

type PagerProps = { current: number; pages: number; setPage: (page: number) => void };

/** When a step lands on a boundary, focus moves to the opposite button so it is never dropped
 *  on a control that just became disabled. */
function Pager({ current, pages, setPage }: PagerProps) {
  const prev = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  // Focus must move AFTER the re-render that disables the boundary button, or it is lost.
  const pending = useRef<"prev" | "next" | null>(null);
  useEffect(() => {
    if (pending.current === "prev") prev.current?.focus();
    if (pending.current === "next") next.current?.focus();
    pending.current = null;
  }, [current]);
  const go = (page: number) => {
    pending.current = page === pages - 1 ? "prev" : page === 0 ? "next" : null;
    setPage(page);
  };
  return (
    <nav className="pager" aria-label="Match pages">
      <button ref={prev} type="button" onClick={() => go(current - 1)} disabled={current === 0}>
        ← Previous
      </button>
      <span aria-live="polite">{`Page ${current + 1} of ${pages}`}</span>
      <button
        ref={next}
        type="button"
        onClick={() => go(current + 1)}
        disabled={current === pages - 1}
      >
        Next →
      </button>
    </nav>
  );
}

export default function MatchTable({ matches }: { matches: MatchRow[] }) {
  const [showSmall, setShowSmall] = useState(false);
  const [page, setPage] = useState(0);

  const smallCount = useMemo(() => matches.filter(isSmall).length, [matches]);

  const visible = useMemo(() => {
    const rows = showSmall ? [...matches] : matches.filter((m) => !isSmall(m));
    return rows.sort((a, b) => a.tier - b.tier || (b.amount ?? 0) - (a.amount ?? 0));
  }, [matches, showSmall]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = visible.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const pager = pages > 1 ? <Pager current={current} pages={pages} setPage={setPage} /> : null;

  return (
    <div className="matches">
      {pager}
      <ol className="match-list" aria-label="Matched properties">
        {slice.map((m) => (
          <li key={`${m.propertyId}-${m.ein}`} className="match">
            <div className="match-head">
              <div>
                <p className="match-owner">{m.ownerName}</p>
                <p className="match-where">
                  {[m.ownerAddress, m.city, m.zip5].filter(Boolean).join(", ") ||
                    "No address on the record"}
                </p>
              </div>
              <p className="match-amount">{amountText(m)}</p>
            </div>
            <p className={`tier tier-${m.tier}`}>{TIER_LABELS[m.tier]}</p>
            <p className="evidence">{m.rule}</p>
            <dl className="match-facts">
              <div>
                <dt>Property ID</dt>
                <dd>
                  <code className="property-id">{m.propertyId}</code>
                </dd>
              </div>
              <div>
                <dt>Property type</dt>
                <dd>{m.propertyType}</dd>
              </div>
              <div>
                <dt>Reported by</dt>
                <dd>{m.holderName}</dd>
              </div>
            </dl>
            <a className="official-link" href={OFFICIAL_SITE} rel="noopener">
              Official record &amp; claim — search this property ID at claimit.ca.gov ↗
            </a>
          </li>
        ))}
      </ol>
      {pager}
      {smallCount > 0 && (
        <button
          type="button"
          className="small-toggle"
          aria-pressed={showSmall}
          onClick={() => {
            setShowSmall(!showSmall);
            setPage(0);
          }}
        >
          {showSmall
            ? `Hide ${count(smallCount)} item${smallCount === 1 ? "" : "s"} under $100`
            : `Show ${count(smallCount)} smaller item${smallCount === 1 ? "" : "s"} under $100`}
        </button>
      )}
    </div>
  );
}
