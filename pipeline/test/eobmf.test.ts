import { describe, expect, it } from "vitest";
import { buildOrgIndex, EO_CA_URL } from "../src/eobmf";
import type { EoOrg } from "../src/types";

function org(ein: string, name: string, zip5 = "94105"): EoOrg {
  return { ein, name, city: "SAN FRANCISCO", zip5, ntee: null, subsection: "03" };
}

async function* stream(orgs: EoOrg[]): AsyncIterable<EoOrg> {
  yield* orgs;
}

const title = org("000000001", "CALIFORNIA LAND TITLE CO");
const foodA = org("000000002", "OAKLAND FOOD BANK INC");
const foodB = org("000000003", "The Oakland Food Bank", "");
const empty = org("000000004", "INC LLC");

const build = () => buildOrgIndex(stream([title, foodA, foodB, empty]));

describe("buildOrgIndex", () => {
  it("keys orgs by normalized name, with the stripped types", async () => {
    const index = await build();
    expect(index.byName.get("CALIFORNIA LAND TITLE")).toEqual([{ org: title, strippedTypes: ["CO"] }]);
    expect(index.isUniqueName("CALIFORNIA LAND TITLE")).toBe(true);
  });

  it("keeps every org sharing a name, which is then not unique", async () => {
    const index = await build();
    expect(index.byName.get("OAKLAND FOOD BANK")).toEqual([
      { org: foodA, strippedTypes: [] },
      { org: foodB, strippedTypes: [] },
    ]);
    expect(index.isUniqueName("OAKLAND FOOD BANK")).toBe(false);
  });

  it("leaves a name that normalizes to nothing out of byName but not out of get", async () => {
    const index = await build();
    expect(index.byName.has("")).toBe(false);
    expect(index.isUniqueName("")).toBe(false);
    expect(index.get(empty.ein)).toBe(empty);
  });

  it("gets orgs by EIN, zip5 untouched", async () => {
    const index = await build();
    expect(index.get(title.ein)).toBe(title);
    expect(index.get(foodB.ein)?.zip5).toBe("");
    expect(index.get("999999999")).toBeUndefined();
  });

  it("does not call an unknown name unique", async () => {
    expect((await build()).isUniqueName("NO SUCH ORG")).toBe(false);
  });

  it("points at the California extract", () => {
    expect(EO_CA_URL).toBe("https://www.irs.gov/pub/irs-soi/eo_ca.csv");
  });
});

describe("buildOrgIndex duplicate EINs", () => {
  it("keeps only the first row of a repeated EIN in both byEin and byName", async () => {
    const first = org("000000009", "SAN DIEGO FOOD BANK", "92101");
    const repeat = org("000000009", "SAN DIEGO FOOD BANK", "92102");
    const index = await buildOrgIndex(stream([first, repeat]));
    expect(index.get("000000009")).toBe(first);
    expect(index.byName.get("SAN DIEGO FOOD BANK")).toEqual([{ org: first, strippedTypes: [] }]);
    expect(index.isUniqueName("SAN DIEGO FOOD BANK")).toBe(true);
  });
});
