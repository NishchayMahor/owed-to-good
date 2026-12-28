import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { BackendSource, FileSource } from "@/app/lib/data";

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

  test("listOrgs returns the whole org list", async () => {
    const orgs = await source.listOrgs();
    expect(orgs).toHaveLength(7);
    expect(orgs.some((o) => o.holderLike)).toBe(true);
  });
});

describe("BackendSource", () => {
  test("throws until the Gen 3 backend is deployed", async () => {
    const source = new BackendSource();
    await expect(source.getStats()).rejects.toThrow(/backend not deployed/);
    await expect(source.getOrg("200103575")).rejects.toThrow(/backend not deployed/);
    await expect(source.getMatches("200103575")).rejects.toThrow(/backend not deployed/);
    await expect(source.listOrgs()).rejects.toThrow(/backend not deployed/);
  });
});
