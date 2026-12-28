import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { aggregate } from "../src/aggregate";
import { buildOrgIndex } from "../src/eobmf";
import type { Match } from "../src/match";
import { FileDataClient, publish, type DataClient, type MatchRow, type OrgRow } from "../src/publish";
import type { EoOrg } from "../src/types";

async function* stream(orgs: EoOrg[]): AsyncIterable<EoOrg> {
  yield* orgs;
}

function match(propertyId: string, ein: string, ownerName = `OWNER ${ein}`, amount = 100): Match {
  return {
    propertyId,
    ein,
    tier: 1,
    rule: "test",
    record: {
      propertyId,
      ownerName,
      ownerAddress: null,
      city: "Oakland",
      zip5: "94601",
      amount,
      shares: null,
      propertyType: "",
      holderName: "SOME BANK",
    },
  };
}

async function result(matches: Match[]) {
  const index = await buildOrgIndex(
    stream(["1", "2"].map((ein) => ({ ein, name: `The Org ${ein} Inc`, city: "OAKLAND", zip5: "94601", ntee: "B20", subsection: "03" }))),
  );
  return { ...aggregate(matches, index), matches };
}

/** An in-memory DataClient that records the size of every batch it is sent. */
function mockClient() {
  const orgs = new Map<string, string>();
  const matches = new Map<string, string>();
  const batches: number[] = [];
  const upsert = <T>(table: Map<string, string>, rows: T[], key: (row: T) => string) => {
    batches.push(rows.length);
    let written = 0;
    for (const row of rows) {
      if (table.get(key(row)) === JSON.stringify(row)) continue;
      table.set(key(row), JSON.stringify(row));
      written++;
    }
    return Promise.resolve({ written });
  };
  const client: DataClient = {
    upsertOrgs: (rows: OrgRow[]) => upsert(orgs, rows, (r) => r.ein),
    upsertMatches: (rows: MatchRow[]) => upsert(matches, rows, (r) => `${r.propertyId} ${r.ein}`),
    writeStats: () => Promise.resolve(),
  };
  return { client, orgs, matches, batches };
}

const sample = [match("P1", "1"), match("P2", "1"), match("P1", "2")];

describe("publish", () => {
  it("writes 0 new rows when the same data is published again", async () => {
    const { client } = mockClient();
    const data = await result(sample);
    expect(await publish(data, client)).toEqual({ orgsWritten: 2, matchesWritten: 3, skipped: 0 });
    expect(await publish(data, client)).toEqual({ orgsWritten: 0, matchesWritten: 0, skipped: 5 });
  });

  it("rewrites only the rows that changed", async () => {
    const { client } = mockClient();
    await publish(await result(sample), client);
    const changed = await result([match("P1", "1", "OWNER 1", 250), ...sample.slice(1)]);
    expect(await publish(changed, client)).toEqual({ orgsWritten: 1, matchesWritten: 1, skipped: 3 });
  });

  it("keeps one row per propertyId and ein, the first co-owner line", async () => {
    const { client, matches } = mockClient();
    const report = await publish(await result([match("P1", "1", "FIRST"), match("P1", "1", "SECOND")]), client);
    expect(report.matchesWritten).toBe(1);
    expect([...matches.values()].map((row) => JSON.parse(row).ownerName)).toEqual(["FIRST"]);
  });

  it("adds the normalized name to each org row", async () => {
    const { client, orgs } = mockClient();
    await publish(await result([match("P1", "1")]), client);
    expect(JSON.parse(orgs.get("1")!)).toMatchObject({ name: "The Org 1 Inc", nameNorm: "ORG 1", total: 100 });
  });

  it("sends rows in batches of at most 500", async () => {
    const { client, batches } = mockClient();
    await publish(await result(Array.from({ length: 1201 }, (_, i) => match(`P${i}`, "1"))), client);
    expect(batches).toEqual([1, 500, 500, 201]);
  });
});

describe("FileDataClient", () => {
  let dir: string | undefined;
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("writes the three artifacts and skips everything on a second run", async () => {
    dir = await mkdtemp(join(tmpdir(), "otg-publish-"));
    const data = await result(sample);
    await publish(data, new FileDataClient(dir));
    const read = (file: string) => readFile(join(dir!, file), "utf8");
    const first = await Promise.all(["orgs.json", "matches.json", "stats.json"].map(read));

    expect(await publish(data, new FileDataClient(dir))).toEqual({ orgsWritten: 0, matchesWritten: 0, skipped: 5 });
    expect(await Promise.all(["orgs.json", "matches.json", "stats.json"].map(read))).toEqual(first);
    expect(JSON.parse(first[0])).toHaveLength(2);
    expect(JSON.parse(first[1])).toHaveLength(3);
    expect(JSON.parse(first[2])).toEqual(data.stats);
  });

  const rows = async <T>(file: string): Promise<T[]> => JSON.parse(await readFile(join(dir!, file), "utf8"));

  it("drops rows that are absent from a later run", async () => {
    dir = await mkdtemp(join(tmpdir(), "otg-publish-"));
    await publish(await result(sample), new FileDataClient(dir));
    // Org 2 and both of its rows, and P2 of org 1, are withdrawn.
    const report = await publish(await result([match("P1", "1")]), new FileDataClient(dir));

    expect(report).toEqual({ orgsWritten: 1, matchesWritten: 0, skipped: 1 });
    expect((await rows<OrgRow>("orgs.json")).map((r) => r.ein)).toEqual(["1"]);
    expect((await rows<MatchRow>("matches.json")).map((r) => [r.propertyId, r.ein])).toEqual([["P1", "1"]]);
  });

  it("updates a changed row under an existing key and counts it as written", async () => {
    dir = await mkdtemp(join(tmpdir(), "otg-publish-"));
    await publish(await result(sample), new FileDataClient(dir));
    const changed = await result([match("P1", "1", "OWNER 1", 250), ...sample.slice(1)]);

    expect(await publish(changed, new FileDataClient(dir))).toEqual({ orgsWritten: 1, matchesWritten: 1, skipped: 3 });
    const saved = await rows<MatchRow>("matches.json");
    expect(saved).toHaveLength(3);
    expect(saved.find((r) => r.propertyId === "P1" && r.ein === "1")!.amount).toBe(250);
  });
});
