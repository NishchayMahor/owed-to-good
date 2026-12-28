import Link from "next/link";
import { OFFICIAL_SITE } from "@/app/lib/format";

/** Any unknown address or EIN. The root layout supplies the banner, header and footer. */
export default function NotFound() {
  return (
    <section className="error-state">
      <h1>We can’t find that page</h1>
      <p>
        If you followed a link to an organization, its EIN may be mistyped. Search by name or EIN on
        the home page, or check the record directly at{" "}
        <a href={OFFICIAL_SITE} rel="noopener">
          claimit.ca.gov
        </a>
        .
      </p>
      <p>
        <Link href="/">← Back to search</Link>
      </p>
    </section>
  );
}
