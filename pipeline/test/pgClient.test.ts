import { inspect } from "node:util";
import { describe, expect, it } from "vitest";
import type { Stats } from "../src/aggregate";
import { connectionConfig, PgDataClient, type Queryable } from "../src/pgClient";
import { publish, type PublishInput } from "../src/publish";

type Row = Record<string, unknown>;

/** A stand-in for pg.Client holding the three tables. Like pg, it returns numeric columns as strings. */
function fakeDb(options: { failOn?: string } = {}) {
  const tables = { org: new Map<string, Row>(), match: new Map<string, Row>(), stat: new Map<string, Row>() };
  const statements: string[] = [];
  const keys = { org: (r: Row) => String(r.ein), match: (r: Row) => `${r.property_id} ${r.ein}`, stat: () => "1" };
  const numeric = ["total", "share_count", "amount", "shares"];
  const db: Queryable = {
    async query(text, values) {
      const sql = text.trim().toLowerCase();
      const verb = sql.split(/\s+/)[0];
      statements.push(verb);
      if (verb === options.failOn) throw new Error(`${verb} failed`);
      if (verb === "begin" || verb === "commit" || verb === "rollback") return { rows: [] };
      if (verb !== "select") {
        // Data travels only as the one parameter: no literals in the statement text.
        expect(sql).toContain("$1");
        expect(sql).not.toContain("'");
        expect(values).toHaveLength(1);
      }
      const table = /(?:from|into) public\.(org|match|stat)/.exec(sql)![1] as keyof typeof tables;
      if (verb === "select") {
        return {
          rows: [...tables[table].values()].map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([k, v]) => [k, numeric.includes(k) && v !== null ? String(v) : v]),
            ),
          ),
        };
      }
      const rows = JSON.parse(values![0] as string) as Row[];
      for (const row of rows) {
        if (verb === "delete") tables[table].delete(keys[table](row));
        else tables[table].set(keys[table](row), row);
      }
      return { rows: [] };
    },
  };
  return { db, tables, statements };
}

const stats: Stats = {
  totalDollars: 100,
  orgCount: 1,
  holderLikeCount: 0,
  byCity: { OAKLAND: 100 },
  byNtee: { B: 100 },
  dollarsByTier: { 1: 100, 2: 0, 3: 0 },
};

function input(specs: [propertyId: string, ein: string, amount?: number][]): PublishInput {
  const eins = [...new Set(specs.map(([, ein]) => ein))];
  return {
    stats,
    orgs: eins.map((ein) => ({
      ein,
      name: `Org ${ein}`,
      city: "OAKLAND",
      total: 100,
      shareCount: 0,
      matchCount: 1,
      tiers: { 1: 1, 2: 0, 3: 0 },
      holderLike: false,
    })),
    matches: specs.map(([propertyId, ein, amount = 100]) => ({
      propertyId,
      ein,
      tier: 1,
      rule: "test",
      record: {
        propertyId,
        ownerName: `OWNER ${ein}`,
        ownerAddress: null,
        city: "Oakland",
        zip5: "94601",
        amount,
        shares: null,
        propertyType: "",
        holderName: "SOME BANK",
      },
    })),
  };
}

const sample = input([["P1", "1"], ["P2", "1"], ["P1", "2"]]);

/** `count` orgs with one match each. */
const many = (count: number) =>
  input(Array.from({ length: count }, (_, i): [string, string] => [`P${i}`, String(100 + i)]));

describe("PgDataClient", () => {
  it("writes everything once, then skips identical rows", async () => {
    const { db, tables } = fakeDb();
    expect(await publish(sample, new PgDataClient(db))).toEqual({ orgsWritten: 2, matchesWritten: 3, skipped: 0 });
    expect(await publish(sample, new PgDataClient(db))).toEqual({ orgsWritten: 0, matchesWritten: 0, skipped: 5 });
    expect(tables.org.get("1")).toMatchObject({ name_norm: "ORG 1", share_count: 0, tier1_count: 1, holder_like: false });
    expect(tables.match.get("P1 1")).toMatchObject({ owner_name: "OWNER 1", zip5: "94601", property_type: "" });
    expect(tables.stat.get("1")).toMatchObject({ total_dollars: 100, dollars_by_tier: stats.dollarsByTier });
  });

  it("updates a changed row and counts it as written", async () => {
    const { db, tables } = fakeDb();
    await publish(sample, new PgDataClient(db));
    const report = await publish(input([["P1", "1", 250], ["P2", "1"], ["P1", "2"]]), new PgDataClient(db));
    expect(report).toEqual({ orgsWritten: 0, matchesWritten: 1, skipped: 4 });
    expect(tables.match.get("P1 1")!.amount).toBe(250);
  });

  it("removes rows that are absent from a later run", async () => {
    const { db, tables } = fakeDb();
    await publish(many(10), new PgDataClient(db));
    await publish(many(8), new PgDataClient(db));
    expect([...tables.org.keys()]).toEqual(many(8).orgs.map((o) => o.ein));
    expect(tables.match.size).toBe(8);
  });

  it("does the whole publish in one transaction", async () => {
    const { db, statements } = fakeDb();
    await publish(sample, new PgDataClient(db));
    expect(statements[0]).toBe("begin");
    expect(statements.at(-1)).toBe("commit");
    expect(statements.filter((s) => s === "begin" || s === "commit")).toHaveLength(2);
  });
});

