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
  "ID of an authorized signer: an officer or director who can sign the claim",
  "The property IDs below (the printable packet lists them all)",
];

export const TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: "Strong match",
  2: "Probable match: check the details",
  3: "Possible match: verify yourself",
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

/** A match's value as listed. Share counts are never turned into dollars. */
export function amountText(amount: number | null, shares: number | null): string {
  if (shares !== null) {
    const s = `${count(shares)} share${shares === 1 ? "" : "s"}`;
    return amount === null ? s : `${money(amount)} + ${s}`;
  }
  return amount === null ? "Value not listed" : money(amount);
}

/** The part of an organization's total that comes from Tier-3 matches, summed in cents. */
export function possibleDollars(matches: { tier: 1 | 2 | 3; amount: number | null }[]): number {
  const cents = matches.reduce((sum, m) => sum + (m.tier === 3 ? Math.round((m.amount ?? 0) * 100) : 0), 0);
  return cents / 100;
}

/** Follows a per-organization total that includes Tier-3 dollars. */
export const possibleNote = (dollars: number) =>
  `of which ${money(dollars)} is in possible matches to verify yourself`;

/**
 * A stored rule sentence with its em dashes punctuated for the site's house style. The words are
 * the matcher's own; only the punctuation changes.
 */
export const ruleText = (rule: string) =>
  rule.replace(/ \u2014 (?=verify yourself)/g, ": ").replace(/ \u2014 /g, "; ");

export const formatEin = (ein: string) => `${ein.slice(0, 2)}-${ein.slice(2)}`;

/** The 9 digits of an EIN typed with or without punctuation, or null when it isn't one. */
export function einDigits(query: string): string | null {
  const digits = query.replace(/\D/g, "");
  return digits.length === 9 && /^[\d\s-]+$/.test(query.trim()) ? digits : null;
}
