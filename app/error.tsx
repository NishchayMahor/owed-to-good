"use client";

/**
 * Shown when a page cannot read its data. It sits inside the root layout, which already has the
 * banner; globals.css shows only the first of the two.
 */
import Banner from "@/app/components/Banner";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <>
      <Banner />
      <section className="error-state">
        <h1>Something went wrong</h1>
        <p>We could not load the data right now, try again shortly.</p>
        <button type="button" className="retry-button" onClick={() => retry()}>
          Try again
        </button>
      </section>
    </>
  );
}
