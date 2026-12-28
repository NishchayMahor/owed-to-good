// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { toOrgIndex } from "@/app/lib/data";
import { HOLDER_LIKE_CAPTION } from "@/app/lib/format";
import Search from "@/app/components/Search";

const orgs = JSON.parse(readFileSync(join(__dirname, "fixtures", "orgs.json"), "utf8"));
const index = toOrgIndex(orgs);

afterEach(cleanup);

function type(value: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
}

describe("Search", () => {
  test("finds orgs by a name fragment, case-insensitively", () => {
    render(<Search index={index} />);
    type("gratitude");
    const link = screen.getByRole("link", { name: /OPERATION GRATITUDE INC/ });
    expect(link.getAttribute("href")).toBe("/org/200103575");
  });

  test("finds an org by exact EIN, with or without the dash", () => {
    render(<Search index={index} />);
    type("20-0103575");
    expect(screen.getByRole("link", { name: /OPERATION GRATITUDE INC/ })).toBeTruthy();
    type("200103575");
    expect(screen.getByRole("link", { name: /OPERATION GRATITUDE INC/ })).toBeTruthy();
  });

  test("a partial EIN is not an exact match", () => {
    render(<Search index={index} />);
    type("2001035");
    expect(screen.queryByRole("link", { name: /OPERATION GRATITUDE INC/ })).toBeNull();
  });

  test("empty state points at the official site", () => {
    render(<Search index={index} />);
    type("zzzz no such charity");
    const official = screen.getByRole("link", { name: /official/i });
    expect(official.getAttribute("href")).toContain("https://claimit.ca.gov");
  });

  test("holder-like orgs stay searchable and carry the caution verbatim", () => {
    render(<Search index={index} />);
    type("trust for public land");
    expect(screen.getByRole("link", { name: /TRUST FOR PUBLIC LAND/ })).toBeTruthy();
    expect(screen.getByText(HOLDER_LIKE_CAPTION)).toBeTruthy();
  });

  test("shows a loading state while the index fetches", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})), // never settles
    );
    try {
      render(<Search />);
      type("gratitude");
      expect(screen.getByRole("status").textContent).toMatch(/loading/i);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
