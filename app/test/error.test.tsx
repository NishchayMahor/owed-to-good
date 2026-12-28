// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";
import { INDEPENDENCE_TEXT } from "@/app/lib/format";

afterEach(cleanup);

const MESSAGE = /we could not load the data right now, try again shortly/i;

test("the error page carries the banner, a plain message and a retry button", () => {
  const retry = vi.fn();
  render(<ErrorPage retry={retry} />);
  expect(screen.getByText(INDEPENDENCE_TEXT)).toBeTruthy();
  expect(screen.getByText(MESSAGE)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /try again/i }));
  expect(retry).toHaveBeenCalledOnce();
});

test("the global error page is a whole document with the banner and a retry button", () => {
  const html = renderToStaticMarkup(<GlobalError retry={() => {}} />);
  expect(html).toContain("<html");
  expect(html).toContain("<body");
  expect(html).toContain(INDEPENDENCE_TEXT);
  expect(html).toMatch(MESSAGE);
  expect(html).toContain("Try again");
});
