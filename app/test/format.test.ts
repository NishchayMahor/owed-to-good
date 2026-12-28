import { expect, test } from "vitest";
import { amountText, possibleDollars } from "@/app/lib/format";

test("a $0 amount is shown as $0.00; only a missing one is not listed", () => {
  expect(amountText(0, null)).toBe("$0.00");
  expect(amountText(0, 2)).toBe("$0.00 + 2 shares");
  expect(amountText(null, null)).toBe("Value not listed");
  expect(amountText(null, 1)).toBe("1 share");
});

test("possibleDollars adds up Tier-3 amounts only, to the cent", () => {
  expect(
    possibleDollars([
      { tier: 1, amount: 100 },
      { tier: 3, amount: 0.1 },
      { tier: 3, amount: 0.2 },
      { tier: 3, amount: null },
    ]),
  ).toBe(0.3);
});
