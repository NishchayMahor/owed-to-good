import { describe, expect, it } from "vitest";
import { buildOrgIndex, type OrgIndex } from "../src/eobmf";
import { matchRecord } from "../src/match";
import type { EoOrg, ScoRecord } from "../src/types";
import golden from "../fixtures/golden-sample.json";

/**
 * The acceptance gate: 100 hand-labelled SCO-owner/IRS-org pairs (public data). The index is built
 * from every IRS entry in the sample, so statewide-uniqueness semantics match the bucket labels by
 * construction. Precision is gated on the 91 decided pairs; recall has a floor so the matcher
 * cannot pass by matching nothing.
 */

type GoldenPair = {
  id: string;
  bucket: string;
  label: "match" | "no" | "uncertain";
  reason: string;
  sco: ScoRecord;
  irs: { ein: string; name: string; zip: string; city: string; ntee: string }[];
};

const pairs = golden as GoldenPair[];

async function* allOrgs(): AsyncIterable<EoOrg> {
  for (const pair of pairs) {
    for (const o of pair.irs) {
      yield { ein: o.ein, name: o.name, city: o.city, zip5: o.zip, ntee: o.ntee || null, subsection: "03" };
    }
  }
}

type Outcome = { pair: GoldenPair; tier: 1 | 2 | 3 | null; ein: string | null; correct: boolean };

async function run(): Promise<Outcome[]> {
  const index: OrgIndex = await buildOrgIndex(allOrgs());
  return pairs.map((pair) => {
    const m = matchRecord(pair.sco, index);
    const correct =
      m !== null && pair.label === "match" && pair.irs.some((o) => o.ein === m.ein);
    return { pair, tier: m?.tier ?? null, ein: m?.ein ?? null, correct };
  });
}

/** Precision of one tier over the decided pairs; a prediction is only true on a "match" pair whose listed EINs include the predicted one. */
function precision(outcomes: Outcome[], tier: 1 | 2 | 3): { tp: number; fp: number; failures: string[] } {
  let tp = 0;
  let fp = 0;
  const failures: string[] = [];
  for (const o of outcomes) {
    if (o.tier !== tier || o.pair.label === "uncertain") continue;
    if (o.correct) tp += 1;
    else {
      fp += 1;
      failures.push(`${o.pair.id} (${o.pair.label}: ${o.pair.reason}) -> EIN ${o.ein}`);
    }
  }
  return { tp, fp, failures };
}

describe("golden sample gate", () => {
  it("holds the whole 100-pair sample", () => {
    expect(pairs).toHaveLength(100);
    expect(pairs.filter((p) => p.label === "uncertain")).toHaveLength(9);
  });

  it("keeps Tier 1 precision at or above 99% on decided pairs", async () => {
    const { tp, fp, failures } = precision(await run(), 1);
    expect(tp, "Tier 1 must predict something or the gate is vacuous").toBeGreaterThan(0);
    expect(
      tp / (tp + fp),
      `Tier 1 precision ${tp}/${tp + fp}; false positives: ${failures.join("; ") || "none"}`,
    ).toBeGreaterThanOrEqual(0.99);
  });

  it("keeps Tier 2 precision at or above 95% on decided pairs", async () => {
    const { tp, fp, failures } = precision(await run(), 2);
    const total = tp + fp;
    expect(tp, "Tier 2 must predict something or the gate is vacuous").toBeGreaterThan(0);
    expect(
      tp / total,
      `Tier 2 precision ${tp}/${total}; false positives: ${failures.join("; ") || "none"}`,
    ).toBeGreaterThanOrEqual(0.95);
  });

  it("gives no uncertain pair a Tier 1 match", async () => {
    const offenders = (await run())
      .filter((o) => o.pair.label === "uncertain" && o.tier === 1)
      .map((o) => o.pair.id);
    expect(offenders, `uncertain pairs given Tier 1: ${offenders.join(", ") || "none"}`).toEqual([]);
  });

  it("recalls at least 60% of the match pairs at some tier", async () => {
    const outcomes = await run();
    const matches = outcomes.filter((o) => o.pair.label === "match");
    const recalled = matches.filter((o) => o.correct);
    expect(
      recalled.length / matches.length,
      `recall ${recalled.length}/${matches.length}`,
    ).toBeGreaterThanOrEqual(0.6);
  });
});
