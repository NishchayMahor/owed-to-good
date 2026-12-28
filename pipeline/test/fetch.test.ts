import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { downloadScoZips, streamScoRecords } from "../src/fetch";
import { parseScoCsv } from "../src/parse";

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

async function collect<T>(records: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const record of records) out.push(record);
  return out;
}

let tmp: string;
let header: string;

beforeAll(async () => {
  tmp = await mkdtemp(join(tmpdir(), "otg-fetch-"));
  header = (await readFile(fixture("sco-sample.csv"), "utf8")).split("\n")[0] + "\n";
});

afterAll(() => rm(tmp, { recursive: true, force: true }));

/** Builds a zip holding the given files, in order. A null value copies the fixture of that name. */
async function makeZip(files: Record<string, string | null>): Promise<string> {
  const dir = await mkdtemp(join(tmp, "zip-"));
  for (const [name, content] of Object.entries(files)) {
    if (content === null) await copyFile(fixture(name), join(dir, name));
    else await writeFile(join(dir, name), content);
  }
  execFileSync("zip", ["-q", "test.zip", ...Object.keys(files)], { cwd: dir });
  return join(dir, "test.zip");
}

describe("streamScoRecords", () => {
  it("streams the same records as a direct parse, across entries and zips, ignoring non-CSV entries", async () => {
    const direct = await collect(parseScoCsv(createReadStream(fixture("sco-sample.csv"))));
    const first = await makeZip({ "sco-sample.csv": null, "README.txt": "not data" });
    const second = await makeZip({ "sco-sample.csv": null });

    expect(direct).toHaveLength(10);
    expect(await collect(streamScoRecords([first, second]))).toEqual([...direct, ...direct]);
  });

  it("throws for a zip with no CSV entries", async () => {
    const zip = await makeZip({ "README.txt": "not data" });

    await expect(collect(streamScoRecords([zip]))).rejects.toThrow(/no CSV entries/);
  });

  it.each([
    ["an empty file", () => ""],
    ["a header only", () => header],
  ])("throws for a CSV with %s", async (_, content) => {
    const zip = await makeZip({ "sco-sample.csv": null, "bad.csv": content() });

    await expect(collect(streamScoRecords([zip]))).rejects.toThrow(/bad\.csv.*zero records/);
  });

  it("throws at the end of a file that had rejects, after reporting each one", async () => {
    const zip = await makeZip({ "malformed-rows.csv": null, "sco-sample.csv": null });
    const rejected: string[] = [];
    const ids: string[] = [];
    const run = async () => {
      const options = { onReject: (row: number, file: string) => rejected.push(`${file}:${row}`) };
      for await (const record of streamScoRecords([zip], options)) ids.push(record.propertyId);
    };

    await expect(run()).rejects.toThrow(/malformed-rows\.csv.*4 rejected rows/);
    expect(ids).toEqual(["1", "2", "4", "7"]);
    expect(rejected).toHaveLength(4);
    expect(rejected.every((r) => r.startsWith("malformed-rows.csv:"))).toBe(true);
  });

  it("carries on past rejects when allowRejects is set", async () => {
    const zip = await makeZip({ "malformed-rows.csv": null, "sco-sample.csv": null });

    expect(await collect(streamScoRecords([zip], { allowRejects: true }))).toHaveLength(14);
  });

  it("still throws for zero records when allowRejects is set", async () => {
    const zip = await makeZip({ "bad.csv": `${header}"1","unclosed\n` });

    await expect(collect(streamScoRecords([zip], { allowRejects: true }))).rejects.toThrow(/zero records/);
  });
});

describe("downloadScoZips", () => {
  const BASE = "https://claimit.ca.gov/upd-property-records/";
  const NAMES = ["04_From_500_To_Beyond.zip", "03_From_100_To_Below_500.zip"];
  const LAST_MODIFIED = "Thu, 24 Dec 2026 08:00:00 GMT";
  const fakeFetch: typeof fetch = async (url) =>
    new Response(`body of ${url}`, { headers: { "last-modified": LAST_MODIFIED } });

  it("saves both zips and records sha256, Last-Modified and size in manifest.json", async () => {
    const dest = join(tmp, "download", "nested");

    const paths = await downloadScoZips(dest, { fetchImpl: fakeFetch });

    expect(paths).toEqual(NAMES.map((name) => join(dest, name)));
    expect(await readFile(paths[0], "utf8")).toBe(`body of ${BASE}${NAMES[0]}`);
    expect(JSON.parse(await readFile(join(dest, "manifest.json"), "utf8"))).toEqual({
      files: NAMES.map((name) => ({
        file: name,
        url: BASE + name,
        sha256: createHash("sha256").update(`body of ${BASE}${name}`).digest("hex"),
        lastModified: LAST_MODIFIED,
        bytes: `body of ${BASE}${name}`.length,
      })),
    });
  });

  it("records a missing Last-Modified as null", async () => {
    const dest = join(tmp, "download-undated");

    await downloadScoZips(dest, { fetchImpl: async () => new Response("x") });

    const manifest = JSON.parse(await readFile(join(dest, "manifest.json"), "utf8"));
    expect(manifest.files[0].lastModified).toBeNull();
  });

  it.each([
    ["an HTTP error", () => new Response("gone", { status: 404 }), /HTTP 404/],
    ["a short body", () => new Response("abc", { headers: { "content-length": "10" } }), /3 of 10 bytes/],
  ])("throws on %s and leaves an earlier download untouched", async (_, badResponse, message) => {
    const dest = await mkdtemp(join(tmp, "rerun-"));
    await downloadScoZips(dest, { fetchImpl: fakeFetch });
    const before = await readFile(join(dest, "manifest.json"), "utf8");
    const failsOnSecond: typeof fetch = async (url) =>
      String(url).endsWith(NAMES[0]) ? new Response("newer") : badResponse();

    await expect(downloadScoZips(dest, { fetchImpl: failsOnSecond })).rejects.toThrow(message);

    expect(await readFile(join(dest, NAMES[0]), "utf8")).toBe(`body of ${BASE}${NAMES[0]}`);
    expect(await readFile(join(dest, "manifest.json"), "utf8")).toBe(before);
    expect((await readdir(dest)).filter((name) => !name.endsWith(".part")).sort()).toEqual(
      [...NAMES, "manifest.json"].sort(),
    );
  });
});
