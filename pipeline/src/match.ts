/**
 * Deterministic matcher: one SCO owner record against the EO BMF index. No AI anywhere in the
 * decision path; a wrong "this is your money" is the one error this product cannot afford, so
 * every rule errs toward returning null or a lower tier.
 *
 * Tiers: 1 "strong" (exact name + place), 2 "likely" (exact name + weaker place evidence, or a
 * distinctive statewide-unique name), 3 "possible — verify yourself" (demoted or similar names).
 */
import type { OrgIndex, IndexedOrg } from "./eobmf";
import { normalizeName } from "./normalize";
import type { EoOrg, ScoRecord } from "./types";

export type Match = {
  propertyId: string;
  ein: string;
  tier: 1 | 2 | 3;
  rule: string;
  record: ScoRecord;
};

/** Token-set Jaccard similarity at or above this makes two unequal names Tier 3 "similar". */
export const SIMILARITY_THRESHOLD = 0.75;

/** A ZIP usable as evidence: present and not the SCO "unknown" marker. */
function realZip(zip: string | null | undefined): string | null {
  return zip && zip !== "00000" ? zip : null;
}

function normCity(city: string | null | undefined): string | null {
  const c = (city ?? "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  return c === "" ? null : c;
}

/** CO/CORP/CORPORATION mark a company; ASSN/ASSOCIATION an association. */
function suffixClass(suffix: string): "company" | "association" {
  return suffix === "ASSN" || suffix === "ASSOCIATION" ? "association" : "company";
}

/** True when one side stripped a company-class suffix and the other an association-class one. */
function typeClassConflict(a: string[], b: string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  const ca = new Set(a.map(suffixClass));
  const cb = new Set(b.map(suffixClass));
  return [...ca].every((c) => !cb.has(c));
}

/** Owners named like a government body (City of X, X County, courts) per golden-sample rule 4. */
function looksGovernment(norm: string): boolean {
  return (
    norm.startsWith("CITY OF ") ||
    norm.startsWith("COUNTY OF ") ||
    norm.endsWith(" COUNTY") ||
    norm.includes("SUPERIOR COURT")
  );
}

/** 501(c)(9) voluntary employee benefit trusts shadow their for-profit sponsor's name. */
function benefitTrustLike(org: EoOrg): boolean {
  return org.subsection === "09";
}

const CONGREGATION_TOKENS = new Set(["CHURCH", "CHAPEL", "TEMPLE", "PARISH", "MINISTRY", "MINISTRIES"]);

/**
 * Saint and congregation names (St Vincent de Paul, First Baptist Church) repeat across
 * independent chapters statewide, so being the only one in EO BMF is weak evidence.
 */
function congregationLike(norm: string): boolean {
  const tokens = norm.split(" ");
  return tokens[0] === "ST" || tokens[0] === "SAINT" || tokens.some((t) => CONGREGATION_TOKENS.has(t));
}

/**
 * The distinctiveness guard shared by every place-weak path (city-only agreement, statewide
 * uniqueness): returns the traits that make a name too generic to carry such weak evidence, empty
 * when the name is distinctive — at least 3 tokens, none of them removed by type-suffix
 * stripping, and not congregation-style. Hand-verification (docs/proof/accuracy-table.md,
 * 2026-12-28) confirmed non-distinctive Tier-2 matches wrong on the city-agreement path
 * ("WORLD" + Los Angeles) and, on golden "uncertain" pairs, on the unique-statewide shape
 * (NEW LIFE FULL GOSPEL CHURCH matched 400 miles away — that path already carried this guard),
 * so a non-empty result demotes to Tier 3.
 */
function weakNameTraits(norm: string, suffixInvolved: boolean): string[] {
  const traits: string[] = [];
  if (congregationLike(norm)) traits.push("a congregation-style name");
  if (suffixInvolved) traits.push("suffix-trimmed");
  if (norm.split(" ").length < 3) traits.push("short");
  return traits;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

type Place = "zip" | "city" | null;

function placeAgreement(rec: ScoRecord, org: EoOrg): Place {
  const recZip = realZip(rec.zip5);
  const orgZip = realZip(org.zip5);
  if (recZip && orgZip && recZip === orgZip) return "zip";
  const recCity = normCity(rec.city);
  const orgCity = normCity(org.city);
  if (recCity && orgCity && recCity === orgCity) return "city";
  return null;
}

const CAUTION = "possible match \u2014 verify yourself";

export function matchRecord(rec: ScoRecord, index: OrgIndex): Match | null {
  const { norm, strippedTypes } = normalizeName(rec.ownerName);
  if (norm === "") return null;

  const government = looksGovernment(norm);
  const exact = index.byName.get(norm) ?? [];

  if (exact.length > 0) return matchExact(rec, norm, strippedTypes, exact, index, government);
  if (government) return null;
  return matchSimilar(rec, norm, index);
}

function found(rec: ScoRecord, org: EoOrg, tier: 1 | 2 | 3, rule: string): Match {
  if (tier !== 3 && benefitTrustLike(org)) {
    return {
      propertyId: rec.propertyId,
      ein: org.ein,
      tier: 3,
      rule: `${rule}, but the organization is an employee benefit trust that may shadow a for-profit company \u2014 ${CAUTION}`,
      record: rec,
    };
  }
  return { propertyId: rec.propertyId, ein: org.ein, tier, rule, record: rec };
}

function matchExact(
  rec: ScoRecord,
  norm: string,
  recStripped: string[],
  entries: IndexedOrg[],
  index: OrgIndex,
  government: boolean,
): Match | null {
  // Type-bearing-suffix class conflict ("... TITLE CO" vs "... TITLE ASSOCIATION"): the names were
  // never really equal, so Tier 1/2 are vetoed; place agreement can still surface a Tier 3 caution.
  const ok = entries.filter((e) => !typeClassConflict(recStripped, e.strippedTypes));
  const vetoed = entries.filter((e) => typeClassConflict(recStripped, e.strippedTypes));

  if (ok.length === 0) {
    if (government) return null;
    const placed = vetoed.filter((e) => placeAgreement(rec, e.org) !== null);
    if (placed.length !== 1) return null;
    return found(
      rec,
      placed[0].org,
      3,
      `Name matches only after removing a company/association suffix \u2014 ${CAUTION}`,
    );
  }

  const unique = index.byName.get(norm)?.length === 1;
  const zipPicked = ok.filter((e) => placeAgreement(rec, e.org) === "zip");
  if (zipPicked.length === 1) return found(rec, zipPicked[0].org, 1, "Exact name and ZIP match");
  if (zipPicked.length > 1) return null; // several orgs share name and ZIP: no way to pick one

  const cityPicked = ok.filter((e) => placeAgreement(rec, e.org) === "city");
  if (cityPicked.length === 1) {
    // Same city without ZIP agreement (PO-box ZIPs make ZIP disagreement weak evidence):
    // Tier 1 only for a distinctive statewide-unique name, Tier 2 for a distinctive shared name
    // the city picks, Tier 3 for everything weaker.
    const picked = cityPicked[0].org;
    // City agreement cannot carry a non-distinctive name at all ("WORLD" in a city of 4M is not
    // evidence; a big city holds many parishes of the same congregation name): Tier 3 caution.
    const suffixInvolved = recStripped.length > 0 || cityPicked[0].strippedTypes.length > 0;
    const traits = weakNameTraits(norm, suffixInvolved);
    if (traits.length > 0) {
      return found(
        rec,
        picked,
        3,
        `Exact name and city match, but the name is ${traits.join(" and ")} and city agreement alone cannot carry it \u2014 ${CAUTION}`,
      );
    }
    if (unique) {
      const bothZips = realZip(rec.zip5) !== null && realZip(picked.zip5) !== null;
      const rule = bothZips
        ? "Exact name and city match (ZIPs differ)"
        : realZip(rec.zip5) === null
          ? "Exact name and city match (record has no ZIP)"
          : "Exact name and city match (organization has no ZIP)";
      return found(rec, picked, 1, rule);
    }
    return found(rec, picked, 2, "Exact name and city match");
  }
  if (cityPicked.length > 1) return null;

  // No place agreement at all. Only a distinctive statewide-unique name may still match.
  if (!unique) return null;
  const only = ok[0];
  const suffixInvolved = recStripped.length > 0 || only.strippedTypes.length > 0;
  const weak = weakNameTraits(norm, suffixInvolved);
  if (weak.length === 0) return found(rec, only.org, 2, "Exact name, the only one statewide");
  const reasons = weak.map((t) =>
    t === "a congregation-style name"
      ? "congregation names repeat across chapters"
      : t === "suffix-trimmed"
        ? "the names agree only after suffix trimming"
        : "the name is short",
  );
  const place =
    realZip(rec.zip5) === null && normCity(rec.city) === null
      ? "the record has no address to corroborate"
      : "the addresses disagree";
  return found(
    rec,
    only.org,
    3,
    `Exact name, the only one statewide, but ${reasons.join(", ")} and ${place} \u2014 ${CAUTION}`,
  );
}

function matchSimilar(rec: ScoRecord, norm: string, index: OrgIndex): Match | null {
  const recTokens = new Set(norm.split(" "));
  const candidates: IndexedOrg[] = [];
  for (const [name, entries] of index.byName) {
    if (jaccard(recTokens, new Set(name.split(" "))) < SIMILARITY_THRESHOLD) continue;
    for (const e of entries) {
      if (placeAgreement(rec, e.org) !== null) candidates.push(e);
    }
  }
  if (candidates.length !== 1) return null; // zero, or several equally similar: no way to pick one
  return found(rec, candidates[0].org, 3, `Similar name and matching address \u2014 ${CAUTION}`);
}
