/** Shared copy and formatting. The verbatim strings here are binding product language. */

export const OFFICIAL_SITE = "https://claimit.ca.gov";

export const INDEPENDENCE_TEXT =
  "Owed to Good is independent and free. It is not affiliated with the State of California. " +
  "Claims are filed only at the official State Controller site. We never charge a fee, " +
  "never file claims, and never contact property owners.";

export const HOLDER_LIKE_CAPTION =
  "This name also appears as a business that holds unclaimed funds for others, so some or all " +
  "of this money may not belong to a nonprofit. Excluded from our totals.";

/** What an org needs in hand before filing. From the design spec. */
export const DOCUMENTS_CHECKLIST = [
  "The organization’s IRS EIN letter (or other proof of its EIN)",
  "Proof of the organization’s address",
  "ID of an authorized signer — an officer or director who can sign the claim",
  "The property IDs below (the printable packet lists them all)",
];

export const TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: "Strong match",
  2: "Probable match — check the details",
  3: "Possible match — verify yourself",
};

const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const plain = new Intl.NumberFormat("en-US");

export const money = (n: number) => cents.format(n);
/** Rounded to whole dollars, for headline figures. */
export const money0 = (n: number) => whole.format(n);
export const count = (n: number) => plain.format(n);

export const formatEin = (ein: string) => `${ein.slice(0, 2)}-${ein.slice(2)}`;

/** The 9 digits of an EIN typed with or without punctuation, or null when it isn't one. */
export function einDigits(query: string): string | null {
  const digits = query.replace(/\D/g, "");
  return digits.length === 9 && /^[\d\s-]+$/.test(query.trim()) ? digits : null;
}
