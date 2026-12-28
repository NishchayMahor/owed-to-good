# Owed to Good — design (2026-12-28)

## Intent and why
A free public web app that matches California charities, schools and other nonprofits to unclaimed property held by the California State Controller (SCO), shows the official record behind every match, and links the state's own claim page. Entry for AWS "Amplify Your Ideas", Social Good category (closes Jan 15, 2027, 11:59 PM PT). Nishchay's goals: win something real AND do real good; every answer must come from a published record anyone can check; no AI judging people; everyone treated the same.

Why it matters: states hold billions; Illinois' treasurer hand-returned $100k to 86 food pantries; Oregon Treasury says nonprofits often don't know they're owed. CA publishes its full unclaimed-property database weekly and invites outreach; the IRS publishes the full exempt-organization list (EO BMF). Nobody bulk-matches the two for free (verified by two hostile research passes, Dec 28).

## Goals
- A judge can type a known CA charity and see real money with evidence in under 10 seconds.
- Every match shows: state record fields (owner name, reported-by, amount or share count, property ID), match tier with the exact rule that fired, and a link to the official SCO search/claim page.
- One page per organization aggregating ALL its matched properties + a plain-language "documents you'll need" checklist (EIN letter, proof of address, authorized signer) + printable one-page claim packet.
- Stats page: total $ matched, by county and charity type, methodology link.
- Weekly data refresh. Running cost ~$0 on the Amplify free tier (required in the contest article).
- Hand-verified accuracy table (>= 20 matches checked against the official SCO site) published in the repo.
- One real pantry (San Diego) handed its packet during the contest window; Nishchay does the outreach personally.

