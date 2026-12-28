import { describe, expect, it } from "vitest";
import { aggregate } from "../src/aggregate";
import { buildOrgIndex } from "../src/eobmf";
import type { Match } from "../src/match";
import type { EoOrg, ScoRecord } from "../src/types";

function org(ein: string, name: string, ntee: string | null = "B20", city = "OAKLAND"): EoOrg {
  return { ein, name, city, zip5: "94601", ntee, subsection: "03" };
}

async function* stream(orgs: EoOrg[]): AsyncIterable<EoOrg> {
  yield* orgs;
}

const index = (...orgs: EoOrg[]) => buildOrgIndex(stream(orgs));

function match(propertyId: string, ein: string, rec: Partial<ScoRecord> = {}, tier: 1 | 2 | 3 = 1): Match {
  return {
    propertyId,
    ein,
    tier,
    rule: "test",
    record: {
      propertyId,
      ownerName: `OWNER ${ein}`,
      ownerAddress: null,
      city: "Oakland",
      zip5: "94601",
      amount: 100,
      shares: null,
      propertyType: "",
      holderName: "SOME BANK",
      ...rec,
    },
  };
}

describe("aggregate", () => {
  it("sums cash and shares per org, leaving share-only records out of dollars", async () => {
    const idx = await index(org("1", "Alpha School"));
    const { orgs, stats } = aggregate(
      [
        match("P1", "1", { amount: 0.1 }),
        match("P2", "1", { amount: 0.2, shares: 5 }, 2),
        match("P3", "1", { amount: null, shares: 10 }, 3),
        match("P4", "1", { amount: 0, shares: 2.5 }, 3),
      ],
      idx,
    );
    expect(orgs).toEqual([
      {
        ein: "1",
        name: "Alpha School",
        city: "OAKLAND",
        total: 0.3,
        shareCount: 17.5,
        matchCount: 4,
        tiers: { 1: 1, 2: 1, 3: 2 },
        holderLike: false,
      },
    ]);
    expect(stats).toEqual({ totalDollars: 0.3, orgCount: 1, holderLikeCount: 0, byCity: { OAKLAND: 0.3 }, byNtee: { B: 0.3 }, dollarsByTier: { 1: 0.1, 2: 0.2, 3: 0 } });
  });

  it("counts a co-owned propertyId once per org, first seen winning", async () => {
    const idx = await index(org("1", "Alpha School"));
    const { orgs, stats } = aggregate(
      [match("P1", "1", { shares: 3 }, 2), match("P1", "1", { shares: 3, ownerName: "CO OWNER" }, 1)],
      idx,
    );
    expect(orgs[0]).toMatchObject({ total: 100, shareCount: 3, matchCount: 1, tiers: { 1: 0, 2: 1, 3: 0 } });
    expect(stats.totalDollars).toBe(100);
  });

  it("counts a propertyId in each of two different orgs", async () => {
    const idx = await index(org("1", "Alpha School"), org("2", "Beta School"));
    const { orgs, stats } = aggregate([match("P1", "1"), match("P1", "2")], idx);
    expect(orgs.map((o) => o.total)).toEqual([100, 100]);
    expect(stats.totalDollars).toBe(200);
  });

  it("flags an org whose owner name is a holder elsewhere and keeps its dollars out of stats", async () => {
    const idx = await index(org("1", "Acme Gas", "K30"), org("2", "Beta School"));
    const { orgs, stats } = aggregate(
      [
        match("P1", "1", { ownerName: "Acme Gas Inc", amount: 5000, city: "Fresno" }),
        match("P2", "2", { holderName: "ACME GAS, LLC", amount: 40 }),
      ],
      idx,
    );
    expect(orgs.map((o) => [o.ein, o.total, o.holderLike])).toEqual([
      ["1", 5000, true],
      ["2", 40, false],
    ]);
    expect(stats).toEqual({ totalDollars: 40, orgCount: 1, holderLikeCount: 1, byCity: { OAKLAND: 40 }, byNtee: { B: 40 }, dollarsByTier: { 1: 40, 2: 0, 3: 0 } });
  });

  it("treats CO, COMPANY, CORP and CORPORATION as the same holder and owner", async () => {
    const idx = await index(org("1", "Acme Co"), org("2", "Zeta Company"), org("3", "Beta School"));
    const { orgs, stats } = aggregate(
      [
        match("P1", "1", { ownerName: "ACME CO" }),
        match("P2", "2", { ownerName: "ZETA COMPANY" }),
        match("P3", "3", { holderName: "Acme Company", amount: 1 }),
        match("P4", "3", { holderName: "Zeta Corporation", amount: 1 }),
      ],
      idx,
    );
    expect(orgs.map((o) => [o.ein, o.holderLike])).toEqual([
      ["1", true],
      ["2", true],
      ["3", false],
    ]);
    expect(stats.totalDollars).toBe(2);
  });

  it("takes holder and owner names from deduped co-owner lines", async () => {
    const idx = await index(org("1", "Acme Gas"), org("2", "Beta School"));
    const { orgs } = aggregate(
      [
        match("P1", "1", { ownerName: "FIRST LINE" }),
        match("P1", "1", { ownerName: "ACME GAS" }),
        match("P2", "2"),
        match("P2", "2", { holderName: "ACME GAS" }),
      ],
      idx,
    );
    expect(orgs.map((o) => [o.ein, o.holderLike, o.matchCount])).toEqual([
      ["1", true, 1],
      ["2", false, 1],
    ]);
  });

  it("flags an org that holds its own matched record", async () => {
    const idx = await index(org("1", "Mercy Hospital"));
    const { orgs, stats } = aggregate(
      [match("P1", "1", { ownerName: "MERCY HOSPITAL", holderName: "Mercy Hospital" })],
      idx,
    );
    expect(orgs[0]).toMatchObject({ total: 100, holderLike: true });
    expect(stats).toEqual({ totalDollars: 0, orgCount: 0, holderLikeCount: 1, byCity: {}, byNtee: {}, dollarsByTier: { 1: 0, 2: 0, 3: 0 } });
  });

  it("groups dollars by record city and NTEE major group, in sorted key order", async () => {
    const idx = await index(org("1", "Alpha School", "P20"), org("2", "Beta School", null));
    const { stats } = aggregate(
      [
        match("P1", "1", { city: "Zamora", amount: 1 }),
        match("P2", "1", { city: " albany ", amount: 2 }),
        match("P3", "2", { city: null, amount: 4 }),
        match("P4", "2", { city: "ALBANY", amount: 8 }),
      ],
      idx,
    );
    expect(Object.entries(stats.byCity)).toEqual([
      ["ALBANY", 10],
      ["UNKNOWN", 4],
      ["ZAMORA", 1],
    ]);
    expect(Object.entries(stats.byNtee)).toEqual([
      ["?", 12],
      ["P", 3],
    ]);
  });

  it("splits totalDollars by the counted tier of each propertyId and org", async () => {
    const idx = await index(org("1", "Alpha School"), org("2", "Beta School"), org("3", "Acme Gas"));
    const { stats } = aggregate(
      [
        match("P1", "1", { amount: 0.1 }, 2),
        match("P1", "1", { amount: 0.1 }, 1), // co-owner line: the first-seen tier 2 counts
        match("P1", "2", { amount: 0.1 }, 3),
        match("P2", "1", { amount: 0.2 }, 1),
        match("P3", "2", { amount: null, shares: 5 }, 3), // share-only: no dollars
        match("P4", "3", { ownerName: "ACME GAS", holderName: "ACME GAS", amount: 999 }, 1), // holderLike
      ],
      idx,
    );
    expect(stats.dollarsByTier).toEqual({ 1: 0.2, 2: 0.1, 3: 0.1 });
    const sum = Object.values(stats.dollarsByTier).reduce((cents, dollars) => cents + Math.round(dollars * 100), 0);
    expect(sum / 100).toBe(stats.totalDollars);
  });

  it("sorts orgs by total descending, then EIN ascending", async () => {
    const idx = await index(org("3", "C"), org("1", "A"), org("2", "B"));
    const { orgs } = aggregate([match("P1", "3"), match("P2", "2", { amount: 500 }), match("P3", "1")], idx);
    expect(orgs.map((o) => o.ein)).toEqual(["2", "1", "3"]);
  });
});
