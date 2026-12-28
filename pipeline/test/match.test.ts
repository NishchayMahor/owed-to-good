import { describe, expect, it } from "vitest";
import { buildOrgIndex } from "../src/eobmf";
import { matchRecord } from "../src/match";
import type { EoOrg, ScoRecord } from "../src/types";

function org(ein: string, name: string, zip5 = "94105", city = "SAN FRANCISCO", subsection = "03"): EoOrg {
  return { ein, name, city, zip5, ntee: null, subsection };
}

function rec(ownerName: string, zip5: string | null = "94105", city: string | null = "SAN FRANCISCO"): ScoRecord {
  return {
    propertyId: "P1",
    ownerName,
    ownerAddress: null,
    city,
    zip5,
    amount: 100,
    shares: null,
    propertyType: "",
    holderName: "SOME HOLDER",
  };
}

async function* stream(orgs: EoOrg[]): AsyncIterable<EoOrg> {
  yield* orgs;
}

const index = (...orgs: EoOrg[]) => buildOrgIndex(stream(orgs));

describe("matchRecord Tier 1", () => {
  it("matches exact normalized name and same ZIP", async () => {
    const i = await index(org("000000001", "The Oakland Food Bank, Inc."));
    const m = matchRecord(rec("OAKLAND FOOD BANK"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 1 });
    expect(m?.rule).toBe("Exact name and ZIP match");
    expect(m?.propertyId).toBe("P1");
  });

  it("matches on city when the record has no ZIP, only for a statewide-unique name", async () => {
    const i = await index(org("000000001", "OAKLAND FOOD BANK", "94607", "OAKLAND"));
    const m = matchRecord(rec("OAKLAND FOOD BANK", null, "Oakland"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 1 });
    expect(m?.rule).toBe("Exact name and city match (record has no ZIP)");
  });

  it("keeps same-city-different-ZIP at Tier 1 only when the name is statewide-unique", async () => {
    const unique = await index(org("000000001", "OAKLAND FOOD BANK", "94607", "OAKLAND"));
    expect(matchRecord(rec("OAKLAND FOOD BANK", "94601", "OAKLAND"), unique)).toMatchObject({ tier: 1 });

    const shared = await index(
      org("000000001", "OAKLAND FOOD BANK", "94607", "OAKLAND"),
      org("000000002", "OAKLAND FOOD BANK", "95814", "SACRAMENTO"),
    );
    const m = matchRecord(rec("OAKLAND FOOD BANK", "94601", "OAKLAND"), shared);
    expect(m).toMatchObject({ ein: "000000001", tier: 2 });
  });

  it("demotes city-only agreement to Tier 2 for a short or suffix-trimmed unique name", async () => {
    // Real-data shape: owner "WORLD" in Los Angeles earned Tier 1 by city alone against "WORLD INC".
    const i = await index(org("000000001", "WORLD INC", "90047", "LOS ANGELES"));
    const m = matchRecord(rec("WORLD", "90007", "LOS ANGELES"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 2 });
    expect(m?.rule).toContain("city agreement only");

    const trimmed = await index(org("000000002", "GOLDEN GATE RELIEF FUND CORP", "94110", "SAN FRANCISCO"));
    const t = matchRecord(rec("GOLDEN GATE RELIEF FUND", "94105", "SAN FRANCISCO"), trimmed);
    expect(t).toMatchObject({ ein: "000000002", tier: 2 });
    expect(t?.rule).toContain("suffix-trimmed");

    // A distinctive (>= 3 tokens, unstripped) unique name keeps city-only Tier 1.
    const lay = await index(org("000000003", "OAKLAND FOOD BANK", "94607", "OAKLAND"));
    expect(matchRecord(rec("OAKLAND FOOD BANK", "94601", "OAKLAND"), lay)).toMatchObject({ tier: 1 });
  });

  it("demotes same-city-different-ZIP to Tier 2 for a unique congregation-style name", async () => {
    const i = await index(org("000000001", "ST FRANCIS CHURCH", "90042", "LOS ANGELES"));
    const m = matchRecord(rec("ST FRANCIS CHURCH", "90001", "LOS ANGELES"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 2 });
    expect(m?.rule).toContain("congregation");
    // A unique non-congregation name keeps city-only Tier 1 even when the ZIPs differ.
    const lay = await index(org("000000002", "OAKLAND FOOD BANK", "94607", "OAKLAND"));
    expect(matchRecord(rec("OAKLAND FOOD BANK", "94601", "OAKLAND"), lay)).toMatchObject({ tier: 1 });
  });

  it("treats an all-zeros ZIP as missing, never as ZIP agreement", async () => {
    const i = await index(org("000000001", "OAKLAND FOOD BANK", "00000", "OAKLAND"), org("000000002", "OAKLAND FOOD BANK", "00000", "FRESNO"));
    const m = matchRecord(rec("OAKLAND FOOD BANK", "00000", "OAKLAND"), i);
    expect(m?.tier).not.toBe(1);
  });
});

