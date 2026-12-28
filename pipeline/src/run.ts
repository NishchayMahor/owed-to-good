/**
 * Runs the whole pipeline on local files and publishes to JSON artifacts, and with --db also to the
 * database at OTG_DB_URI (an environment variable, since the URI carries the password).
 *
 *   npx tsx pipeline/src/run.ts --sco-dir <dir> --eo <eo_ca.csv> --out <dir> [--no-tier3] [--db] [--allow-mass-deletion]
 *
 * --allow-mass-deletion lets --db empty a table or delete more than 30% of it, which it otherwise
 * refuses. --no-tier3 skips matching similar names, which scans the whole index for each unmatched record.
 * Prints one summary when it finishes.
 */
import { createReadStream } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import pg from "pg";
import { aggregate } from "./aggregate";
import { buildOrgIndex } from "./eobmf";
import { streamScoRecords } from "./fetch";
import { matchRecord, type Match } from "./match";
import { normName } from "./normalize";
import { parseEoBmfCsv } from "./parse";
import { connectionConfig, PgDataClient } from "./pgClient";
import { FileDataClient, publish, type PublishInput } from "./publish";

const ZIPS = ["04_From_500_To_Beyond.zip", "03_From_100_To_Below_500.zip"];

async function main() {
  const { values } = parseArgs({
    options: {
      "sco-dir": { type: "string" },
      eo: { type: "string" },
      out: { type: "string" },
      "no-tier3": { type: "boolean", default: false },
      db: { type: "boolean", default: false },
      "allow-mass-deletion": { type: "boolean", default: false },
    },
  });
  const { "sco-dir": scoDir, eo, out, "no-tier3": noTier3, db } = values;
  const allowMassDeletion = values["allow-mass-deletion"];
  if (!scoDir || !eo || !out) throw new Error("usage: run.ts --sco-dir <dir> --eo <file> --out <dir> [--no-tier3] [--db] [--allow-mass-deletion]");
  const dbUri = process.env.OTG_DB_URI;
  if (db && !dbUri) throw new Error("--db needs OTG_DB_URI");

  const started = Date.now();
  let eoRejects = 0;
  const index = await buildOrgIndex(parseEoBmfCsv(createReadStream(eo), { onReject: () => eoRejects++ }));

  let records = 0;
  const matches: Match[] = [];
  for await (const record of streamScoRecords(ZIPS.map((zip) => join(scoDir, zip)))) {
    records++;
    // Without an exact name in the index, a match could only come from the similar-name scan.
    if (noTier3 && !index.byName.has(normName(record.ownerName))) continue;
    const match = matchRecord(record, index);
    // Copied, because the parsed strings are slices that would keep their whole source chunk alive.
    if (match) matches.push(JSON.parse(JSON.stringify(match)));
  }

  const result = aggregate(matches, index);
  const report = await publish({ ...result, matches }, new FileDataClient(out));
  const dbReport = db ? await publishToDb({ ...result, matches }, dbUri!, allowMassDeletion) : undefined;

  console.log(
    JSON.stringify(
      {
        records,
        eoRejects,
        tier3Similar: !noTier3,
        matchedOwnerLines: matches.length,
        ...report,
        db: dbReport,
        totalDollars: result.stats.totalDollars,
        orgCount: result.stats.orgCount,
        holderLikeCount: result.stats.holderLikeCount,
        seconds: Math.round((Date.now() - started) / 1000),
      },
      null,
      2,
    ),
  );
}

/** Connects only now: matching takes minutes, and an idle connection could be dropped meanwhile. */
async function publishToDb(input: PublishInput, uri: string, allowMassDeletion: boolean) {
  const client = new pg.Client(connectionConfig(uri));
  await client.connect();
  try {
    return await publish(input, new PgDataClient(client, { allowMassDeletion }));
  } finally {
    // Closing without a commit rolls the transaction back.
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
