/**
 * Rolls matches up into per-organization summaries and site-wide stats.
 *
 * The SCO file repeats a propertyId once per co-owner with the full amount, so each propertyId
 * counts once per organization (first match seen wins). The same propertyId matched to two
 * different organizations counts for both; ambiguity is the matcher's job.
 */
import type { OrgIndex } from "./eobmf";
import type { Match } from "./match";
import { normName } from "./normalize";

export type OrgSummary = {
  ein: string;
  name: string;
  city: string;
  total: number;
  shareCount: number;
  matchCount: number;
  tiers: Record<1 | 2 | 3, number>;
  /** The owner name also appears as a property holder, so this may be an operating company's money. */
  holderLike: boolean;
};

/**
 * totalDollars, orgCount, byCity, byNtee and dollarsByTier leave out holderLike organizations;
 * holderLikeCount counts them. dollarsByTier splits totalDollars by the tier each propertyId was
 * counted under for its organization (first match seen), so totalDollars need not be shown as one figure.
 */
export type Stats = {
  totalDollars: number;
  orgCount: number;
  holderLikeCount: number;
  byCity: Record<string, number>;
  byNtee: Record<string, number>;
  dollarsByTier: Record<1 | 2 | 3, number>;
};

type Tally = {
  seen: Set<string>;
  ownerNames: Set<string>;
  records: Match["record"][];
  cents: number;
  shareCount: number;
  tiers: Record<1 | 2 | 3, number>;
  tierCents: Record<1 | 2 | 3, number>;
};

/** Money is summed in integer cents so totals do not depend on the order of addition. */
const cents = (amount: number | null) => Math.round((amount ?? 0) * 100);

/**
 * Comparison key for the holder check only: also drops any trailing company word, so "X CO" meets
 * "X COMPANY". A false meeting only removes dollars from the headline, never adds them.
 */
const holderKey = (name: string) => normName(name).replace(/(?:(?:^| )(?:CO|COMPANY|CORP|CORPORATION))+$/, "");

function add(sums: Map<string, number>, key: string, value: number): void {
  sums.set(key, (sums.get(key) ?? 0) + value);
}

function toDollars(sums: Map<string, number>): Record<string, number> {
  return Object.fromEntries([...sums.keys()].sort().map((k) => [k, sums.get(k)! / 100]));
}

export function aggregate(
  matches: Iterable<Match>,
  index: OrgIndex,
): { orgs: OrgSummary[]; stats: Stats } {
  const holders = new Set<string>();
  const tallies = new Map<string, Tally>();

  for (const { propertyId, ein, tier, record } of matches) {
    holders.add(holderKey(record.holderName));
    let t = tallies.get(ein);
    if (!t) {
      t = { seen: new Set(), ownerNames: new Set(), records: [], cents: 0, shareCount: 0, tiers: { 1: 0, 2: 0, 3: 0 }, tierCents: { 1: 0, 2: 0, 3: 0 } };
      tallies.set(ein, t);
    }
    // Every co-owner line's name is evidence for the holder check, even when its money is not counted.
    t.ownerNames.add(holderKey(record.ownerName));
    if (t.seen.has(propertyId)) continue;
    t.seen.add(propertyId);
    t.records.push(record);
    t.cents += cents(record.amount);
    t.shareCount += record.shares ?? 0;
    t.tiers[tier] += 1;
    t.tierCents[tier] += cents(record.amount);
  }
  holders.delete("");

  const orgs: OrgSummary[] = [];
  const byCity = new Map<string, number>();
  const byNtee = new Map<string, number>();
  let totalCents = 0;
  const byTierCents = { 1: 0, 2: 0, 3: 0 };
  let holderLikeCount = 0;

  for (const [ein, t] of tallies) {
    const org = index.get(ein)!;
    const holderLike = [...t.ownerNames].some((n) => holders.has(n));
    orgs.push({
      ein,
      name: org.name,
      city: org.city,
      total: t.cents / 100,
      shareCount: t.shareCount,
      matchCount: t.seen.size,
      tiers: t.tiers,
      holderLike,
    });
    if (holderLike) {
      holderLikeCount += 1;
      continue;
    }
    totalCents += t.cents;
    for (const tier of [1, 2, 3] as const) byTierCents[tier] += t.tierCents[tier];
    const group = org.ntee?.[0]?.toUpperCase() ?? "?";
    for (const record of t.records) {
      const value = cents(record.amount);
      if (value === 0) continue;
      add(byCity, record.city?.trim().toUpperCase() || "UNKNOWN", value);
      add(byNtee, group, value);
    }
  }

  orgs.sort((a, b) => b.total - a.total || (a.ein < b.ein ? -1 : 1));

  return {
    orgs,
    stats: {
      totalDollars: totalCents / 100,
      orgCount: orgs.length - holderLikeCount,
      holderLikeCount,
      byCity: toDollars(byCity),
      byNtee: toDollars(byNtee),
      dollarsByTier: { 1: byTierCents[1] / 100, 2: byTierCents[2] / 100, 3: byTierCents[3] / 100 },
    },
  };
}
