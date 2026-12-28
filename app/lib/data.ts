/**
 * The one data-access seam between the UI and wherever the published data lives.
 *
 * Server components depend on `DataSource` only. `FileSource` reads the pipeline's published JSON
 * snapshot (orgs.json, matches.json, stats.json) from the directory in OTG_DATA_DIR; `BackendSource`
 * reads the same data from the Amplify Gen 3 backend, with the publishable key each deployment injects.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import type { Stats } from "@/pipeline/src/aggregate";
import type { MatchRow, OrgRow } from "@/pipeline/src/publish";

export type { MatchRow, OrgRow, Stats };

export type DataSource = {
  getStats(): Promise<Stats>;
  /** Every published org, holder-like ones included. */
  listOrgs(): Promise<OrgRow[]>;
  getOrg(ein: string): Promise<OrgRow | null>;
  /** All matches for one org, in file order. */
  getMatches(ein: string): Promise<MatchRow[]>;
};

/** The lean per-org record the client-side search works over. */
export type OrgIndexEntry = {
  ein: string;
  name: string;
  city: string;
  total: number;
  matchCount: number;
  holderLike: boolean;
};

/**
 * How many orgs the strong + probable (Tier 1 + 2) dollars belong to: orgs with at least one
 * Tier 1 or Tier 2 match, holder-like ones excluded. Tier-3-only orgs are leads, not this count.
 */
export function strongOrgCount(orgs: OrgRow[]): number {
  return orgs.filter((o) => !o.holderLike && o.tiers[1] + o.tiers[2] > 0).length;
}

export function toOrgIndex(orgs: OrgRow[]): OrgIndexEntry[] {
  return orgs.map(({ ein, name, city, total, matchCount, holderLike }) => ({
    ein,
    name,
    city,
    total,
    matchCount,
    holderLike,
  }));
}

/**
 * Caches live for the process: a weekly data swap in OTG_DATA_DIR needs a redeploy/restart
 * to be picked up. A failed read is not cached — the next request retries.
 */
export class FileSource implements DataSource {
  private orgs?: Promise<Map<string, OrgRow>>;
  private matches?: Promise<Map<string, MatchRow[]>>;
  private stats?: Promise<Stats>;

  constructor(private readonly dir: string) {}

  private async read<T>(file: string): Promise<T> {
    return JSON.parse(await readFile(join(this.dir, file), "utf8")) as T;
  }

  private orgMap(): Promise<Map<string, OrgRow>> {
    this.orgs ??= this.read<OrgRow[]>("orgs.json")
      .then((rows) => new Map(rows.map((row) => [row.ein, row])))
      .catch((error) => {
        this.orgs = undefined;
        throw error;
      });
    return this.orgs;
  }

  private matchMap(): Promise<Map<string, MatchRow[]>> {
    this.matches ??= this.read<MatchRow[]>("matches.json")
      .then((rows) => {
        const byEin = new Map<string, MatchRow[]>();
        for (const row of rows) {
          const list = byEin.get(row.ein);
          if (list) list.push(row);
          else byEin.set(row.ein, [row]);
        }
        return byEin;
      })
      .catch((error) => {
        this.matches = undefined;
        throw error;
      });
    return this.matches;
  }

  getStats(): Promise<Stats> {
    this.stats ??= this.read<Stats>("stats.json").catch((error) => {
      this.stats = undefined;
      throw error;
    });
    return this.stats;
  }

  async listOrgs(): Promise<OrgRow[]> {
    return [...(await this.orgMap()).values()];
  }

  async getOrg(ein: string): Promise<OrgRow | null> {
    return (await this.orgMap()).get(ein) ?? null;
  }

  async getMatches(ein: string): Promise<MatchRow[]> {
    return (await this.matchMap()).get(ein) ?? [];
  }
}

export type BackendClient = Pick<ReturnType<typeof createClientFromEnv>, "from">;

/** The Data API returns at most this many rows for one read. */
const PAGE = 1000;
/** A publish changes the database without a redeploy, so cached reads expire. */
const TTL_MS = 60 * 60 * 1000;

type Result<T> = { data: T | null; error: { message: string } | null };

async function unwrap<T>(query: PromiseLike<Result<T>>): Promise<T | null> {
  const { data, error } = await query;
  if (error) throw new Error(`backend read failed: ${error.message}`);
  return data;
}

