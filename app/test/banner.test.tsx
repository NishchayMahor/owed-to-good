// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import Banner from "@/app/components/Banner";

afterEach(cleanup);

test("the banner carries the independence text verbatim", () => {
  render(<Banner />);
  expect(
    screen.getByText(
      "Owed to Good is independent and free. It is not affiliated with the State of California. " +
        "Claims are filed only at the official State Controller site. We never charge a fee, " +
        "never file claims, and never contact property owners.",
    ),
  ).toBeTruthy();
});
