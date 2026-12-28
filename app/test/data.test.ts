import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  BackendSource,
  createDataSource,
  FileSource,
  strongOrgCount,
  type BackendClient,
} from "@/app/lib/data";
import { einDigits } from "@/app/lib/format";

const fixtures = join(__dirname, "fixtures");

describe("FileSource", () => {
  const source = new FileSource(fixtures);

  test("getStats returns the published stats with tier split", async () => {
    const stats = await source.getStats();
    expect(stats.totalDollars).toBe(24544050.65);
    expect(stats.dollarsByTier[1]).toBe(11310021.16);
    expect(stats.dollarsByTier[2]).toBe(7085941.98);
    expect(stats.dollarsByTier[3]).toBe(6148087.51);
    expect(stats.orgCount).toBe(9703);
    expect(stats.holderLikeCount).toBe(112);
  });

  test("getOrg finds an org by EIN", async () => {
    const org = await source.getOrg("200103575");
    expect(org?.name).toBe("OPERATION GRATITUDE INC");
    expect(org?.tiers).toEqual({ "1": 1, "2": 2, "3": 2 });
  });

  test("getOrg returns null for an unknown EIN", async () => {
    expect(await source.getOrg("000000000")).toBeNull();
  });

  test("getMatches returns every match for the org, each with its rule and official record fields", async () => {
    const matches = await source.getMatches("200103575");
    expect(matches).toHaveLength(5);
    for (const m of matches) {
      expect(m.rule.length).toBeGreaterThan(0);
      expect(m.propertyId.length).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(m.tier);
    }
  });

  test("strongOrgCount counts only non-holder-like orgs with a Tier 1 or 2 match", async () => {
    const orgs = await source.listOrgs();
    // Fixtures: 7 orgs; PILGRIM BAPTIST CHURCH and GOOD SHEPHERD CHURCH are Tier-3-only,
    // TRUST FOR PUBLIC LAND is holder-like (despite 8 Tier 1/2 matches) — 4 remain.
    expect(strongOrgCount(orgs)).toBe(4);
  });

  test("listOrgs returns the whole org list", async () => {
    const orgs = await source.listOrgs();
    expect(orgs).toHaveLength(7);
    expect(orgs.some((o) => o.holderLike)).toBe(true);
  });
});

describe("einDigits", () => {
  test("accepts an EIN with or without punctuation, rejects non-EINs", () => {
    expect(einDigits("20-0103575")).toBe("200103575");
    expect(einDigits("200103575")).toBe("200103575");
    expect(einDigits("20 0103575")).toBe("200103575");
    expect(einDigits("2001035")).toBeNull();
    expect(einDigits("food pantry")).toBeNull();
  });
});

describe("createDataSource", () => {
  const url = "https://backend.example.com";

  test("reads files when OTG_DATA_DIR is set, even with a backend present", () => {
    expect(createDataSource({ OTG_DATA_DIR: fixtures })).toBeInstanceOf(FileSource);
    expect(createDataSource({ OTG_DATA_DIR: fixtures, AMPLIFY_BACKEND_URL: url })).toBeInstanceOf(FileSource);
  });

  test("reads the backend when AMPLIFY_BACKEND_URL is set and OTG_DATA_DIR is not", () => {
    expect(createDataSource({ AMPLIFY_BACKEND_URL: url })).toBeInstanceOf(BackendSource);
  });

  test("says what is missing when neither is set", () => {
    expect(() => createDataSource({})).toThrow(/OTG_DATA_DIR.*AMPLIFY_BACKEND_URL/);
  });
});

type Row = Record<string, unknown>;

/** A stand-in for the SDK client: eq, order and range over in-memory tables, at most 1,000 rows a read. */
function fakeClient(tables: Record<string, Row[]>) {
  const reads: string[] = [];
  let failure: string | undefined;
  const client = {
    from(table: string) {
      let rows = [...tables[table]];
      let one = false;
      const builder = {
        select: () => builder,
        eq(column: string, value: unknown) {
          rows = rows.filter((r) => r[column] === value);
          return builder;
        },
        order(column: string) {
          rows.sort((a, b) => String(a[column]).localeCompare(String(b[column])));
          return builder;
        },
        range(from: number, to: number) {
          rows = rows.slice(from, to + 1);
          return builder;
        },
        maybeSingle() {
          one = true;
          return builder;
        },
        then(resolve: (result: { data: unknown; error: { message: string } | null }) => void) {
          reads.push(table);
          const error = failure ? { message: failure } : null;
          failure = undefined;
          const page = rows.slice(0, 1000);
          resolve({ data: error ? null : one ? (page[0] ?? null) : page, error });
        },
      };
      return builder;
    },
  };
  return { client: client as unknown as BackendClient, reads, failNext: (message: string) => (failure = message) };
}