/** Reads every page of a query. The query must be ordered, so that pages do not overlap. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<Result<T[]>>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const batch = (await unwrap(page(rows.length, rows.length + PAGE - 1))) ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

/** Keeps one successful load for TTL_MS; a failed one is retried by the next call. */
function cached<T>(load: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | undefined;
  let expires = 0;
  return () => {
    if (!value || Date.now() >= expires) {
      expires = Date.now() + TTL_MS;
      value = load().catch((error) => {
        value = undefined;
        throw error;
      });
    }
    return value;
  };
}

type OrgRecord = {
  ein: string;
  name: string;
  name_norm: string;
  city: string;
  total: number;
  share_count: number;
  match_count: number;
  tier1_count: number;
  tier2_count: number;
  tier3_count: number;
  holder_like: boolean;
};

type MatchRecord = {
  property_id: string;
  ein: string;
  tier: MatchRow["tier"];
  rule: string;
  owner_name: string;
  owner_address: string | null;
  city: string | null;
  zip5: string | null;
  amount: number | null;
  shares: number | null;
  property_type: string;
  holder_name: string;
};

type StatRecord = {
  total_dollars: number;
  org_count: number;
  holder_like_count: number;
  by_city: Stats["byCity"];
  by_ntee: Stats["byNtee"];
  dollars_by_tier: Stats["dollarsByTier"];
};

/** Postgres numeric columns can arrive as strings. */
const numberOrNull = (value: number | null) => (value === null ? null : Number(value));

const toOrgRow = (r: OrgRecord): OrgRow => ({
  ein: r.ein,
  name: r.name,
  nameNorm: r.name_norm,
  city: r.city,
  total: Number(r.total),
  shareCount: Number(r.share_count),
  matchCount: r.match_count,
  tiers: { 1: r.tier1_count, 2: r.tier2_count, 3: r.tier3_count },
  holderLike: r.holder_like,
});

const toMatchRow = (r: MatchRecord): MatchRow => ({
  propertyId: r.property_id,
  ein: r.ein,
  tier: r.tier,
  rule: r.rule,
  ownerName: r.owner_name,
  ownerAddress: r.owner_address,
  city: r.city,
  zip5: r.zip5,
  amount: numberOrNull(r.amount),
  shares: numberOrNull(r.shares),
  propertyType: r.property_type,
  holderName: r.holder_name,
});

export class BackendSource implements DataSource {
  private client?: BackendClient;

  /** The default client reads AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY. Server only. */
  constructor(private readonly connect: () => BackendClient = createClientFromEnv) {}

  private from(table: string) {
    this.client ??= this.connect();
    return this.client.from(table);
  }

  readonly getStats = cached(async (): Promise<Stats> => {
    const row = (await unwrap(this.from("stat").select("*").maybeSingle())) as StatRecord | null;
    if (!row) throw new Error("backend has no published data");
    return {
      totalDollars: Number(row.total_dollars),
      orgCount: row.org_count,
      holderLikeCount: row.holder_like_count,
      byCity: row.by_city,
      byNtee: row.by_ntee,
      dollarsByTier: row.dollars_by_tier,
    };
  });

  readonly listOrgs = cached(async (): Promise<OrgRow[]> => {
    const rows = await allRows<OrgRecord>((from, to) => this.from("org").select("*").order("ein").range(from, to));
    return rows.map(toOrgRow);
  });

  async getOrg(ein: string): Promise<OrgRow | null> {
    const row = (await unwrap(this.from("org").select("*").eq("ein", ein).maybeSingle())) as OrgRecord | null;
    return row && toOrgRow(row);
  }

  async getMatches(ein: string): Promise<MatchRow[]> {
    const rows = await allRows<MatchRecord>((from, to) =>
      this.from("match").select("*").eq("ein", ein).order("property_id").range(from, to),
    );
    return rows.map(toMatchRow);
  }
}

/** Files when OTG_DATA_DIR is set, otherwise the backend of the deployment this runs in. */
export function createDataSource(env: Record<string, string | undefined>): DataSource {
  if (env.OTG_DATA_DIR) return new FileSource(env.OTG_DATA_DIR);
  if (env.AMPLIFY_BACKEND_URL) return new BackendSource();
  throw new Error("no data source: set OTG_DATA_DIR to a published snapshot, or AMPLIFY_BACKEND_URL to a backend");
}

let shared: DataSource | undefined;

/** The process-wide source. */
export function getDataSource(): DataSource {
  shared ??= createDataSource(process.env);
  return shared;
}
