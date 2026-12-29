import Link from "next/link";
import Search from "@/app/components/Search";
import { getDataSource, strongOrgCount } from "@/app/lib/data";
import { count, money0, OFFICIAL_SITE } from "@/app/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  const source = getDataSource();
  const [stats, orgs] = await Promise.all([source.getStats(), source.listOrgs()]);
  const strong = stats.dollarsByTier[1] + stats.dollarsByTier[2];
  const strongOrgs = strongOrgCount(orgs);
  const possible = stats.dollarsByTier[3];

  return (
    <>
      <section className="hero">
        <p className="hero-kicker">California is holding money that may belong to nonprofits.</p>
        <h1 className="hero-number">{money0(strong)}</h1>
        <p className="hero-sub">
          found for {count(strongOrgs)} California nonprofits in strong and probable matches,
          with another {money0(possible)} in possible matches to verify yourself.{" "}
          {count(stats.orgCount)} organizations in all.
        </p>
        <Search />
        <p className="hero-how">
          Find your organization → check the evidence behind each match → claim it free at the
          state’s official site. We just point; the money and the claim stay between you and the
          State Controller.
        </p>
      </section>

      <section className="steps" aria-label="How it works">
        <h2>Three steps, no catch</h2>
        <ol>
          <li>
            <h3>Search your nonprofit</h3>
            <p>Type its name or EIN. Everything here comes from two public files: the State
            Controller’s unclaimed-property records and the IRS exempt-organization list.</p>
          </li>
          <li>
            <h3>Check the evidence</h3>
            <p>Every match shows the state’s own record and the exact rule that matched it, in
            plain words. Never a score, never a guess by an AI.</p>
          </li>
          <li>
            <h3>Claim at the official site</h3>
            <p>Print the claim packet, gather the documents it lists, and file free at{" "}
            <a href={OFFICIAL_SITE} rel="noopener">claimit.ca.gov</a>. We never touch the claim.</p>
          </li>
        </ol>
      </section>

      <section className="home-links">
        <Link href="/stats">See all the numbers →</Link>
        <Link href="/methodology">How the matching works →</Link>
      </section>
    </>
  );
}
