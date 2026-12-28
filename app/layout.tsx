import type { Metadata } from "next";
import Link from "next/link";
import Banner from "@/app/components/Banner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Owed to Good — unclaimed money for California nonprofits",
  description:
    "A free, independent index matching California nonprofits to unclaimed property held by the State Controller. Every match shows its evidence and links the official claim site.",
};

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
