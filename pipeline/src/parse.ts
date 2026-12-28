/**
 * Streaming parsers for the two source files.
 *
 * Both take a Node Readable of UTF-8 CSV with a header row and return an
 * AsyncIterable of records, reading the source only as fast as it is consumed.
 *
 * Rejects: a malformed row (broken quoting, or a field count different from the
 * header's) is skipped and reported through `options.onReject(rowNumber)`, where
 * rowNumber counts CSV records from 1 (the header), ignoring empty lines. To
 * count rejects, count the calls. An unclosed quote makes the rest of the file
 * one record, so it is reported as a single reject.
 *
 * Iteration throws only if the stream fails or the header lacks a needed column.
 */
import { finished, Readable } from "node:stream";
import Papa from "papaparse";
import type { EoOrg, ScoRecord } from "./types";

export type ParseOptions = { onReject?: (rowNumber: number) => void };

const SCO_COLUMNS = [
  "PROPERTY_ID",
  "PROPERTY_TYPE",
  "SHARES_REPORTED",
  "OWNER_NAME",
  "OWNER_STREET_1",
  "OWNER_STREET_2",
  "OWNER_STREET_3",
  "OWNER_CITY",
  "OWNER_ZIP",
  "CURRENT_CASH_BALANCE",
  "HOLDER_NAME",
] as const;

const EO_COLUMNS = ["EIN", "NAME", "CITY", "ZIP", "NTEE_CD", "SUBSECTION"] as const;

export async function* parseScoCsv(stream: Readable, options?: ParseOptions): AsyncIterable<ScoRecord> {
  for await (const row of parseRows(stream, SCO_COLUMNS, options)) {
    const street = [row.OWNER_STREET_1, row.OWNER_STREET_2, row.OWNER_STREET_3].filter(Boolean);
    yield {
      propertyId: row.PROPERTY_ID,
      ownerName: row.OWNER_NAME,
      ownerAddress: street.join(", ") || null,
      city: row.OWNER_CITY || null,
      zip5: zip5(row.OWNER_ZIP),
      amount: toNumber(row.CURRENT_CASH_BALANCE),
      shares: toNumber(row.SHARES_REPORTED) || null,
      propertyType: row.PROPERTY_TYPE,
      holderName: row.HOLDER_NAME,
    };
  }
}

export async function* parseEoBmfCsv(stream: Readable, options?: ParseOptions): AsyncIterable<EoOrg> {
  for await (const row of parseRows(stream, EO_COLUMNS, options)) {
    yield {
      ein: row.EIN,
      name: row.NAME,
      city: row.CITY,
      zip5: zip5(row.ZIP) ?? "",
      ntee: row.NTEE_CD || null,
      subsection: row.SUBSECTION,
    };
  }
}

function zip5(value: string): string | null {
  return /^\d{5}/.exec(value)?.[0] ?? null;
}

function toNumber(value: string): number | null {
  const n = Number(value);
  return value !== "" && Number.isFinite(n) ? n : null;
}

/** Decodes across chunk boundaries, so multi-byte characters are never split, and drops a leading BOM. */
async function* decodeUtf8(stream: Readable): AsyncIterable<string> {
  stream.setEncoding("utf8");
  let atStart = true;
  for await (const chunk of stream) {
    const text: string = atStart ? chunk.replace(/^\uFEFF/, "") : chunk;
    // An empty chunk does not count: the BOM may still be on its way.
    atStart &&= chunk === "";
    yield text;
  }
}

/** Yields each well-formed data row as an object holding the trimmed values of `columns`. */
async function* parseRows<C extends string>(
  stream: Readable,
  columns: readonly C[],
  options: ParseOptions = {},
): AsyncIterable<Record<C, string>> {
  const queue: Record<C, string>[] = [];
  let header: string[] | undefined;
  let rowNumber = 0;
  let done = false;
  let failure: Error | undefined;
  let wake = () => {};

  const fail = (error: Error) => {
    failure ??= error;
    text.pause();
    wake();
  };

  const text = Readable.from(decodeUtf8(stream));
  const stopWatching = finished(text, (error) => {
    if (error) fail(error);
  });

  Papa.parse<string[]>(text, {
    delimiter: ",",
    // Fixed rather than guessed from the first chunk; the "\r" of a CRLF file is trimmed off below.
    newline: "\n",
    skipEmptyLines: true,
    step: ({ data, errors }, parser) => {
      rowNumber++;
      if (!header) {
        header = data.map((name) => name.trim());
        const missing = columns.filter((column) => !header!.includes(column));
        if (missing.length > 0) {
          parser.abort();
          fail(new Error(`CSV header is missing columns: ${missing.join(", ")}`));
        }
        return;
      }
      if (errors.length > 0 || data.length !== header.length) {
        options.onReject?.(rowNumber);
        return;
      }
      const row = {} as Record<C, string>;
      for (const column of columns) row[column] = data[header.indexOf(column)].trim();
      queue.push(row);
      // Read no further until the consumer has taken these.
      text.pause();
      wake();
    },
    complete: () => {
      done = true;
      wake();
    },
    error: fail,
  });

  try {
    while (true) {
      // Index instead of shift(): one chunk can hold thousands of rows.
      for (let i = 0; i < queue.length; i++) yield queue[i];
      queue.length = 0;
      if (failure) throw failure;
      if (done) return;
      await new Promise<void>((resolve) => {
        wake = resolve;
        text.resume();
      });
    }
  } finally {
    stopWatching();
    text.destroy();
    stream.destroy();
  }
}
