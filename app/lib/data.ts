/**
 * The one data-access seam between the UI and wherever the published data lives.
 *
 * Server components depend on `DataSource` only. `FileSource` reads the pipeline's published JSON
 * snapshot (orgs.json, matches.json, stats.json) from the directory in OTG_DATA_DIR; `BackendSource`
 * is the slot for the Amplify Gen 3 data client and throws until Task 8b deploys and wires it.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Stats } from "@/pipeline/src/aggregate";
import type { MatchRow, OrgRow } from "@/pipeline/src/publish";

export type { MatchRow, OrgRow, Stats };

export type DataSource = {
  getStats(): Promise<Stats>;
  /** Every published org, holder-like ones included. */
  listOrgs(): Promise<OrgRow[]>;
  getOrg(ein: string): Promise<OrgRow | null>;
  /** All matches for one org, in file order. */
  getMatches(ein: string): Promise<MatchRow[]>;
};

/** The lean per-org record the client-side search works over. */
export type OrgIndexEntry = {
  ein: string;
  name: string;
  city: string;
  total: number;
  matchCount: number;
  holderLike: boolean;
};

/**
 * How many orgs the strong + probable (Tier 1 + 2) dollars belong to: orgs with at least one
 * Tier 1 or Tier 2 match, holder-like ones excluded. Tier-3-only orgs are leads, not this count.
 */
export function strongOrgCount(orgs: OrgRow[]): number {
  return orgs.filter((o) => !o.holderLike && o.tiers[1] + o.tiers[2] > 0).length;
}

export function toOrgIndex(orgs: OrgRow[]): OrgIndexEntry[] {
  return orgs.map(({ ein, name, city, total, matchCount, holderLike }) => ({
    ein,
    name,
    city,
    total,
    matchCount,
    holderLike,
  }));
}

/**
 * Caches live for the process: a weekly data swap in OTG_DATA_DIR needs a redeploy/restart
 * to be picked up. A failed read is not cached — the next request retries.
 */
export class FileSource implements DataSource {
  private orgs?: Promise<Map<string, OrgRow>>;
  private matches?: Promise<Map<string, MatchRow[]>>;
  private stats?: Promise<Stats>;

  constructor(private readonly dir: string) {}

  private async read<T>(file: string): Promise<T> {
    return JSON.parse(await readFile(join(this.dir, file), "utf8")) as T;
  }

  private orgMap(): Promise<Map<string, OrgRow>> {
    this.orgs ??= this.read<OrgRow[]>("orgs.json")
      .then((rows) => new Map(rows.map((row) => [row.ein, row])))
      .catch((error) => {
        this.orgs = undefined;
        throw error;
      });
    return this.orgs;
  }

  private matchMap(): Promise<Map<string, MatchRow[]>> {
    this.matches ??= this.read<MatchRow[]>("matches.json")
      .then((rows) => {
        const byEin = new Map<string, MatchRow[]>();
        for (const row of rows) {
          const list = byEin.get(row.ein);
          if (list) list.push(row);
          else byEin.set(row.ein, [row]);
        }
        return byEin;
      })
      .catch((error) => {
        this.matches = undefined;
        throw error;
      });
    return this.matches;
  }

  getStats(): Promise<Stats> {
    this.stats ??= this.read<Stats>("stats.json").catch((error) => {
      this.stats = undefined;
      throw error;
    });
    return this.stats;
  }

  async listOrgs(): Promise<OrgRow[]> {
    return [...(await this.orgMap()).values()];
  }

  async getOrg(ein: string): Promise<OrgRow | null> {
    return (await this.orgMap()).get(ein) ?? null;
  }

  async getMatches(ein: string): Promise<MatchRow[]> {
    return (await this.matchMap()).get(ein) ?? [];
  }
}

/** Placeholder for the Amplify Gen 3 client. Task 8b replaces the throws with real reads. */
/* eslint-disable @typescript-eslint/no-unused-vars -- params are the contract Task 8b fills in */
export class BackendSource implements DataSource {
  private fail(): never {
    throw new Error("backend not deployed: set OTG_DATA_DIR to a published snapshot, or finish Task 8b");
  }
  async getStats(): Promise<Stats> {
    this.fail();
  }
  async listOrgs(): Promise<OrgRow[]> {
    this.fail();
  }
  async getOrg(_ein: string): Promise<OrgRow | null> {
    this.fail();
  }
  async getMatches(_ein: string): Promise<MatchRow[]> {
    this.fail();
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

let shared: DataSource | undefined;

/** The process-wide source: files when OTG_DATA_DIR is set, otherwise the (unfinished) backend. */
export function getDataSource(): DataSource {
  shared ??= process.env.OTG_DATA_DIR ? new FileSource(process.env.OTG_DATA_DIR) : new BackendSource();
  return shared;
}