describe("matchRecord ambiguity guard", () => {
  const two = () =>
    index(
      org("000000001", "FIRST BAPTIST CHURCH", "94607", "OAKLAND"),
      org("000000002", "FIRST BAPTIST CHURCH", "95814", "SACRAMENTO"),
    );

  it("never matches a shared name above Tier 3 without place corroboration", async () => {
    const m = matchRecord(rec("FIRST BAPTIST CHURCH", "90001", "LOS ANGELES"), await two());
    expect(m).toBeNull();
  });

  it("lets a ZIP pick exactly one of the shared-name orgs at Tier 1", async () => {
    const m = matchRecord(rec("FIRST BAPTIST CHURCH", "94607", "OAKLAND"), await two());
    expect(m).toMatchObject({ ein: "000000001", tier: 1 });
  });

  it("matches nothing when place corroboration still selects more than one org", async () => {
    const i = await index(
      org("000000001", "FIRST BAPTIST CHURCH", "94607", "OAKLAND"),
      org("000000002", "FIRST BAPTIST CHURCH", "94610", "OAKLAND"),
    );
    expect(matchRecord(rec("FIRST BAPTIST CHURCH", "94699", "OAKLAND"), i)).toBeNull();
  });
});

describe("matchRecord Tier 2 unique statewide", () => {
  it("matches a distinctive unique name with no place agreement at Tier 2", async () => {
    const i = await index(org("000000001", "MONTECITO RETIREMENT HOMES", "93108", "MONTECITO"));
    const m = matchRecord(rec("MONTECITO RETIREMENT HOMES", "90001", "LOS ANGELES"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 2 });
  });

  it("demotes a unique name of fewer than 3 tokens to Tier 3", async () => {
    const i = await index(org("000000001", "RIGPA FELLOWSHIP", "95066", "SCOTTS VALLEY"));
    const m = matchRecord(rec("RIGPA FELLOWSHIP", "95061", "SANTA CRUZ"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 3 });
    expect(m?.rule).toContain("verify yourself");
  });

  it("demotes a unique congregation-style name to Tier 3", async () => {
    const i = await index(org("000000001", "ST VINCENT DE PAUL", "90007", "LOS ANGELES"));
    const m = matchRecord(rec("ST VINCENT DE PAUL", "94103", "SAN FRANCISCO"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 3 });
  });

  it("demotes a unique name to Tier 3 when suffix stripping was involved", async () => {
    const i = await index(org("000000001", "GOLDEN GATE RELIEF FUND CORP", "94105", "SAN FRANCISCO"));
    const m = matchRecord(rec("GOLDEN GATE RELIEF FUND", "90001", "LOS ANGELES"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 3 });
  });
});

