import type { Metadata } from "next";
import { OFFICIAL_SITE, TIER_LABELS } from "@/app/lib/format";

export const metadata: Metadata = { title: "How we match" };

export default function MethodologyPage() {
  return (
    <article className="prose">
      <h1>How we match, in plain words</h1>
      <p>
        California’s State Controller publishes its full unclaimed-property database every week and
        invites outreach. The IRS publishes the full list of exempt organizations. We compare the
        two, nothing else. Every match you see is the result of a written rule anyone can read and
        re-run; no AI decides a match, ever.
      </p>

      <h2>The three tiers</h2>
      <dl className="tier-defs">
        <dt className="tier tier-1">{TIER_LABELS[1]}</dt>
        <dd>
          The organization’s name, after normalizing things like “INC” and punctuation, is exactly
          the owner name on the state record, <em>and</em> the place agrees: the same 5-digit ZIP,
          or the same city when the name belongs to only one organization statewide and is
          distinctive: three or more meaningful words, no type-bearing suffix trimmed, and not
          congregation-style (a name like FIRST BAPTIST CHURCH that repeats across towns).
        </dd>
        <dt className="tier tier-2">{TIER_LABELS[2]}</dt>
        <dd>
          The name matches exactly and is distinctive: three or more meaningful words, no
          type-bearing suffix (like “ASSN” or “CORP”) had to be trimmed to make the names equal,
          and not a congregation-style name that repeats across chapters. But one leg of the
          strong case is missing. Either the name belongs to only one organization statewide while
          the record carries no ZIP or city agreement to corroborate it, or several organizations
          share the name and the record’s city picks exactly one of them. Each match’s
          evidence sentence says which case it is.
        </dd>
        <dt className="tier tier-3">{TIER_LABELS[3]}</dt>
        <dd>
          Everything weaker. The names agree but something gives us pause: the name is short or
          congregation-style, even when the city agrees; it only matched after trimming a
          type-bearing suffix; or neither ZIP nor city corroborates it. Always labelled “verify
          yourself”, and never presented as money in hand.
        </dd>
      </dl>
      <p>
        A name shared by several organizations counts as a strong or probable match only when the
        record’s address evidence (ZIP or city) picks exactly one of them; when nothing does,
        it never rises above “possible”. Each match shows the exact sentence of the rule that
        fired: the same sentence our pipeline recorded when it made the match.
      </p>

      <h2>How we checked ourselves</h2>
      <p>
        Before building the matcher we hand-checked a sample of 100 candidate matches from the
        public data. On that sample, Tier 1 precision measured 100%, and our test suite
        permanently gates Tier 1 at ≥ 99% and Tier 2 at ≥ 95%; the build fails if a change to the
        matcher drops below that. The sample’s findings and the run reports live in the
        public repository under <code>docs/superpowers/specs/golden-sample-notes.md</code> and{" "}
        <code>docs/proof/</code>, so anyone can re-check the work.
      </p>

      <h2>What we leave out</h2>
      <ul>
        <li>
          <strong>Holder-like names.</strong> Some owner names also appear as businesses that hold
          unclaimed funds for others (banks, brokerages, operating companies with an affiliated
          trust). Those organizations stay listed and searchable with a plain caution, but their
          dollars are excluded from every total and top list.
        </li>
        <li>
          <strong>Items under $100 by default.</strong> The state’s bulk files we process start at
          $100, and each organization’s page keeps anything smaller behind a clearly labelled
          toggle, so the headline numbers stay conservative.
        </li>
        <li>
          <strong>Securities as dollars.</strong> Share counts are shown as shares. We never guess
          what they’re worth.
        </li>
      </ul>

      <h2>What this site is not</h2>
      <p>
        We are not the State of California, not an heir finder, and not a law firm. Nothing here is
        legal advice. We never charge a fee, never file claims, and never contact property owners.
        The only place to verify a record and claim it is the State Controller’s official site:{" "}
        <a href={OFFICIAL_SITE} rel="noopener">
          claimit.ca.gov
        </a>
        .
      </p>
    </article>
  );
}
