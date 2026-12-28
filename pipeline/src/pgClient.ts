/**
 * Publishes straight into the backend's Postgres tables.
 *
 * One publish is one transaction: rows that changed are upserted, rows the run no longer has are
 * deleted, and flush() commits. Readers see the previous snapshot until then, and a publish that
 * fails leaves it in place once the connection closes. Use one client per publish.
 *
 * A run that looks broken (no orgs, no matches, or too much of a table gone) is rolled back unless
 * mass deletion is allowed.
 */
import type { Stats } from "./aggregate";
import type { DataClient, MatchRow, OrgRow } from "./publish";

/** The part of pg.Client this needs. It must be one connection, not a pool. */
export type Queryable = {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
};

/** pg reads libpq's sslrootcert=system as a file name, so the URI is passed on as separate fields. */
export function connectionConfig(uri: string) {
  try {
    const url = new URL(uri);
    // "user:password@host" without a scheme parses too, with the password in the path.
    if (!/^postgres(ql)?:$/.test(url.protocol) || !url.hostname) throw new Error();
    return {
      host: url.hostname,
      port: Number(url.port || 5432),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
      ssl: url.searchParams.get("sslmode") !== "disable",
    };
  } catch {
    // Node's error carries the whole input, password included, so none of it is passed on.
    throw new Error("OTG_DB_URI is not a valid URL");
  }
}

/** A publish may not delete more than this share of a table's rows. */
const MAX_DELETED_SHARE = 0.3;

type Column = [name: string, type: "text" | "numeric" | "integer" | "smallint" | "boolean"];

type TableSpec<T> = {
  name: string;
  columns: Column[];
  key: string[];
  /** Column values in the order of `columns`. */
  values: (row: T) => unknown[];
};

const ORG: TableSpec<OrgRow> = {
  name: "public.org",
  key: ["ein"],
  columns: [
    ["ein", "text"],
    ["name", "text"],
    ["name_norm", "text"],
    ["city", "text"],
    ["total", "numeric"],
    ["share_count", "numeric"],
    ["match_count", "integer"],
    ["tier1_count", "integer"],
    ["tier2_count", "integer"],
    ["tier3_count", "integer"],
    ["holder_like", "boolean"],
  ],
  values: (r) => [
    r.ein, r.name, r.nameNorm, r.city, r.total, r.shareCount, r.matchCount,
    r.tiers[1], r.tiers[2], r.tiers[3], r.holderLike,
  ],
};

const MATCH: TableSpec<MatchRow> = {
  name: "public.match",
  key: ["property_id", "ein"],
  columns: [
    ["property_id", "text"],
    ["ein", "text"],
    ["tier", "smallint"],
    ["rule", "text"],
    ["owner_name", "text"],
    ["owner_address", "text"],
    ["city", "text"],
    ["zip5", "text"],
    ["amount", "numeric"],
    ["shares", "numeric"],
    ["property_type", "text"],
    ["holder_name", "text"],
  ],
  values: (r) => [
    r.propertyId, r.ein, r.tier, r.rule, r.ownerName, r.ownerAddress,
    r.city, r.zip5, r.amount, r.shares, r.propertyType, r.holderName,
  ],
};

/** One table's part of a publish. */
class Table<T> {
  /** Key to whole row, as the table held it when the publish began. */
  private saved?: Map<string, string>;
  private readonly sent = new Set<string>();

  constructor(
    private readonly db: Queryable,
    private readonly spec: TableSpec<T>,
  ) {}

  private key(values: unknown[]): string {
    return JSON.stringify(this.spec.key.map((name) => values[this.spec.columns.findIndex(([n]) => n === name)]));
  }

  private async load(): Promise<Map<string, string>> {
    if (this.saved) return this.saved;
    const names = this.spec.columns.map(([name]) => name).join(", ");
    const { rows } = await this.db.query(`select ${names} from ${this.spec.name}`);
    this.saved = new Map(
      rows.map((row) => {
        // numeric arrives as a string; compare it as the number that was published.
        const values = this.spec.columns.map(([name, type]) =>
          type === "numeric" && row[name] !== null ? Number(row[name]) : row[name],
        );
        return [this.key(values), JSON.stringify(values)];
      }),
    );
    return this.saved;
  }

  /** Runs a statement over `objects`, sent as one JSON parameter and read back as these columns. */
  private run(sql: (from: string) => string, columns: Column[], objects: object[]) {
    const from = `jsonb_to_recordset($1::jsonb) as r(${columns.map(([n, t]) => `${n} ${t}`).join(", ")})`;
    return this.db.query(sql(from), [JSON.stringify(objects)]);
  }