describe("matchRecord Tier 3 similarity", () => {
  it("flags a near name with address corroboration as a possible match to verify", async () => {
    const i = await index(org("000000001", "AICCU RESEARCH FOUNDATION", "95814", "SACRAMENTO"));
    const m = matchRecord(rec("AICCU RESEARCH FOUNDATION DBA AICCU", "95814", "SACRAMENTO"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 3 });
    expect(m?.rule).toContain("verify yourself");
  });

  it("does not flag a near name without any address corroboration", async () => {
    const i = await index(org("000000001", "RICHIE-MADDEN FOUNDATION INC", "91436", "ENCINO"));
    expect(matchRecord(rec("RICHIE-MADDEN CHILDRENS FOUNDATION", "90068", "LOS ANGELES"), i)).toBeNull();
  });

  it("does not flag a dissimilar name even with address agreement", async () => {
    const i = await index(org("000000001", "SAN FRANCISCO OPERA GUILD", "94105", "SAN FRANCISCO"));
    expect(matchRecord(rec("SAN FRANCISCO FOOD RUNNERS", "94105", "SAN FRANCISCO"), i)).toBeNull();
  });
});

describe("matchRecord government-name guard", () => {
  it("never matches CITY OF / COUNTY OF / SUPERIOR COURT owners to a near-name nonprofit", async () => {
    const i = await index(
      org("000000001", "CITY OF OAKLAND EDUCATION FUND", "94607", "OAKLAND"),
      org("000000002", "LOS ANGELES SUPERIOR COURT JUDGES ASSOCIATION", "90012", "LOS ANGELES"),
      org("000000003", "MARIN COUNTY WILDLIFE SOCIETY", "94901", "SAN RAFAEL"),
    );
    expect(matchRecord(rec("CITY OF OAKLAND", "94607", "OAKLAND"), i)).toBeNull();
    expect(matchRecord(rec("LOS ANGELES SUPERIOR COURT", "90012", "LOS ANGELES"), i)).toBeNull();
    expect(matchRecord(rec("MARIN COUNTY", "94901", "SAN RAFAEL"), i)).toBeNull();
  });

  it("still matches a government-looking owner whose normalized name is exactly equal", async () => {
    const i = await index(org("000000001", "CITY OF HOPE", "91010", "DUARTE"));
    const m = matchRecord(rec("CITY OF HOPE", "91010", "DUARTE"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 1 });
  });
});

describe("matchRecord type-bearing-suffix classes", () => {
  it("vetoes Tier 1/2 when the stripped suffixes conflict in class, capping at Tier 3 with place agreement", async () => {
    const i = await index(org("000000001", "CALIFORNIA LAND TITLE ASSOCIATION", "95814", "SACRAMENTO"));
    const near = matchRecord(rec("CALIFORNIA LAND TITLE CO", "95814", "SACRAMENTO"), i);
    expect(near).toMatchObject({ ein: "000000001", tier: 3 });
    expect(near?.rule).toContain("verify yourself");
    expect(matchRecord(rec("CALIFORNIA LAND TITLE CO", "91101", "PASADENA"), i)).toBeNull();
  });

  it("treats CO and CORP/CORPORATION as the same class, so ZIP agreement still gives Tier 1", async () => {
    const i = await index(org("000000001", "GOLDEN GATE RELIEF FUND CORPORATION", "94105", "SAN FRANCISCO"));
    const m = matchRecord(rec("GOLDEN GATE RELIEF FUND CO", "94105", "SAN FRANCISCO"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 1 });
  });
});

describe("matchRecord benefit-trust caution", () => {
  it("caps a 501(c)(9) org at Tier 3 with a caution even on exact name and ZIP", async () => {
    const i = await index(org("000000001", "ACME EMPLOYEE BENEFIT TRUST", "94105", "SAN FRANCISCO", "09"));
    const m = matchRecord(rec("ACME EMPLOYEE BENEFIT TRUST", "94105", "SAN FRANCISCO"), i);
    expect(m).toMatchObject({ ein: "000000001", tier: 3 });
    expect(m?.rule).toContain("verify yourself");
  });
});

describe("matchRecord empty names", () => {
  it("never matches an owner whose name normalizes to nothing", async () => {
    const i = await index(org("000000001", "INC LLC"));
    expect(matchRecord(rec("Inc, LLC"), i)).toBeNull();
    expect(matchRecord(rec(""), i)).toBeNull();
  });
});
