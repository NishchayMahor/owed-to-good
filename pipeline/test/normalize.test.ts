import { describe, expect, it } from "vitest";
import { normalizeName, normalizeZip, normName } from "../src/normalize";

describe("normalizeName", () => {
  it("uppercases, drops punctuation, leading THE and legal suffixes", () => {
    expect(normalizeName("The Food Bank, Inc.")).toEqual({ norm: "FOOD BANK", strippedTypes: [] });
  });

  it("removes apostrophes without splitting the word", () => {
    expect(normName("ST. MARY'S CHURCH")).toBe("ST MARYS CHURCH");
    expect(normName("St. Mary\u2019s  Church")).toBe("ST MARYS CHURCH");
  });

  it("strips a type suffix when at least 3 tokens remain, and records it", () => {
    expect(normalizeName("SAN DIEGO FOOD BANK CORP")).toEqual({
      norm: "SAN DIEGO FOOD BANK",
      strippedTypes: ["CORP"],
    });
    expect(normalizeName("CALIFORNIA LAND TITLE CO")).toEqual({
      norm: "CALIFORNIA LAND TITLE",
      strippedTypes: ["CO"],
    });
  });

  it("keeps a type suffix when fewer than 3 tokens would remain", () => {
    expect(normalizeName("WORLD CORPORATION")).toEqual({ norm: "WORLD CORPORATION", strippedTypes: [] });
  });

  it("keeps a type suffix when only the legal suffix after it can go and 2 tokens would remain", () => {
    expect(normalizeName("X Y CO INC")).toEqual({ norm: "X Y CO", strippedTypes: [] });
  });

  it("strips a combination of trailing suffixes", () => {
    expect(normalizeName("Bay Area Rescue Assn, Inc.")).toEqual({
      norm: "BAY AREA RESCUE",
      strippedTypes: ["ASSN"],
    });
    expect(normName("Helping Hands, LLC Ltd Incorporated")).toBe("HELPING HANDS");
  });

  it("never strips FOUNDATION", () => {
    expect(normName("San Diego Food Bank Foundation, Inc")).toBe("SAN DIEGO FOOD BANK FOUNDATION");
  });

  it("returns an empty name for empty input", () => {
    expect(normalizeName("")).toEqual({ norm: "", strippedTypes: [] });
  });
});

describe("normalizeZip", () => {
  it("returns the first 5 digits", () => {
    expect(normalizeZip("92122-1234")).toBe("92122");
  });

  it("returns null when there is no zip", () => {
    expect(normalizeZip("N/A")).toBeNull();
    expect(normalizeZip(null)).toBeNull();
  });
});
