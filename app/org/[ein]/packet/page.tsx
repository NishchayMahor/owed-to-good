import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/app/components/PrintButton";
import { getDataSource } from "@/app/lib/data";
import {
  amountText,
  count,
  DOCUMENTS_CHECKLIST,
  einDigits,
  formatEin,
  HOLDER_LIKE_CAPTION,
  INDEPENDENCE_TEXT,
  money,
  OFFICIAL_SITE,
  possibleDollars,
  possibleNote,
  ruleText,
  TIER_LABELS,
} from "@/app/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ ein: string }> };

/** Accepts the EIN as typed anywhere in the UI (20-0103575 or 200103575). */
async function paramEin(params: Props["params"]): Promise<string> {
  const { ein } = await params;
  return einDigits(decodeURIComponent(ein)) ?? ein;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const org = await getDataSource().getOrg(await paramEin(params));
  return { title: org ? { absolute: `Claim packet for ${org.name}` } : "Claim packet" };
}

export default async function PacketPage({ params }: Props) {
  const ein = await paramEin(params);
  const source = getDataSource();
  const org = await source.getOrg(ein);
  if (!org) notFound();
  const matches = (await source.getMatches(ein)).sort(
    (a, b) => a.tier - b.tier || (b.amount ?? 0) - (a.amount ?? 0),
  );
  const possible = possibleDollars(matches);
  const generated = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <article className="packet">
      <div className="packet-actions">
        <Link href={`/org/${org.ein}`}>← Back to {org.name}</Link>
        <PrintButton />
      </div>

      <header className="packet-head">
        <h1>Unclaimed-property claim packet</h1>
        <p className="packet-org">
          <strong>{org.name}</strong> · {org.city} · EIN {formatEin(org.ein)}
        </p>
        <p>
          {matches.length === 1 ? "1 matched property" : `${count(matches.length)} matched properties`}{" "}
          totaling {money(org.total)}
          {possible > 0 && <> ({possibleNote(possible)})</>}
          {org.shareCount > 0 && <> plus {count(org.shareCount)} securities shares</>} · prepared{" "}
          {generated} by Owed to Good
        </p>
        {org.holderLike && <p className="caution">{HOLDER_LIKE_CAPTION}</p>}
      </header>

      <section>
        <h2>How to file, free</h2>
        <ol className="packet-steps">
          <li>
            Go to the State Controller’s official site: <strong>{OFFICIAL_SITE}</strong>
          </li>
          <li>Search each property ID below and confirm the record matches your organization.</li>
          <li>File the claim on that site. There is never a fee.</li>
        </ol>
        <h2>Documents you’ll need</h2>
        <ul className="checklist">
          {DOCUMENTS_CHECKLIST.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="fine">
          The official record may list co-owners. Bring documents for your organization’s authorized
          signer; the State Controller’s site shows the full record when you file.
        </p>
      </section>

      <section>
        <h2>The properties</h2>
        <div className="table-scroll" role="region" aria-label="Matched properties table" tabIndex={0}>
          <table className="packet-table">
            <thead>
              <tr>
                <th scope="col">Property ID</th>
                <th scope="col">Owner on the state record</th>
                <th scope="col">Amount</th>
                <th scope="col">Reported by</th>
                <th scope="col">Why we matched it</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => (
                <tr key={`${m.propertyId}-${m.ein}`}>
                  <td>
                    <code className="property-id">{m.propertyId}</code>
                  </td>
                  <td>
                    {m.ownerName}
                    <br />
                    <span className="packet-where">
                      {[m.ownerAddress, m.city, m.zip5].filter(Boolean).join(", ") || "No address on record"}
                    </span>
                  </td>
                  <td>{amountText(m.amount, m.shares)}</td>
                  <td>{m.holderName}</td>
                  <td>
                    {TIER_LABELS[m.tier]}. {ruleText(m.rule)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="packet-foot">
        <p>{INDEPENDENCE_TEXT}</p>
        <p>
          Verify every record yourself at {OFFICIAL_SITE} before filing. This packet is information,
          not legal advice.
        </p>
      </footer>
    </article>
  );
}
