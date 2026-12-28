# Owed to Good Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free public web app that matches California nonprofits to unclaimed property held by the CA State Controller, with evidence and official claim links on every match.

**Architecture:** One portable TypeScript pipeline module (download → normalize → match → aggregate) run locally first and lifted to a single scheduled Amplify function only if it fits limits; matched results (small) are published to Amplify Data; a Next.js app serves search, org pages and stats. No AI in the matching path.

**Tech Stack:** Amplify Gen 3 (`amplify.jsonc`), TypeScript, Next.js, Vitest, Papaparse (streaming CSV), unzipper, Gen 3 backend block with managed Postgres (the skill's Gen 3 way; "Amplify Data" is Gen 2 wording; swap store if Postgres is not $0 — verify at first deploy).

**Spec:** `docs/superpowers/specs/2026-12-28-owed-to-good-design.md`

**Execution:** subagent-driven (approved by Nishchay, Dec 28): fresh implementer per task on a model matched to the task (cheaper for mechanical tasks, strongest for the matcher, golden tuning and UI), fresh reviewer per task, whole-branch review at the end.

## Global Constraints

- Build started Dec 28, 2026 (Nishchay chose the early start): this repo is AWS-only. A ClickHouse entry, if any, is written fresh from Jan 4 in its own repo; nothing from this repo is submitted there.
- Running cost ~$0 on the Amplify Basic plan is HARD; the stack gives way (spec, builder-check call 1).
- Every page shows: "Independent and free. Not the State of California. Claims are filed only at the official site." linking `https://ucpi.sco.ca.gov/en/Property/SearchIndex`.
- No ads, donations, accounts, analytics with PII, or anything that could be "fee or other consideration" under finder laws.
- Matching is deterministic; every shown match names the rule that fired. No LLM decides a match.
- Default org list view filters to total ≥ $100; smaller items still listed on the org page.
- Securities records show share counts, never a dollar guess.
- Repo public, MIT licence, README from first commit. No secrets ever. No attribution lines in commits.
- Scaffold (Task 1) MUST be produced with the AWS Agent Toolkit Amplify skill; keep transcript + screenshots in `docs/proof/`.
- Submission deadline Jan 15, 11:59 PM PT; internal freeze Jan 13. Kill rule: if Tier-1 precision < 99% on the golden sample by Jan 7, drop Tier 3 and ship exact-match-only.

## Review Focus

1. CSV oddities (BOM, embedded commas/quotes, short rows) in SCO files must not crash or silently drop rows → Task 4 fixture test `malformed-rows.csv`.
2. Common org names mapping to many EINs ("ST MARYS CHURCH") must never surface as Tier 1/2 → Task 6 ambiguity test.
3. Records with missing/invalid zip must still be matchable at Tier 2/3, never Tier 1 → Task 6 test.
4. Search for an org with no matches must show a clear empty state with the official-site link, not a blank page → Task 9 test.
5. An org with hundreds of properties (large university) must render paginated without timeout → Task 9 test with synthetic 500-match org.

---

### Task 1: Scaffold with the Amplify skill (Jan 4)

**Files:**
- Create: repo root via Agent Toolkit Amplify skill (`amplify.jsonc`, Next.js app, `package.json`), `LICENSE` (MIT), `README.md`, `.github/workflows/ci.yml` (lint + `vitest run`), `docs/proof/`.

**Interfaces:**
- Produces: working `npm run dev`, `npm test`, deployed skeleton URL (deploy step done with Nishchay signed in; Jet never handles credentials).

- [ ] **Step 1: Run the Agent Toolkit Amplify skill to scaffold; save transcript + screenshots to `docs/proof/`**
- [ ] **Step 2: Add CI, MIT licence, README (what/why, "not the state" banner text, data sources)**
- [ ] **Step 3: Verify Postgres-at-$0 assumption on the Amplify Basic plan from the live console with Nishchay; record the answer in `docs/proof/cost-check.md`. If not $0, switch data layer choice to DynamoDB now**
- [ ] **Step 4: Run `npm test` (empty suite passes), deploy skeleton, commit**

### Task 2: Data contracts and fixtures

**Files:**
- Create: `pipeline/src/types.ts`, `pipeline/fixtures/sco-sample.csv`, `pipeline/fixtures/eobmf-sample.csv`, `pipeline/fixtures/malformed-rows.csv`
- Test: `pipeline/test/types.test.ts`

**Interfaces:**
- Produces: `type ScoRecord = { propertyId: string; ownerName: string; ownerAddress: string | null; city: string | null; zip5: string | null; amount: number | null; shares: number | null; propertyType: string; holderName: string }`, `type EoOrg = { ein: string; name: string; city: string; zip5: string; ntee: string | null; subsection: string }`

- [ ] **Step 1: Write failing test asserting fixture CSVs parse into these types (10 real public rows each, sources cited in fixture header comments)**
- [ ] **Step 2: Run test, expect FAIL (parser missing)**
- [ ] **Step 3: Implement `parseScoCsv(stream: Readable): AsyncIterable<ScoRecord>` and `parseEoBmfCsv(stream: Readable): AsyncIterable<EoOrg>` in `pipeline/src/parse.ts` with Papaparse streaming; malformed rows go to a counted reject list, never throw**
- [ ] **Step 4: Run tests incl. `malformed-rows.csv` (asserts N rejects, M parsed), expect PASS; commit**

### Task 3: Normalizer

**Files:**
- Create: `pipeline/src/normalize.ts`
- Test: `pipeline/test/normalize.test.ts`

**Interfaces:**
- Produces: `normalizeName(raw: string): string` (uppercase; strip punctuation; drop leading THE; drop suffix tokens INC, INCORPORATED, CORP, LLC, LTD, ASSN, ASSOCIATION, FOUNDATION kept? — FOUNDATION is KEPT, it distinguishes orgs; drop only legal-form tokens), `normalizeZip(raw: string | null): string | null` (first 5 digits or null).

- [ ] **Step 1: Write failing tests: "The Food Bank, Inc." → "FOOD BANK"; "ST. MARY'S CHURCH" → "ST MARYS CHURCH"; "SAN DIEGO FOOD BANK CORP" → "SAN DIEGO FOOD BANK"; zip "92122-1234" → "92122"; zip "N/A" → null**
- [ ] **Step 2: Run, expect FAIL** 
- [ ] **Step 3: Implement; Step 4: run, PASS; commit**

### Task 4: SCO downloader/streamer

**Files:**
- Create: `pipeline/src/fetch.ts`
- Test: `pipeline/test/fetch.test.ts` (local zip fixture; no network in tests)

**Interfaces:**
- Produces: `streamScoRecords(zipPaths: string[]): AsyncIterable<ScoRecord>` (unzipper entry stream → parseScoCsv), `downloadScoZips(dest: string): Promise<string[]>` downloading the $500+ and $100–500 zips (169 MB + 477 MB; URLs in spec) with sha256 + Last-Modified recorded to `dest/manifest.json`.

- [ ] **Step 1: Failing test: zip fixture containing sco-sample.csv streams the same records as Task 2's direct parse**
- [ ] **Step 2–4: FAIL → implement → PASS; commit.** Live download is exercised once manually on Jan 4 (Mac plugged in, `caffeinate -ims`); raw zips land in a scratch dir and go to Trash after each successful run (manifest + derived outputs kept)

### Task 5: EO BMF loader and index

**Files:**
- Create: `pipeline/src/eobmf.ts`
- Test: `pipeline/test/eobmf.test.ts`

**Interfaces:**
- Produces: `buildOrgIndex(orgs: AsyncIterable<EoOrg>): Promise<OrgIndex>` where `OrgIndex = { byName: Map<string, EoOrg[]>; isUniqueName(norm: string): boolean; get(ein: string): EoOrg | undefined }` (keys are normalized names). Verify at implementation which IRS file covers CA (`eo_ca.csv` vs regional `eo*.csv`) and record the URL in the manifest.

- [ ] **Step 1: Failing test: fixture orgs index; duplicate-name org yields `isUniqueName === false`**
- [ ] **Step 2–4: FAIL → implement → PASS; commit**

### Task 6: Matcher

**Files:**
- Create: `pipeline/src/match.ts`, `pipeline/fixtures/golden-sample.json` (100 labelled pairs, built from public data; labelling tooling stays out of the repo per spec)
- Test: `pipeline/test/match.test.ts`, `pipeline/test/golden.test.ts`

**Interfaces:**
- Produces: `matchRecord(rec: ScoRecord, index: OrgIndex): Match | null` with `type Match = { propertyId: string; ein: string; tier: 1 | 2 | 3; rule: string; record: ScoRecord }`; `rule` is the human-readable sentence shown in the UI (e.g. "Exact name and ZIP match").

- [ ] **Step 1: Failing unit tests: Tier 1 (name+zip), Tier 2 (name+county / unique statewide), Tier 3 (similarity+address), ambiguity guard (name→2 EINs never Tier 1/2), missing zip never Tier 1**
- [ ] **Step 2–4: FAIL → implement (token-set similarity threshold constant, tuned later) → PASS; commit**
- [ ] **Step 5: Golden test: precision on `golden-sample.json` Tier 1 ≥ 99%, Tier 2 ≥ 95%; tune thresholds until green or invoke the kill rule; commit**

### Task 7: Aggregator and stats

**Files:**
- Create: `pipeline/src/aggregate.ts`
- Test: `pipeline/test/aggregate.test.ts`

**Interfaces:**
- Produces: `aggregate(matches: Iterable<Match>, index: OrgIndex): { orgs: OrgSummary[]; stats: Stats }` with `OrgSummary = { ein: string; name: string; city: string; total: number; shareCount: number; matchCount: number; tiers: Record<1|2|3, number> }`, `Stats = { totalDollars: number; orgCount: number; byCounty: Record<string, number>; byNtee: Record<string, number> }`. Dollar totals exclude share-only records.

- [ ] **Steps: failing test with fixture matches (incl. one share-only record excluded from totals) → implement → PASS; commit**

### Task 8: Publish to Amplify Data

**Files:**
- Create: Gen 3 backend migrations defining tables `org`, `match`, `stat` (public schema, RLS read policies for anonymous read); `pipeline/src/publish.ts`
- Test: `pipeline/test/publish.test.ts` (against a mock client interface)

**Interfaces:**
- Produces: `publish(result: ReturnType<typeof aggregate>, client: DataClient): Promise<PublishReport>`; idempotent upsert keyed on `propertyId` / `ein`; `PublishReport = { orgsWritten: number; matchesWritten: number; skipped: number }`.

- [ ] **Steps: failing mock test (second publish of same data writes 0 new) → implement → PASS; run real publish of full pipeline locally; record row counts in `docs/proof/run-1.md`; commit**

### Task 9: Web UI

**Files:**
- Create: `app/` pages: search (home), `org/[ein]`, `stats`, `methodology`; shared `components/Banner.tsx` (the "not the state" text, every page)
- Test: `app/test/*.test.tsx` (component tests)

**Interfaces:**
- Consumes: Task 8 tables via the Gen 3 backend client (publishable key, RLS-guarded reads).

- [ ] **Step 1: Failing tests: search returns orgs by name fragment and exact EIN; empty state shows official-site link; org page renders rule sentence + official link per match; ≥ $100 default filter toggle; synthetic 500-match org paginates**
- [ ] **Step 2–4: FAIL → implement (server components; print stylesheet for the claim packet; checklist copy from spec) → PASS; deploy; commit**

### Task 10: Scheduled refresh (conditional)

**Files:**
- Create: `amplify/functions/refresh/` wrapping the pipeline module.

- [ ] **Step 1: Measure local full-run time and peak RSS; record in `docs/proof/run-1.md`**
- [ ] **Step 2: Only if it fits one function comfortably (time < 10 min, memory < limit with chunked streaming): wire weekly schedule, run once, keep CloudWatch screenshot in `docs/proof/`. Otherwise: document the local runbook + manual publish in README ("weekly refresh, currently operator-run") and say exactly that in the article**
- [ ] **Step 3: Commit**

### Task 11: Accuracy table and real-world packet

- [ ] **Step 1: Hand-check 20 random Tier-1/2 matches against `ucpi.sco.ca.gov` (with Nishchay); publish `docs/accuracy.md` (match, official record id, verdict)**
- [ ] **Step 2: Generate claim packets for 3 San Diego pantries; Nishchay personally does outreach (his words, his email). App contacts no one**
- [ ] **Step 3: Commit**

### Task 12: Submission assets (Jan 11–13)

- [ ] **Step 1: Article 500+ words (overview, aha, tip, lessons, running cost — exact truth from Task 10) on builder.aws.com; #social-good tag**
- [ ] **Step 2: Video < 3 min: problem → live demo on a real pantry → honest "no dollars recovered yet / X recovered" status; names the competition; #AWSAmplifyCompetition first in description; no third-party marks/music**
- [ ] **Step 3: Load check of the live site; freeze; Nishchay submits (his account)**

---

## Self-review notes
- Spec coverage: goals → Tasks 2–9; legal/anti-goals → Global Constraints + Banner (Task 9) + README (Task 1); verification → Tasks 6, 11; AWS story → Tasks 1, 10; outreach → Task 11; contest artifacts → Task 12. Legal finder-law verification is Task 1 Step 3's sibling: record in `docs/proof/legal-check.md` during Jan 4 setup (added here; owner Jet, reviewed by Nishchay).
- Types consistent across Tasks 2→8 (ScoRecord/EoOrg/Match/OrgSummary).
- Proportion: plan ≈ spec length; bodies omitted throughout.
