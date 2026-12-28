/**
 * In-memory index over the IRS Exempt Organizations Business Master File.
 *
 * `byName` is keyed by normalizeName(name).norm. Each value is an `IndexedOrg[]`: the org plus the
 * type suffixes normalization removed from its name, which the matcher needs to veto two names that
 * agree only because of the removal. An org whose name normalizes to "" is not in `byName`, but
 * `get(ein)` still returns it.
 */
import { normalizeName } from "./normalize";
import type { EoOrg } from "./types";

/** The IRS extract of California organizations. */
export const EO_CA_URL = "https://www.irs.gov/pub/irs-soi/eo_ca.csv";

export type IndexedOrg = { org: EoOrg; strippedTypes: string[] };

export type OrgIndex = {
  byName: Map<string, IndexedOrg[]>;
  isUniqueName(norm: string): boolean;
  get(ein: string): EoOrg | undefined;
};

export async function buildOrgIndex(orgs: AsyncIterable<EoOrg>): Promise<OrgIndex> {
  const byName = new Map<string, IndexedOrg[]>();
  const byEin = new Map<string, EoOrg>();
  for await (const org of orgs) {
    // A repeated EIN is the same organization again; the first row wins everywhere.
    if (byEin.has(org.ein)) continue;
    byEin.set(org.ein, org);
    const { norm, strippedTypes } = normalizeName(org.name);
    if (norm === "") continue;
    const sameName = byName.get(norm);
    if (sameName) sameName.push({ org, strippedTypes });
    else byName.set(norm, [{ org, strippedTypes }]);
  }
  return {
    byName,
    isUniqueName: (norm) => byName.get(norm)?.length === 1,
    get: (ein) => byEin.get(ein),
  };
}
