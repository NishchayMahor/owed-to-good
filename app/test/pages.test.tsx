// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { join } from "node:path";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import PacketPage from "@/app/org/[ein]/packet/page";
import OrgPage from "@/app/org/[ein]/page";
import StatsPage from "@/app/stats/page";

beforeAll(() => {
  vi.stubEnv("OTG_DATA_DIR", join(__dirname, "fixtures"));
});
afterEach(cleanup);

const of = (ein: string) => ({ params: Promise.resolve({ ein }) });

// OPERATION GRATITUDE has Tier-3 matches; TECH COAST ANGELS has a single Tier-1 match.
test.each([
  ["org page", OrgPage],
  ["claim packet", PacketPage],
])("the %s says how much of the bold total is still unverified", async (_, Page) => {
  const mixed = render(await Page(of("200103575")));
  expect(mixed.container.textContent).toMatch(
    /of which \$[\d,]+\.\d\d is in possible matches to verify yourself/,
  );
  cleanup();
  const strong = render(await Page(of("010551364")));
  expect(strong.container.textContent).not.toMatch(/of which/);
});

test("the stats page says what per-organization totals include", async () => {
  const { container } = render(await StatsPage());
  expect(container.textContent).not.toMatch(/one solid figure/);
  expect(container.textContent).toMatch(/per-organization totals.*include “verify yourself” amounts/i);
  expect(container.textContent).toMatch(/headline figure counts only strong and probable matches/i);
});

test.each(["Top cities", "By kind of nonprofit"])("the %s bars say they include unverified dollars", async (heading) => {
  const { getByRole } = render(await StatsPage());
  expect(getByRole("heading", { name: heading }).parentElement?.textContent).toContain(
    "These totals include possible matches that still need verification.",
  );
});

test("the claim packet warns that the official record may list co-owners", async () => {
  const { container } = render(await PacketPage(of("010551364")));
  expect(container.textContent).toContain(
    "The official record may list co-owners. Bring documents for your organization’s authorized signer; " +
      "the State Controller’s site shows the full record when you file.",
  );
});

test("the packet table scrolls inside its own box on narrow screens", async () => {
  const { getByRole } = render(await PacketPage(of("010551364")));
  const box = getByRole("region", { name: "Matched properties table" });
  expect(box.className).toBe("table-scroll");
  expect(box.querySelector("table.packet-table")).not.toBeNull();
});

test.each([
  ["org page", () => OrgPage(of("200103575"))],
  ["claim packet", () => PacketPage(of("200103575"))],
  ["stats page", () => StatsPage()],
])("the %s renders no em dashes", async (_, page) => {
  const { container } = render(await page());
  expect(container.textContent).not.toContain("\u2014");
});