describe("PgDataClient refuses a degenerate run", () => {
  /** Publishes `first`, then `second`, and returns the second publish with the state around it. */
  async function republish(first: PublishInput, second: PublishInput, options?: { allowMassDeletion: boolean }) {
    const fake = fakeDb();
    await publish(first, new PgDataClient(fake.db));
    fake.statements.length = 0;
    return { ...fake, report: publish(second, new PgDataClient(fake.db, options)) };
  }

  it("refuses a run with no rows, deleting and committing nothing", async () => {
    const { report, statements, tables } = await republish(many(10), input([]));
    await expect(report).rejects.toThrow(/0 org rows and 0 match rows/);
    expect(statements).not.toContain("delete");
    expect(statements).not.toContain("commit");
    expect(statements.at(-1)).toBe("rollback");
    expect(tables.match.size).toBe(10);
  });

  it("refuses a run with orgs but no matches, even into an empty database", async () => {
    const fake = fakeDb();
    const noMatches = { ...many(3), matches: [] };
    await expect(publish(noMatches, new PgDataClient(fake.db))).rejects.toThrow(/3 org rows and 0 match rows/);
    expect(fake.statements).not.toContain("commit");
  });

  it("refuses to delete more than 30% of either table, stating the counts", async () => {
    const { report, statements } = await republish(many(10), many(6));
    await expect(report).rejects.toThrow(/delete 4 of 10 org rows and 4 of 10 match rows/);
    expect(statements).not.toContain("delete");
    expect(statements).not.toContain("commit");
  });

  it("checks each table on its own", async () => {
    // Every org stays, but 4 of the 10 matches are gone.
    const specs = Array.from({ length: 10 }, (_, i): [string, string] => [`P${i}`, String(i % 5)]);
    const { report } = await republish(input(specs), input(specs.slice(0, 6)));
    await expect(report).rejects.toThrow(/delete 0 of 5 org rows and 4 of 10 match rows/);
  });

  it("lets a sweep of 30% through", async () => {
    const { report, tables } = await republish(many(10), many(7));
    await expect(report).resolves.toMatchObject({ skipped: 14 });
    expect(tables.match.size).toBe(7);
  });

  it("deletes anything when mass deletion is allowed", async () => {
    const { report, tables } = await republish(many(10), input([]), { allowMassDeletion: true });
    await report;
    expect(tables.org.size).toBe(0);
    expect(tables.match.size).toBe(0);
  });
});

describe("PgDataClient after a failed statement", () => {
  it.each(["select", "insert", "delete"])("never commits when a %s fails", async (failOn) => {
    const fake = fakeDb();
    await publish(many(10), new PgDataClient(fake.db));
    const broken = fakeDb({ failOn });
    for (const table of ["org", "match"] as const) {
      for (const [key, row] of fake.tables[table]) broken.tables[table].set(key, row);
    }
    // One new row to insert and one old row to delete.
    const next = many(11);
    next.orgs.shift();
    next.matches = [...next.matches].slice(1);
    await expect(publish(next, new PgDataClient(broken.db))).rejects.toThrow(`${failOn} failed`);
    expect(broken.statements).toContain(failOn);
    expect(broken.statements).not.toContain("commit");
  });
});

describe("connectionConfig", () => {
  it.each([
    "postgresql://someone:s3cretpass@bad host:6543/app",
    "someone:s3cretpass@db.example.com/app is not a URL",
    "postgresql://someone:s3cret%E0%A4%A@db.example.com/app",
  ])("reports a malformed URI without repeating any of it", (uri) => {
    let thrown: unknown;
    try {
      connectionConfig(uri);
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error).message).toBe("OTG_DB_URI is not a valid URL");
    // What console.error would print, including any attached properties and cause.
    for (const part of ["s3cret", "someone", "example.com", "bad host"]) expect(inspect(thrown)).not.toContain(part);
  });

  it("splits the URI into fields and verifies TLS, ignoring libpq's sslrootcert", () => {
    expect(
      connectionConfig("postgresql://someone:p%40ss@db.example.com:6543/app?sslmode=verify-full&sslrootcert=system"),
    ).toEqual({ host: "db.example.com", port: 6543, user: "someone", password: "p@ss", database: "app", ssl: true });
  });

  it("allows a plain connection only when sslmode=disable", () => {
    expect(connectionConfig("postgresql://u:p@localhost/app?sslmode=disable").ssl).toBe(false);
  });
});
