# Weekly refresh runbook

The State Controller publishes new files weekly. Nothing refreshes the site on a schedule: someone runs these steps. Run them from the repository root, in one terminal, and stop if a step fails. The later steps use `$DIR` from step 1: if you reopen the shell, set it again to the same folder (for example `DIR=../data-raw/weekly/2026-12-28`).

You need Node.js 24, `npm ci`, the AWS CLI signed in (`aws login`), and roughly 700 MB (estimate) of free disk for each week you keep.

## 1. Download into a new folder

```bash
DIR=../data-raw/weekly/$(date +%F)
mkdir -p "$DIR/irs"

# State Controller zips (estimated 650 MB). Also writes $DIR/sco/manifest.json.
npx tsx -e "import { downloadScoZips } from './pipeline/src/fetch.ts'; downloadScoZips(process.argv[1]).then(console.log)" "$DIR/sco"

# IRS list of California exempt organizations (estimated 36 MB).
curl -fSL -o "$DIR/irs/eo_ca.csv" https://www.irs.gov/pub/irs-soi/eo_ca.csv
```

## 2. Compare with the last accepted files

`../data-raw/manifest.sha256` holds the hashes of the files last published.

```bash
(cd "$DIR" && shasum -a 256 -c ../../manifest.sha256)
```

- `OK` means the file is the same as last time. If all three say `OK`, there is no new data: stop here.
- `FAILED` means the file differs, which is expected when a new one has been published: carry on. The State Controller zips change weekly; the IRS file changes less often, so `OK` for it alone is normal.
- `FAILED open or read` means a file is missing: repeat step 1.

This only tells new files from old ones. It cannot show that a new file is correct (neither source publishes hashes). The download fails on a short zip, the run stops on rejected rows, and the publish guard in step 4 is the final safety net.

## 3. Run locally first

```bash
npx tsx pipeline/src/run.ts --sco-dir "$DIR/sco" --eo "$DIR/irs/eo_ca.csv" --out "$DIR/out" --no-tier3
```

This takes about a minute ([measured](../docs/proof/refresh-measurement.md)) and touches no database. It writes `orgs.json`, `matches.json` and `stats.json` to `$DIR/out`. Compare `orgCount` and `totalDollars` in `$DIR/out/stats.json`, and `records` in the printed summary, with last week's. A rejected row or an empty file stops the run; do not work around it.

To look at the new data in a local copy of the site:

```bash
OTG_DATA_DIR="$DIR/out" npm run dev
```

The local site reads these files once and keeps them while it runs. If you run step 3 again into the same folder, restart the dev server.

## 4. Publish to the live preview database

```bash
export OTG_DB_URI="$(aws amplifygen3 db token --env preview --output text --query uri)"
npx tsx pipeline/src/run.ts --sco-dir "$DIR/sco" --eo "$DIR/irs/eo_ca.csv" --out "$DIR/out" --no-tier3 --db
unset OTG_DB_URI
```

The comment at the top of the applied migration (`migrations/20261228000000_create_org_match_stat.sql`) says the pipeline writes as `service_role`. That is wrong: it writes as `amplify_admin` over a direct Postgres connection. An applied migration file is immutable, so the correction is recorded here.

`OTG_DB_URI` contains a short-lived password. Keep it in that environment variable only: never paste it into a file, a command line or a chat. If it has expired, run the `export` line again.

The publish is one transaction. Rows that changed are updated, rows that are gone from the new run are deleted, and visitors see the old data until it commits. The summary's `db` section shows how many rows were written.

### If it says `publish refused, nothing changed`

The database is untouched. The guard refuses a run with no org rows or no match rows, or one that would delete more than 30% of either table. That usually means a broken or partial download, or a changed file format.

Read the counts in the message, then check the files and `$DIR/out` (already written by this run). Only if you can explain the drop, run the publish again with `--allow-mass-deletion`. The flag turns off the whole guard, including the empty-run check.

## 5. Check the site

Open https://preview-e4e3--owed-to-good.amplify.app and `/stats`. Allow about 1 hour: the site caches what it reads, so pages can show old data, or disagree with each other, until then. The search list is also cached by browsers, which may show one old copy after the hour is up (for up to a day).

Once the site looks right, record these files as the last accepted ones:

```bash
(cd "$DIR" && shasum -a 256 sco/*.zip irs/eo_ca.csv) > ../data-raw/manifest.sha256
```

This runbook publishes to `preview` only.
