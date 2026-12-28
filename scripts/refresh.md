# Weekly refresh runbook

The State Controller publishes new files weekly. Nothing refreshes the site on a schedule: someone runs these steps. Run them from the repository root, in one terminal, and stop if a step fails.

You need Node.js 24, `npm ci`, the AWS CLI signed in (`aws login`), and about 700 MB of free disk per week kept.

## 1. Download into a new folder

```bash
DIR=../data-raw/weekly/$(date +%F)
mkdir -p "$DIR/irs"

# State Controller zips (about 650 MB). Also writes $DIR/sco/manifest.json.
npx tsx -e "import { downloadScoZips } from './pipeline/src/fetch.ts'; downloadScoZips(process.argv[1]).then(console.log)" "$DIR/sco"

# IRS list of California exempt organizations (about 36 MB).
curl -fSL -o "$DIR/irs/eo_ca.csv" https://www.irs.gov/pub/irs-soi/eo_ca.csv
```

## 2. Check the files

```bash
node -e 'for (const f of JSON.parse(require("fs").readFileSync(0, "utf8")).files) console.log(f.sha256 + "  " + f.file)' < "$DIR/sco/manifest.json" | (cd "$DIR/sco" && shasum -a 256 -c -)
(cd "$DIR" && shasum -a 256 irs/eo_ca.csv | tee irs.sha256)
```

Both zips must say `OK`. The hashes are the ones recorded at download time (neither source publishes its own), so this shows the files have not changed since. The `lastModified` dates in `manifest.json` should be newer than last week's.

## 3. Run locally first

```bash
npx tsx pipeline/src/run.ts --sco-dir "$DIR/sco" --eo "$DIR/irs/eo_ca.csv" --out "$DIR/out" --no-tier3
```

This takes about a minute ([measured](../docs/proof/refresh-measurement.md)) and touches no database. It writes `orgs.json`, `matches.json` and `stats.json` to `$DIR/out`. Read the printed summary and compare `records`, `orgCount` and `totalDollars` with last week's. A rejected row or an empty file stops the run; do not work around it.

To look at the new data in a local copy of the site:

```bash
OTG_DATA_DIR="$DIR/out" npm run dev
```

## 4. Publish to the live preview database

```bash
export OTG_DB_URI="$(aws amplifygen3 db token --env preview --output text --query uri)"
npx tsx pipeline/src/run.ts --sco-dir "$DIR/sco" --eo "$DIR/irs/eo_ca.csv" --out "$DIR/out" --no-tier3 --db
unset OTG_DB_URI
```

`OTG_DB_URI` contains a short-lived password. Keep it in that environment variable only: never paste it into a file, a command line or a chat. If it has expired, run the `export` line again.

The publish is one transaction. Rows that changed are updated, rows that are gone from the new run are deleted, and visitors see the old data until it commits. The summary's `db` section shows how many rows were written.

### If it says `publish refused, nothing changed`

The database is untouched. The guard refuses a run with no org rows or no match rows, or one that would delete more than 30% of either table. That usually means a broken or partial download, or a changed file format.

Read the counts in the message, then check the files and `$DIR/out` (already written by this run). Only if you can explain the drop, run the publish again with `--allow-mass-deletion`. The flag turns off the whole guard, including the empty-run check.

## 5. Check the site

Open https://preview-e4e3--owed-to-good.amplify.app and `/stats`. Allow about 1 hour: the site caches what it reads, so pages can show old data, or disagree with each other, until then. The search list is also cached by browsers, which may show one old copy after the hour is up (for up to a day).

This runbook publishes to `preview` only.
