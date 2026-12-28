import { describe, expect, it } from "vitest";
import type { Stats } from "../src/aggregate";
import { connectionConfig, PgDataClient, type Queryable } from "../src/pgClient";
import { publish, type PublishInput } from "../src/publish";

type Row = Record<string, unknown>;

/** A stand-in for pg.Client holding the three tables. Like pg, it returns numeric columns as strings. */
function fakeDb() {
  const tables = { org: new Map<string, Row>(), match: new Map<string, Row>(), stat: new Map<string, Row>() };
  const statements: string[] = [];
  const keys = { org: (r: Row) => String(r.ein), match: (r: Row) => `${r.property_id} ${r.ein}`, stat: () => "1" };
  const numeric = ["total", "share_count", "amount", "shares"];
  const db: Queryable = {
    async query(text, values) {
      const sql = text.trim().toLowerCase();
      const verb = sql.split(/\s+/)[0];
      statements.push(verb);
      if (verb === "begin" || verb === "commit") return { rows: [] };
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
    await publish(sample, new PgDataClient(db));
    await publish(input([["P1", "1"]]), new PgDataClient(db));
    expect([...tables.org.keys()]).toEqual(["1"]);
    expect([...tables.match.keys()]).toEqual(["P1 1"]);
  });

  it("does the whole publish in one transaction", async () => {
    const { db, statements } = fakeDb();
    await publish(sample, new PgDataClient(db));
    expect(statements[0]).toBe("begin");
    expect(statements.at(-1)).toBe("commit");
    expect(statements.filter((s) => s === "begin" || s === "commit")).toHaveLength(2);
  });
});

describe("connectionConfig", () => {
  it("splits the URI into fields and verifies TLS, ignoring libpq's sslrootcert", () => {
    expect(
      connectionConfig("postgresql://someone:p%40ss@db.example.com:6543/app?sslmode=verify-full&sslrootcert=system"),
    ).toEqual({ host: "db.example.com", port: 6543, user: "someone", password: "p@ss", database: "app", ssl: true });
  });

  it("allows a plain connection only when sslmode=disable", () => {
    expect(connectionConfig("postgresql://u:p@localhost/app?sslmode=disable").ssl).toBe(false);
  });
});
