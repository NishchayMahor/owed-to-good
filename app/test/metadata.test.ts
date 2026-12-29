import { join } from "node:path";
import { beforeAll, expect, test, vi } from "vitest";
import { metadata, viewport } from "@/app/layout";
import { metadata as methodology } from "@/app/methodology/page";
import { metadata as stats } from "@/app/stats/page";
import { generateMetadata as orgMetadata } from "@/app/org/[ein]/page";
import { generateMetadata as packetMetadata } from "@/app/org/[ein]/packet/page";

beforeAll(() => {
  vi.stubEnv("OTG_DATA_DIR", join(__dirname, "fixtures"));
});

const of = (ein: string) => ({ params: Promise.resolve({ ein }) });

test("the site metadata drives the social preview", () => {
  const description =
    "Free lookup: is the State of California holding unclaimed money for your nonprofit? Official records behind every match.";
  expect(metadata.description).toBe(description);
  expect(metadata.title).toEqual({
    default: "Owed to Good: unclaimed money for California nonprofits",
    template: "%s · Owed to Good",
  });
  expect(String(metadata.metadataBase)).toBe("https://owed-to-good.amplify.app/");
  expect(metadata.openGraph).toMatchObject({ type: "website", siteName: "Owed to Good" });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  expect(viewport.themeColor).toBe("#0e4a2f");
});

test("page titles leave the site name to the template, so it appears once", async () => {
  expect(stats.title).toBe("The numbers");
  expect(methodology.title).toBe("How we match");
  expect((await orgMetadata(of("010551364"))).title).not.toMatch(/Owed to Good/);
  expect((await orgMetadata(of("000000000"))).title).toBe("Organization not found");
  // The packet title never carried the site name; absolute keeps it that way.
  expect((await packetMetadata(of("010551364"))).title).toEqual({
    absolute: expect.stringMatching(/^Claim packet for (?!Owed)/),
  });
});