  async upsert(rows: T[]): Promise<{ written: number }> {
    const saved = await this.load();
    const changed: object[] = [];
    for (const row of rows) {
      const values = this.spec.values(row);
      const key = this.key(values);
      this.sent.add(key);
      if (saved.get(key) === JSON.stringify(values)) continue;
      changed.push(Object.fromEntries(this.spec.columns.map(([name], i) => [name, values[i]])));
    }
    if (changed.length > 0) {
      const { name, columns, key } = this.spec;
      const names = columns.map(([n]) => n).join(", ");
      const updates = columns.filter(([n]) => !key.includes(n)).map(([n]) => `${n} = excluded.${n}`);
      await this.run(
        (from) =>
          `insert into ${name} (${names}) select ${names} from ${from} ` +
          `on conflict (${key.join(", ")}) do update set ${updates.join(", ")}`,
        columns,
        changed,
      );
    }
    return { written: changed.length };
  }

  /** How many rows this publish sent, how many the table held, and which of those it did not send. */
  async tally(): Promise<{ sent: number; saved: number; stale: string[] }> {
    const saved = await this.load();
    return { sent: this.sent.size, saved: saved.size, stale: [...saved.keys()].filter((key) => !this.sent.has(key)) };
  }

  async delete(keys: string[]): Promise<void> {
    const stale = keys.map((key) => Object.fromEntries((JSON.parse(key) as string[]).map((value, i) => [this.spec.key[i], value])));
    if (stale.length === 0) return;
    const { name, columns, key } = this.spec;
    const list = key.join(", ");
    await this.run(
      (from) => `delete from ${name} where (${list}) in (select ${list} from ${from})`,
      columns.filter(([n]) => key.includes(n)),
      stale,
    );
  }
}

type Tally = { sent: number; saved: number; stale: string[] };

/** Why this publish should not go through, if it should not. */
function refusalReason(orgs: Tally, matches: Tally): string | undefined {
  if (orgs.sent === 0 || matches.sent === 0) {
    return `the run has ${orgs.sent} org rows and ${matches.sent} match rows`;
  }
  if ([orgs, matches].some((t) => t.stale.length > t.saved * MAX_DELETED_SHARE)) {
    return (
      `it would delete ${orgs.stale.length} of ${orgs.saved} org rows and ` +
      `${matches.stale.length} of ${matches.saved} match rows, more than ${MAX_DELETED_SHARE * 100}% of a table`
    );
  }
}

export class PgDataClient implements DataClient {
  private readonly orgs: Table<OrgRow>;
  private readonly matches: Table<MatchRow>;
  private begun?: Promise<unknown>;

  constructor(
    private readonly db: Queryable,
    private readonly options: { allowMassDeletion?: boolean } = {},
  ) {
    this.orgs = new Table(db, ORG);
    this.matches = new Table(db, MATCH);
  }

  private begin() {
    return (this.begun ??= this.db.query("begin"));
  }

  async upsertOrgs(rows: OrgRow[]) {
    await this.begin();
    return this.orgs.upsert(rows);
  }

  async upsertMatches(rows: MatchRow[]) {
    await this.begin();
    return this.matches.upsert(rows);
  }

  async writeStats(stats: Stats) {
    await this.begin();
    const row = {
      id: 1,
      total_dollars: stats.totalDollars,
      org_count: stats.orgCount,
      holder_like_count: stats.holderLikeCount,
      by_city: stats.byCity,
      by_ntee: stats.byNtee,
      dollars_by_tier: stats.dollarsByTier,
    };
    const names = Object.keys(row);
    const updates = names.filter((n) => n !== "id").map((n) => `${n} = excluded.${n}`);
    await this.db.query(
      `insert into public.stat (${names.join(", ")}) ` +
        `select ${names.join(", ")} from jsonb_populate_recordset(null::public.stat, $1::jsonb) ` +
        `on conflict (id) do update set ${updates.join(", ")}`,
      [JSON.stringify([row])],
    );
  }

  async flush() {
    await this.begin();
    const orgs = await this.orgs.tally();
    const matches = await this.matches.tally();
    const refusal = this.options.allowMassDeletion ? undefined : refusalReason(orgs, matches);
    if (refusal) {
      await this.db.query("rollback");
      throw new Error(`publish refused, nothing changed: ${refusal} (--allow-mass-deletion overrides)`);
    }
    // Matches first: they point at orgs.
    await this.matches.delete(matches.stale);
    await this.orgs.delete(orgs.stale);
    await this.db.query("commit");
  }
}
