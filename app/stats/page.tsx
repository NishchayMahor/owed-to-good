import type { Metadata } from "next";
import Link from "next/link";
import { getDataSource, strongOrgCount } from "@/app/lib/data";
import { count, formatEin, money, money0, TIER_LABELS } from "@/app/lib/format";
import { nteeLabel } from "@/app/lib/ntee";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "The numbers" };

/** byCity keys come straight from messy state records; keep only the ones that look like places. */
const looksLikeCity = (name: string) => /^[A-Z][A-Z .'-]{2,}$/.test(name) && name !== "UNKNOWN";

function Bar({ label, value, max, note }: { label: string; value: number; max: number; note?: string }) {
  return (
    <li className="bar-row">
      <span className="bar-label">{label}</span>
      <span className="bar-track">
        <span className="bar-fill" style={{ width: `${Math.max(1, (value / max) * 100)}%` }} />
      </span>
      <span className="bar-value">
        {money0(value)}
        {note && <em> {note}</em>}
      </span>
    </li>
  );
}

export default async function StatsPage() {
  const source = getDataSource();
  const [stats, orgs] = await Promise.all([source.getStats(), source.listOrgs()]);

  const strong = stats.dollarsByTier[1] + stats.dollarsByTier[2];
  const tierMax = Math.max(...Object.values(stats.dollarsByTier));

  const topCities = Object.entries(stats.byCity)
    .filter(([name]) => looksLikeCity(name))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const cityMax = topCities[0]?.[1] ?? 1;

  const topTypes = Object.entries(stats.byNtee)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const typeMax = topTypes[0]?.[1] ?? 1;

  // Holder-like orgs never appear in top lists.
  const topOrgs = orgs
    .filter((o) => !o.holderLike)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  return (
    <article className="stats">
      <header>
        <h1>The numbers</h1>
        <p>
          <strong>{money0(strong)}</strong> in strong and probable matches for{" "}
          {count(strongOrgCount(orgs))} California nonprofits, with another{" "}
          {money0(stats.dollarsByTier[3])} in possible matches to verify —{" "}
          {count(stats.orgCount)} organizations in all. {count(stats.holderLikeCount)}{" "}
          further organizations are flagged holder-like and excluded from every total here.{" "}
          <Link href="/methodology">How we match and what we exclude →</Link>
        </p>
      </header>

      <section>
        <h2>By match confidence</h2>
        <ul className="bars" aria-label="Dollars by match tier">
          {([1, 2, 3] as const).map((t) => (
            <Bar key={t} label={TIER_LABELS[t]} value={stats.dollarsByTier[t]} max={tierMax} />
          ))}
        </ul>
        <p className="fine">
          Per-organization totals (including the list below) include “verify yourself” amounts.
          The headline figure counts only strong and probable matches: the possible tier is leads
          to check, not money in hand.
        </p>
      </section>

      <section>
        <h2>Top cities</h2>
        <ul className="bars" aria-label="Dollars by city">
          {topCities.map(([city, dollars]) => (
            <Bar key={city} label={city} value={dollars} max={cityMax} />
          ))}
        </ul>
        <p className="fine">These totals include possible matches that still need verification.</p>
      </section>

      <section>
        <h2>By kind of nonprofit</h2>
        <ul className="bars" aria-label="Dollars by organization type">
          {topTypes.map(([code, dollars]) => (
            <Bar key={code} label={nteeLabel(code)} value={dollars} max={typeMax} />
          ))}
        </ul>
        <p className="fine">These totals include possible matches that still need verification.</p>
      </section>

      <section>
        <h2>Most owed</h2>
        <ol className="top-orgs">
          {topOrgs.map((org) => (
            <li key={org.ein}>
              <Link href={`/org/${org.ein}`}>{org.name}</Link>
              <span className="top-org-meta">
                {org.city} · EIN {formatEin(org.ein)}
              </span>
              <span className="top-org-amount">{money(org.total)}</span>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
