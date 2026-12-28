/** Downloads the California SCO bulk zips and streams their records. */
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { openPromise } from "yauzl";
import { parseScoCsv } from "./parse";
import type { ScoRecord } from "./types";

const SCO_URLS = [
  "https://claimit.ca.gov/upd-property-records/04_From_500_To_Beyond.zip",
  "https://claimit.ca.gov/upd-property-records/03_From_100_To_Below_500.zip",
];

export type StreamOptions = {
  onReject?: (rowNumber: number, file: string) => void;
  /** Carry on past a file with rejected rows instead of throwing when it ends. */
  allowRejects?: boolean;
};

/**
 * Yields the records of every CSV entry of each zip, in archive order.
 *
 * Throws if a zip has no CSV entries, if a CSV yields no records, or (unless `allowRejects`) if a
 * CSV had rejected rows, since one reject can hide many swallowed rows. The last two are only known
 * at the end of a file, after its good records have been yielded, so discard all output on a throw.
 */
export async function* streamScoRecords(zipPaths: string[], options: StreamOptions = {}): AsyncIterable<ScoRecord> {
  for (const zipPath of zipPaths) {
    const zip = await openPromise(zipPath, { autoClose: false });
    try {
      let csvEntries = 0;
      for await (const entry of zip.eachEntry()) {
        const file = entry.fileName;
        if (!/\.csv$/i.test(file)) continue;
        csvEntries++;

        let records = 0;
        let rejects = 0;
        const onReject = (rowNumber: number) => {
          rejects++;
          options.onReject?.(rowNumber, file);
        };
        for await (const record of parseScoCsv(await zip.openReadStreamPromise(entry), { onReject })) {
          records++;
          yield record;
        }
        if (records === 0) throw new Error(`${zipPath}: ${file} yielded zero records (${rejects} rejected rows)`);
        if (rejects > 0 && !options.allowRejects) {
          throw new Error(`${zipPath}: ${file} had ${rejects} rejected rows`);
        }
      }
      if (csvEntries === 0) throw new Error(`${zipPath}: no CSV entries`);
    } finally {
      zip.close();
    }
  }
}

/**
 * Downloads both zips into `dest`, records them in `dest/manifest.json` and returns their paths.
 * Nothing already in `dest` is replaced unless both downloads succeed.
 */
export async function downloadScoZips(dest: string, options: { fetchImpl?: typeof fetch } = {}): Promise<string[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  await mkdir(dest, { recursive: true });

  const files = [];
  for (const url of SCO_URLS) {
    const file = url.slice(url.lastIndexOf("/") + 1);
    const response = await fetchImpl(url);
    if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`);

    const hash = createHash("sha256");
    let bytes = 0;
    await pipeline(
      // The DOM and Node typings of ReadableStream disagree; at runtime this is Node's.
      Readable.fromWeb(response.body as import("node:stream/web").ReadableStream),
      async function* (chunks: AsyncIterable<Buffer>) {
        for await (const chunk of chunks) {
          hash.update(chunk);
          bytes += chunk.length;
          yield chunk;
        }
      },
      createWriteStream(join(dest, `${file}.part`)),
    );
    const expected = response.headers.get("content-length");
    if (expected !== null && Number(expected) !== bytes) {
      throw new Error(`${url}: got ${bytes} of ${expected} bytes`);
    }
    files.push({ file, url, sha256: hash.digest("hex"), lastModified: response.headers.get("last-modified"), bytes });
  }

  const paths = files.map(({ file }) => join(dest, file));
  for (const path of paths) await rename(`${path}.part`, path);
  await writeFile(join(dest, "manifest.json"), JSON.stringify({ files }, null, 2) + "\n");
  return paths;
}
