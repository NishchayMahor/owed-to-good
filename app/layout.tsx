import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Banner from "@/app/components/Banner";
import "./globals.css";

const description =
  "Free lookup: is the State of California holding unclaimed money for your nonprofit? Official records behind every match.";

export const metadata: Metadata = {
  // Social previews need absolute image URLs.
  metadataBase: new URL("https://owed-to-good.amplify.app"),
  title: {
    default: "Owed to Good — unclaimed money for California nonprofits",
    template: "%s — Owed to Good",
  },
  description,
  openGraph: { type: "website", siteName: "Owed to Good", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0e4a2f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Banner />
        <header className="site-header">
          <Link className="brand" href="/">
            Owed <span className="brand-to">to</span> Good
          </Link>
          <nav aria-label="Site">
            <Link href="/">Search</Link>
            <Link href="/stats">The numbers</Link>
            <Link href="/methodology">How we match</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <p>
            California only. Built from the State Controller’s public unclaimed-property files and
            the IRS exempt-organization list. No accounts, no tracking, no fees — ever.
          </p>
          <p>
            Not legal advice. Claims are filed only at{" "}
            <a href="https://claimit.ca.gov" rel="noopener">
              claimit.ca.gov
            </a>
            , the State Controller’s official site.
          </p>
        </footer>
      </body>
    </html>
  );
}
