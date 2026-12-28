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
    /of which \$[\d,]+\.\d\d is in possible matches — verify yourself/,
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