const orgRow = (ein: string): Row => ({
  ein, name: `Org ${ein}`, name_norm: `ORG ${ein}`, city: "OAKLAND", total: 12.5, share_count: 0,
  match_count: 1, tier1_count: 0, tier2_count: 1, tier3_count: 0, holder_like: false,
});

describe("BackendSource", () => {
  const eins = Array.from({ length: 2500 }, (_, i) => String(i).padStart(9, "0"));
  const tables = {
    org: eins.map(orgRow),
    match: [
      {
        property_id: "P1", ein: eins[0], tier: 2, rule: "Exact name and city match", owner_name: "ORG",
        owner_address: null, city: "OAKLAND", zip5: "94601", amount: 12.5, shares: null,
        property_type: "", holder_name: "SOME BANK",
      },
    ],
    stat: [
      {
        id: 1, total_dollars: 12.5, org_count: 1, holder_like_count: 0, by_city: { OAKLAND: 12.5 },
        by_ntee: { B: 12.5 }, dollars_by_tier: { "1": 0, "2": 12.5, "3": 0 },
      },
    ],
  };

  test("pages past the 1,000-row limit and caches the list", async () => {
    const { client, reads } = fakeClient(tables);
    const source = new BackendSource(() => client);
    expect(await source.listOrgs()).toHaveLength(2500);
    expect(await source.listOrgs()).toHaveLength(2500);
    expect(reads).toEqual(["org", "org", "org"]);
  });

  test("maps rows to the shapes the pages use", async () => {
    const source = new BackendSource(() => fakeClient(tables).client);
    expect(await source.getOrg(eins[0])).toEqual({
      ein: eins[0], name: `Org ${eins[0]}`, nameNorm: `ORG ${eins[0]}`, city: "OAKLAND", total: 12.5,
      shareCount: 0, matchCount: 1, tiers: { 1: 0, 2: 1, 3: 0 }, holderLike: false,
    });
    expect(await source.getOrg("999999999")).toBeNull();
    expect(await source.getMatches(eins[0])).toEqual([
      {
        propertyId: "P1", ein: eins[0], tier: 2, rule: "Exact name and city match", ownerName: "ORG",
        ownerAddress: null, city: "OAKLAND", zip5: "94601", amount: 12.5, shares: null,
        propertyType: "", holderName: "SOME BANK",
      },
    ]);
    expect(await source.getStats()).toEqual({
      totalDollars: 12.5, orgCount: 1, holderLikeCount: 0, byCity: { OAKLAND: 12.5 },
      byNtee: { B: 12.5 }, dollarsByTier: { 1: 0, 2: 12.5, 3: 0 },
    });
  });

  test("throws on a failed read and does not cache the failure", async () => {
    const { client, failNext } = fakeClient(tables);
    const source = new BackendSource(() => client);
    failNext("boom");
    await expect(source.listOrgs()).rejects.toThrow(/boom/);
    expect(await source.listOrgs()).toHaveLength(2500);
  });

  test("turns numeric columns that arrive as strings into numbers, keeping nulls", async () => {
    const asStrings = {
      org: [{ ...orgRow(eins[0]), total: "12.50", share_count: "0" }],
      match: [{ ...tables.match[0], amount: "12.50", shares: null }],
      stat: [{ ...tables.stat[0], total_dollars: "12.50" }],
    };
    const source = new BackendSource(() => fakeClient(asStrings).client);
    expect(await source.getOrg(eins[0])).toMatchObject({ total: 12.5, shareCount: 0 });
    expect((await source.getMatches(eins[0]))[0]).toMatchObject({ amount: 12.5, shares: null });
    expect((await source.getStats()).totalDollars).toBe(12.5);
  });
});
