import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MatchTable from "@/app/components/MatchTable";
import { getDataSource } from "@/app/lib/data";
import {
  count,
  DOCUMENTS_CHECKLIST,
  einDigits,
  formatEin,
  HOLDER_LIKE_CAPTION,
  money,
  OFFICIAL_SITE,
  possibleDollars,
  possibleNote,
  TIER_LABELS,
} from "@/app/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ ein: string }> };

/** Accepts the EIN as typed anywhere in the UI (20-0103575 or 200103575); canonical URLs stay raw digits. */
async function paramEin(params: Props["params"]): Promise<string> {
  const { ein } = await params;
  return einDigits(decodeURIComponent(ein)) ?? ein;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const org = await getDataSource().getOrg(await paramEin(params));
  return { title: org ? `${org.name} — Owed to Good` : "Organization not found — Owed to Good" };
}

export default async function OrgPage({ params }: Props) {
  const source = getDataSource();
  const ein = await paramEin(params);
  const org = await source.getOrg(ein);
  if (!org) notFound();
  const matches = await source.getMatches(ein);
  const possible = possibleDollars(matches);
  const tierCounts = ([1, 2, 3] as const).filter((t) => org.tiers[t] > 0);

  return (
    <article className="org">
      <header className="org-head">
        <p className="org-kicker">
          {org.city} · EIN {formatEin(org.ein)}
        </p>
        <h1>{org.name}</h1>
        <p className="org-total">
          <strong>{money(org.total)}</strong>{" "}
          {org.shareCount > 0 && <>+ {count(org.shareCount)} securities shares </>}
          across {org.matchCount === 1 ? "1 matched property" : `${count(org.matchCount)} matched properties`}
        </p>
        {possible > 0 && <p className="org-possible">{possibleNote(possible)}</p>}
        <ul className="org-tiers" aria-label="Match confidence">
          {tierCounts.map((t) => (
            <li key={t} className={`tier tier-${t}`}>
              {org.tiers[t]} × {TIER_LABELS[t]}
            </li>
          ))}
        </ul>
        {org.holderLike && <p className="caution">{HOLDER_LIKE_CAPTION}</p>}
      </header>

      <section className="claim-how">
        <div>
          <h2>How to claim — free, at the official site</h2>
          <p>
            Search each property ID at{" "}
            <a href={OFFICIAL_SITE} rel="noopener">
              claimit.ca.gov
            </a>{" "}
            to see the official record and start the claim. You’ll need:
          </p>
          <ul className="checklist">
            {DOCUMENTS_CHECKLIST.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <Link className="packet-link" href={`/org/${org.ein}/packet`}>
          Print the claim packet →
        </Link>
      </section>

      <section>
        <h2>The matches, with their evidence</h2>
        <MatchTable matches={matches} />
      </section>
    </article>
  );
}
