/**
 * Publishes an aggregate result through a DataClient.
 *
 * Upserts are keyed on ein (orgs) and propertyId + ein (matches), so publishing the same data again
 * writes nothing. publish() sends no deletes: what happens to a row that drops out of a later result
 * is up to the client. FileDataClient's files hold exactly the last run; a client that only upserts
 * keeps the old row.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { aggregate, OrgSummary, Stats } from "./aggregate";
import type { Match } from "./match";
import { normName } from "./normalize";
import type { ScoRecord } from "./types";

export type OrgRow = OrgSummary & { nameNorm: string };

/** A match with the official record behind it. */
export type MatchRow = ScoRecord & Pick<Match, "ein" | "tier" | "rule">;

export type DataClient = {
  /** Upserts by ein. `written` counts rows that were new or changed. */
  upsertOrgs(rows: OrgRow[]): Promise<{ written: number }>;
  /** Upserts by propertyId + ein, after the orgs they point at. */
  upsertMatches(rows: MatchRow[]): Promise<{ written: number }>;
  writeStats(stats: Stats): Promise<void>;
  /** Called once, after everything has been sent. */
  flush?(): Promise<void>;
};

export type PublishReport = { orgsWritten: number; matchesWritten: number; skipped: number };

/** aggregate() returns summaries only, so the matches they were built from come along. */
export type PublishInput = ReturnType<typeof aggregate> & { matches: Iterable<Match> };

/** Keeps one request under the Data API's 1 MiB limit for signed bodies. */
export const BATCH_SIZE = 500;

async function inBatches<T>(rows: T[], upsert: (batch: T[]) => Promise<{ written: number }>): Promise<number> {
  let written = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    written += (await upsert(rows.slice(i, i + BATCH_SIZE))).written;
  }
  return written;
}

const matchKey = (row: { propertyId: string; ein: string }) => JSON.stringify([row.propertyId, row.ein]);

export async function publish(result: PublishInput, client: DataClient): Promise<PublishReport> {
  const orgs = result.orgs.map((org) => ({ ...org, nameNorm: normName(org.name) }));

  // One row per key: co-owner lines repeat a propertyId, and the first one wins, as in aggregate().
  const matches = new Map<string, MatchRow>();
  for (const { ein, tier, rule, record } of result.matches) {
    const key = matchKey({ propertyId: record.propertyId, ein });
    if (!matches.has(key)) matches.set(key, { ...record, ein, tier, rule });
  }

  const orgsWritten = await inBatches(orgs, (batch) => client.upsertOrgs(batch));
  const matchesWritten = await inBatches([...matches.values()], (batch) => client.upsertMatches(batch));
  await client.writeStats(result.stats);
  await client.flush?.();

  return { orgsWritten, matchesWritten, skipped: orgs.length + matches.size - orgsWritten - matchesWritten };
}

/**
 * One JSON file holding an array of rows, one per line, sorted by key. The rows already in the file
 * only decide what counts as written: save() keeps just the rows upserted since the last save.
 */
class Table<T> {
  private saved?: Map<string, string>;
  private current = new Map<string, string>();

  constructor(
    private readonly path: string,
    private readonly key: (row: T) => string,
  ) {}

  private async load(): Promise<Map<string, string>> {
    if (this.saved) return this.saved;
    let text = "[]";
    try {
      text = await readFile(this.path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    this.saved = new Map((JSON.parse(text) as T[]).map((row) => [this.key(row), JSON.stringify(row)]));
    return this.saved;
  }

  async upsert(incoming: T[]): Promise<{ written: number }> {
    const saved = await this.load();
    let written = 0;
    for (const row of incoming) {
      const key = this.key(row);
      const json = JSON.stringify(row);
      if ((this.current.get(key) ?? saved.get(key)) !== json) written++;
      this.current.set(key, json);
    }
    return { written };
  }

  async save(): Promise<void> {
    const lines = [...this.current.keys()].sort().map((key) => this.current.get(key)!);
    await replaceFile(this.path, ["[\n", ...lines.map((line, i) => (i ? `,\n${line}` : line)), "\n]\n"]);
    this.saved = this.current;
    this.current = new Map();
  }
}

/** Writes beside the target and renames, so a failed run never leaves half a file. */
async function replaceFile(path: string, chunks: string[]): Promise<void> {
  await writeFile(`${path}.part`, chunks);
  await rename(`${path}.part`, path);
}

/** Writes orgs.json, matches.json and stats.json into `dir`. Files are only written by flush(). */
export class FileDataClient implements DataClient {
  private readonly orgs: Table<OrgRow>;
  private readonly matches: Table<MatchRow>;
  private stats?: Stats;

  constructor(private readonly dir: string) {
    this.orgs = new Table(join(dir, "orgs.json"), (row) => row.ein);
    this.matches = new Table(join(dir, "matches.json"), matchKey);
  }

  upsertOrgs(rows: OrgRow[]) {
    return this.orgs.upsert(rows);
  }

  upsertMatches(rows: MatchRow[]) {
    return this.matches.upsert(rows);
  }

  async writeStats(stats: Stats) {
    this.stats = stats;
  }

  async flush() {
    await mkdir(this.dir, { recursive: true });
    await this.orgs.save();
    await this.matches.save();
    if (this.stats) await replaceFile(join(this.dir, "stats.json"), [JSON.stringify(this.stats, null, 2) + "\n"]);
  }
}