## Non-goals
- No other states in v1 (only CA bulk data is confirmed public; say "California only" plainly).
- No filing claims for anyone; no contacting owners; no storing user data; no accounts.
- No individual-person search focus (claimit.ca.gov already serves individuals; we don't rebuild it). Note: the matched dataset is nonprofit-only, so individuals simply aren't in it.
- No AI/LLM in the matching path. LLMs may help write code, never decide a match.

## Anti-goals (failure even if it "works")
- Looking like the state or like a paid finder. Every page: "Independent and free. Not the State of California. Claims are filed only at the official site" with the SCO link.
- Any money in: no ads, no donations, no paid tier, nothing that could count as "fee or other consideration" under state finder laws. VERIFY at build time: California's finder/locator rules on the SCO site (investigator registration, fee caps) and confirm a free informational site is outside them; record findings in the repo. Not legal advice; if genuinely ambiguous, ask a lawyer contact or narrow further (e.g. show county aggregates + "search yourself on the official site" deep link instead of record-level display). Data note: SCO's download page explicitly invites the public to download and conduct outreach.
- A wrong "this is your money" claim. Below the strong tier, language is "possible match — verify on the official site".

## Constraints
- Contest: live public app on AWS Amplify free tier; public repo with OSI licence + README; video < 3 min (names the competition, #AWSAmplifyCompetition first in description, no third-party trademarks/music); article 500+ words incl. running cost; proof the Agent Toolkit Amplify skill was used; one #social-good tag; build started Dec 28 (Nishchay chose AWS-first; a ClickHouse entry would use fresh code from Jan 4); submission by Jan 15, buffer from Jan 13.
- Data: CA SCO property records, weekly CSVs (full file 3.36 GB zip; $100-500 file 477 MB; $500+ file 169 MB; HEAD-checked Dec 28). IRS EO BMF per-state CSV for CA (eo files at irs.gov/pub/irs-soi/; exact CA file verified at build). Mac does heavy processing; long runs plugged in with caffeinate -ims; large raws deleted to Trash after each run (keep only derived outputs + checksums).
- Amplify Basic (free) plan pauses under load instead of billing; keep serving path light and cache-friendly. No secrets in repo; AWS account is Nishchay's (he creates it; Jet never handles passwords).

## Approaches considered
- A. Match offline, serve light: weekly pipeline (download $100+ files + EO BMF, normalize, match) runs locally/scheduled; only matched results (small) go to the app DB. Fast, reliable, ~$0. Weaker "built on AWS" story if pipeline stays local.
- B. Everything in cloud Postgres: load all tens of millions of records, match in SQL, anyone searches any name. Strongest AWS story, but free tier strain, pause risk during judging, and duplicates claimit.ca.gov.
- C. No backend: static chunked index. $0 but weaker craft and clunky at 350k orgs.
- PICKED (Nishchay, Dec 28): A-plus — A's architecture with the weekly refresh as a scheduled AWS function (Lambda/Amplify function streaming the CSVs, bounded memory) so the whole loop lives on AWS; local run is the fallback and dev harness. Chosen to maximize judge scoring without compromising build quality.

## Decided how
- Matching (deterministic, tiered; every tier's rule shown on the match):
  1. normalize names (case, punctuation, legal suffixes INC/CORP/LLC/ASSN, leading THE) + USPS-style street abbreviations on addresses;
  2. Tier 1 "strong": normalized name exact + same 5-digit zip (or same city when record lacks zip);
  3. Tier 2 "likely": normalized name exact + same metro/county, or name exact statewide when the name is unique in EO BMF;
  4. Tier 3 "possible": high-similarity name (edit distance / token set, threshold tuned on a labelled sample) + address corroboration; always labelled "verify yourself".
  Common/ambiguous names (name maps to >1 EIN) are never Tier 1/2. Thresholds tuned against the hand-labelled sample and reported in the accuracy table.
- Default view filters to >= $100 total per org (St. Louis lesson: tiny claims ignored); smaller items still listed on the org page. Securities ("shares") shown as share counts, never a dollar guess.
- Stack: Amplify Gen 3 (amplify.jsonc), TypeScript, Next.js (SSR/ISR on Amplify hosting), Amplify Data over managed Postgres for matches/orgs/stats, scheduled function for refresh, CloudWatch logs as pipeline proof. Builder-check calls (Jet, Dec 28):
  (1) ~$0 is the HARD constraint; the stack gives way. Amplify Basic's managed Postgres is reported to pause at $0 rather than bill; verify on day one, and if record-level Postgres would cost real money, swap the match store to DynamoDB or S3-backed JSON without changing the UI contract.
  (2) "No code before Jan 4" protects ClickHouse eligibility, which covers submitted code only: all code in either contest repo is written Jan 4+. Throwaway labelling scripts for the 100-pair golden sample stay local, enter no repo, and are rewritten from scratch if an equivalent is needed later.
  (3) Pipeline is built as one portable module, run locally first (Jan 4-7). It is lifted to ONE scheduled Amplify/Lambda function with chunked streaming only if it fits comfortably in limits; no Step Functions scope creep. The article claims exactly what is true at submission.
  (4) Day-one scaffold uses the Agent Toolkit Amplify skill, so the design fits its output rather than bolting proof on; keep the transcript, screenshots and commit trail as the required proof, and state it in the article. Repo public from day one (MIT), clean commits, CI lint+tests.
- Verification: pipeline unit tests on normalizer + matcher with fixture records; golden-sample test (hand-labelled 100 pairs) gating precision at Tier 1 >= 99% / Tier 2 >= 95% measured on the labelled sample; 20-match hand check vs official site published in repo; load check of the live site before submission.
- Timeline: Dec 29-Jan 3 design sign-off, repo scaffold plan, AWS account + Amplify skill setup by Nishchay, legal check, labelled sample built from public data; Jan 4-7 pipeline + matching + accuracy table; Jan 8-10 app UI + stats; Jan 11-12 polish, video, article; Jan 13 submit. Kill/pivot: if Tier-1 precision can't hit target by Jan 7, narrow to exact-match-only (still valuable) rather than loosen rules.
- Claims outreach: Nishchay personally contacts 1-3 San Diego pantries with their packets (email/phone, his words); the app never contacts anyone.

## Left to the builder
- Exact IRS file layout handling (EO BMF columns, NTEE decoding for "pantry/school" labels).
- DB schema details, chunking of the CSV streams, and whether stats are precomputed rows or on-demand queries.
- UI layout/branding (clean, non-governmental look; name may change from "Owed to Good" if a better one appears before submission).
- Whether ClickHouse dual entry is pursued after Jan 15 (separate decision; code reuse allowed only per both contests' rules, checked then).

## Post-approval deviations

Changes made after this design was approved.

- **Banner wording.**
  - Spec: "Independent and free. Not the State of California. Claims are filed only at the official site", with the SCO link (`ucpi.sco.ca.gov`).
  - Shipped: "Owed to Good is independent and free. It is not affiliated with the State of California. Claims are filed only at the official State Controller site. We never charge a fee, never file claims, and never contact property owners." followed by the link "Official site: claimit.ca.gov".
  - Why: the shipped text makes every claim the spec's wording makes, adds three more, and links the State Controller's claim site (claimit.ca.gov) directly.
