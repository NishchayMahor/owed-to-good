// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import RootLayout from "@/app/layout";
import { INDEPENDENCE_TEXT } from "@/app/lib/format";
import NotFound from "@/app/not-found";

test("the 404 page sits in the site layout, with the banner and a way back to search", () => {
  const html = renderToStaticMarkup(
    <RootLayout params={Promise.resolve({})}>
      <NotFound />
    </RootLayout>,
  );
  const page = new DOMParser().parseFromString(html, "text/html");
  expect(page.querySelector(".banner")?.textContent).toContain(INDEPENDENCE_TEXT);
  const main = page.querySelector("main")!;
  expect(main.querySelector("h1")?.textContent).toBe("We can’t find that page");
  expect(main.textContent).toContain("its EIN may be mistyped");
  expect(main.querySelector('a[href="/"]')?.textContent).toBe("← Back to search");
  expect(main.querySelector('a[href="https://claimit.ca.gov"]')).not.toBeNull();
  expect(main.textContent).not.toContain("\u2014");
});
