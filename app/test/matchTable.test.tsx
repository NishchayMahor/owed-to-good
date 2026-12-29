// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import type { MatchRow } from "@/app/lib/data";
import MatchTable from "@/app/components/MatchTable";
import { ruleText } from "@/app/lib/format";

const all: MatchRow[] = JSON.parse(readFileSync(join(__dirname, "fixtures", "matches.json"), "utf8"));
const gratitude = all.filter((m) => m.ein === "200103575");

afterEach(cleanup);

function synthetic(overrides: Partial<MatchRow> & { propertyId: string }): MatchRow {
  return {
    ownerName: "SYNTHETIC ORG",
    ownerAddress: "1 MAIN ST",
    city: "SAN DIEGO",
    zip5: "92101",
    amount: 500,
    shares: null,
    propertyType: "CK01: CASHIERS CHECKS",
    holderName: "TEST HOLDER",
    ein: "999999999",
    tier: 1,
    rule: "Exact name and ZIP match",
    ...overrides,
  };
}

describe("MatchTable", () => {
  test("every match shows its rule sentence, its property ID, and the official link", () => {
    render(<MatchTable matches={gratitude} />);
    for (const m of gratitude) {
      expect(screen.getAllByText(ruleText(m.rule)).length).toBeGreaterThan(0);
      expect(screen.getAllByText(m.propertyId).length).toBeGreaterThan(0);
    }
    const links = screen.getAllByRole("link", { name: /official record and claim/i });
    expect(links).toHaveLength(gratitude.length);
    for (const link of links) {
      expect(link.getAttribute("href")).toContain("https://claimit.ca.gov");
    }
  });

  test("tiers are shown in plain words", () => {
    render(<MatchTable matches={gratitude} />);
    expect(screen.getAllByText("Strong match").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Probable match: check the details").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Possible match: verify yourself").length).toBeGreaterThan(0);
  });

  test("items under $100 are hidden by default and revealed by the toggle", () => {
    const matches = [
      synthetic({ propertyId: "BIG-1", amount: 150 }),
      synthetic({ propertyId: "SMALL-1", amount: 50 }),
    ];
    render(<MatchTable matches={matches} />);
    expect(screen.getByText("BIG-1")).toBeTruthy();
    expect(screen.queryByText("SMALL-1")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /under \$100/i }));
    expect(screen.getByText("SMALL-1")).toBeTruthy();
  });

  test("a 500-match org paginates", () => {
    const matches = Array.from({ length: 500 }, (_, i) =>
      // Descending amounts so the component's amount-descending sort keeps file order.
      synthetic({ propertyId: `PROP-${String(i).padStart(3, "0")}`, amount: 1000 - i }),
    );
    render(<MatchTable matches={matches} />);
    expect(screen.getByText("PROP-000")).toBeTruthy();
    expect(screen.queryByText("PROP-499")).toBeNull();
    expect(screen.getAllByText(m => m.includes("Page 1 of 10")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: /next/i })[0]);
    expect(screen.queryByText("PROP-000")).toBeNull();
    expect(screen.getByText("PROP-050")).toBeTruthy();
  });

  test("reaching the last page moves focus off the now-disabled Next button", () => {
    const matches = Array.from({ length: 120 }, (_, i) =>
      synthetic({ propertyId: `PROP-${String(i).padStart(3, "0")}`, amount: 1000 - i }),
    );
    render(<MatchTable matches={matches} />);
    const next = screen.getAllByRole("button", { name: /next/i })[0];
    fireEvent.click(next);
    fireEvent.click(next); // lands on page 3 of 3; Next becomes disabled
    expect((next as HTMLButtonElement).disabled).toBe(true);
    const prev = screen.getAllByRole("button", { name: /previous/i })[0];
    expect(document.activeElement).toBe(prev);
  });

  test("with exactly 2 pages, focus survives both boundary steps", () => {
    const matches = Array.from({ length: 60 }, (_, i) =>
      synthetic({ propertyId: `PROP-${String(i).padStart(3, "0")}`, amount: 1000 - i }),
    );
    render(<MatchTable matches={matches} />);
    const next = screen.getAllByRole("button", { name: /next/i })[0] as HTMLButtonElement;
    const prev = screen.getAllByRole("button", { name: /previous/i })[0] as HTMLButtonElement;

    fireEvent.click(next); // → page 2 of 2: Next disables, focus must land on Previous
    expect(next.disabled).toBe(true);
    expect(document.activeElement).toBe(prev);

    fireEvent.click(prev); // → page 1 of 2: Previous disables, focus must land on Next
    expect(prev.disabled).toBe(true);
    expect(document.activeElement).toBe(next);
  });
});

test("stored rule sentences and the claim link render without em dashes", () => {
  const rule = "Exact name, but the name is short \u2014 possible match \u2014 verify yourself";
  const { container } = render(<MatchTable matches={[{ ...gratitude[0], rule }]} />);
  expect(container.textContent).toContain("Exact name, but the name is short; possible match: verify yourself");
  expect(container.textContent).toContain(
    "Official record and claim: search this property ID at claimit.ca.gov",
  );
  expect(container.textContent).not.toContain("\u2014");
});
