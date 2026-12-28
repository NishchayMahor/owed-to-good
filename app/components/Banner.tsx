import { INDEPENDENCE_TEXT, OFFICIAL_SITE } from "@/app/lib/format";

/** The independence notice. Shown at the top of every page, before anything else. */
export default function Banner() {
  return (
    <aside className="banner" role="note" aria-label="Independence notice">
      <p>
        <span>{INDEPENDENCE_TEXT}</span>{" "}
        <a href={OFFICIAL_SITE} rel="noopener">
          Official site: claimit.ca.gov
        </a>
      </p>
    </aside>
  );
}
