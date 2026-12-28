/**
 * Name and ZIP normalization for matching SCO owners to IRS organizations.
 *
 * Trailing legal-form tokens are always removed. Type-bearing suffixes are removed only when at
 * least MIN_TOKENS_AFTER_TYPE tokens remain, and are reported so the matcher can veto two names
 * that agree only because of the removal ("... TITLE CO" vs "... TITLE ASSOCIATION").
 */

const LEGAL_SUFFIXES = new Set(["INC", "INCORPORATED", "LLC", "LTD"]);
const TYPE_SUFFIXES = new Set(["CO", "CORP", "CORPORATION", "ASSN", "ASSOCIATION"]);
const MIN_TOKENS_AFTER_TYPE = 3;

export function normalizeName(raw: string): { norm: string; strippedTypes: string[] } {
  const tokens = raw
    .toUpperCase()
    // Apostrophes are deleted, not spaced, so "MARY'S" stays one word.
    .replace(/['\u2019]/g, "")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  if (tokens[0] === "THE") tokens.shift();

  const strippedTypes: string[] = [];
  while (tokens.length > 0) {
    const last = tokens[tokens.length - 1];
    if (TYPE_SUFFIXES.has(last) && tokens.length > MIN_TOKENS_AFTER_TYPE) strippedTypes.unshift(last);
    else if (!LEGAL_SUFFIXES.has(last)) break;
    tokens.pop();
  }
  return { norm: tokens.join(" "), strippedTypes };
}

export function normName(raw: string): string {
  return normalizeName(raw).norm;
}

/** The leading 5 digits, or null. */
export function normalizeZip(raw: string | null): string | null {
  return /^\s*(\d{5})/.exec(raw ?? "")?.[1] ?? null;
}
