# Article draft (builder.aws.com)

> DRAFT for Nishchay's review. Nothing below gets posted by Jet. Tag: #social-good. App URL is final; replace https://github.com/NishchayMahor/owed-to-good before posting. Contest requires 500+ words and a running-cost section; this draft is ~800 words.

---

# Owed to Good: California may owe its nonprofits $16.9 million, so I built the site that tells them

States are sitting on billions of dollars in unclaimed property: forgotten refunds, uncashed vendor checks, dormant accounts. The money legally belongs to its owners, and states publish the records and wait. People eventually search for their own names. Nonprofits almost never do. A food pantry has no accounts-receivable department hunting for a $287 check from 1998, so the money just sits there.

Illinois showed what happens when someone actually looks. In 2019 the state treasurer's office cross-checked its unclaimed property list against food banks and hand-returned about $100,000 to 86 food pantries. That took a state office doing manual work for its own state, once. I wondered: California publishes its entire unclaimed-property database every week, and the IRS publishes every tax-exempt organization in the state. Nobody was bulk-matching the two. So for the AWS Amplify Your Ideas hackathon I automated the Illinois idea for all of California.

## What I built

Owed to Good is a free site where anyone can type a California nonprofit's name and see whether the State Controller is holding money for it, with the official record behind every match and a link to the state's own claim page.

The person I built it for is specific: a volunteer treasurer at a small food pantry. She does the books on a laptop after hours. She types her pantry's name, and ten seconds later she is looking at the state's own records of money that appears to match her organization, the exact rule that matched each record, and a printable one-page claim packet listing the documents she needs (EIN letter, proof of address, authorized signer). The claim itself is filed on the official State Controller site; my app never touches it.

Some ground rules are built into every page. The site is not affiliated with the State of California, and a banner says so everywhere. It is free forever: no accounts, no fees, no donations, nothing that could make it a paid "finder" under state law. And no AI judges anyone. Matching is deterministic, every tier's rule is shown on the match, and every match links to the official record.

## How it works

A local pipeline streams the Controller's published CSVs (15,302,298 property records) against the IRS exempt-organization file for California and matches them in three tiers: Tier 1 needs an exact normalized name plus an address-grade tie, Tier 2 is an exact name with weaker corroboration, and Tier 3 is labeled "verify yourself" and treated that way in every headline. Then we checked our own work by hand: 24 matches verified against the state's official records, deliberately including the suspicious cases and the pantries we planned to contact, not a random sample. Tier 1 scored zero wrong out of 12. The hand-check also proved two Tier 2 match paths too weak, so we demoted 1,051 matches to "verify yourself" and our headline number shrank by about $1.5 million. I consider that a feature. The same discipline runs through the plumbing: a hand-labeled golden fixture gates every matcher change (a demotion cannot ship if precision drops), and the database publisher refuses to commit a run that would wipe or shrink the live tables, so a corrupted weekly file cannot destroy the site. The full hand-check table is in the repo.

## What it found

$16,874,869 in strong and probable matches for 6,947 California nonprofits, and $24.5 million across 9,703 organizations when the verify-yourself tier is included. Real examples: the San Diego Rescue Mission appears to be owed $1,883.87 across six records, one verified against its exact IRS address. The Fallbrook Food Pantry likely has $1,000 waiting. The Santee Food Bank has $287.22 on an exact IRS address match, verified. Union Rescue Mission in Los Angeles: $9,051. The Merced County Food Bank: $5,731. No dollars have been recovered yet; the site went live during the contest window, and I am personally handing the first claim packets to San Diego pantries now.

## Running cost

Approximately $0. The site runs on the AWS Amplify free tier (Amplify Gen 3 hosting plus its managed Postgres, which pauses rather than bills under load; the serving path is light and cache-friendly). The data pipeline runs locally: the full 15.3 million-record refresh takes about 54 seconds and 418 MB of memory on my laptop, measured and documented in the repo. The only inputs are files the state and the IRS publish for free. The whole thing can keep running forever at effectively no cost, which is the point: free forever is a safety rule, not a pricing tier.

I scaffolded the app with the AWS Agent Toolkit's Amplify skill; the install and usage proof is committed in the repo (docs/proof/agent-toolkit-install.md).

## What's next

California first, because California publishes everything. The pipeline is one portable module, so the next state that publishes bulk records gets the same treatment, and the end state is nationwide coverage with continuous monitoring: every week, newly reported funds matched and surfaced before anyone has to go looking. From there the same engine extends naturally to claim-tracking dashboards and richer claim-packet automation for the organizations that need the most hand-holding. Nearer term: hand the packets to the San Diego pantries, watch the first real claim go through, and publish what happens, honestly, either way.

App: https://owed-to-good.amplify.app
Repo: https://github.com/NishchayMahor/owed-to-good (MIT)
Demo video (2 min): https://youtu.be/cB0Kk8Dt3yw

---

> Post-review notes for Nishchay:
> - Replace https://owed-to-good.amplify.app with the production URL (or the preview URL https://preview-e4e3--owed-to-good.amplify.app if production is not deployed by submission; decide at the pre-submission gate).
> - Replace https://github.com/NishchayMahor/owed-to-good once the repo is public.
> - Update the "no dollars recovered yet" line if outreach lands before posting; never claim a recovery that has not happened.
> - The Illinois figure (~$100k to 86 pantries) comes from the design doc's research pass; re-verify the citation link before posting.
