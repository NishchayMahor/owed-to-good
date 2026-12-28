"use client";

/** Shown when the root layout itself fails, so it brings its own document, styles and banner. */
import Banner from "@/app/components/Banner";
import "./globals.css";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong — Owed to Good</title>
        <Banner />
        <main className="error-state">
          <h1>Something went wrong</h1>
          <p>We could not load the data right now, try again shortly.</p>
          <button type="button" className="retry-button" onClick={() => retry()}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
