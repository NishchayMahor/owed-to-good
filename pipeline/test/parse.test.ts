import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { parseEoBmfCsv, parseScoCsv } from "../src/parse";

const fixture = (name: string) => createReadStream(new URL(`../fixtures/${name}`, import.meta.url));

async function collect<T>(records: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const record of records) out.push(record);
  return out;
}

const SCO_HEADER =
  "PROPERTY_ID,PROPERTY_TYPE,SHARES_REPORTED,OWNER_NAME,OWNER_STREET_1,OWNER_STREET_2,OWNER_STREET_3," +
  "OWNER_CITY,OWNER_ZIP,CURRENT_CASH_BALANCE,HOLDER_NAME";

describe("parseScoCsv", () => {
  it("parses the real sample rows", async () => {
    const rejected: number[] = [];
    const records = await collect(parseScoCsv(fixture("sco-sample.csv"), { onReject: (row) => rejected.push(row) }));
    const byId = new Map(records.map((r) => [r.propertyId, r]));

    expect(records).toHaveLength(10);
    expect(rejected).toEqual([]);
    expect(byId.get("12156469")).toEqual({
      propertyId: "12156469",
      ownerName: "HEALTHWEST FOUNDATION",
      ownerAddress: "UNIHEALTH AMERICA, 4100 W ALAMEDA AVE",
      city: "BURBANK",
      zip5: "91501",
      amount: 4055.98,
      shares: null,
      propertyType: "79: Non Standard NAUPA Code for - Refunds",
      holderName: "TRUCK INSURANCE EXCHANGE",
    });
    expect(byId.get("15727641")).toMatchObject({ ownerAddress: null, city: null, zip5: null });
    expect(byId.get("19004775")).toMatchObject({ shares: 44.353, amount: 589.33 });
  });

  it("maps empty or unparseable numbers to null and keeps only a 5-digit zip", async () => {
    const csv = `${SCO_HEADER}\n1,T,,A,,,,,91501-1234,,H\n2,T,x,B,,,,,123,N/A,H\n3,T,0,C,,,,,,0.00,H\n`;
    const records = await collect(parseScoCsv(Readable.from([csv])));

    expect(records.map((r) => [r.shares, r.amount, r.zip5])).toEqual([
      [null, null, "91501"],
      [null, null, null],
      [null, 0, null],
    ]);
  });

  it("counts malformed rows as rejects and parses the rest, BOM included", async () => {
    const rejected: number[] = [];
    const records = await collect(
      parseScoCsv(fixture("malformed-rows.csv"), { onReject: (row) => rejected.push(row) }),
    );

    expect(records.map((r) => r.propertyId)).toEqual(["1", "2", "4", "7"]);
    expect(records[1]).toMatchObject({
      ownerName: "COMMA TEST FOUNDATION, INC",
      ownerAddress: "1 MAIN ST, SUITE 2",
    });
    expect(records[2].ownerName).toBe('THE "QUOTED" TEST CLUB');
    expect(records[3].ownerAddress).toBe("LINE ONE\r\nLINE TWO");
    // record numbers, header = 1
    expect(rejected).toEqual([4, 6, 7, 9]);
  });

  it("gives the same result however the bytes are chunked", async () => {
    const bytes = Buffer.from(
      `\uFEFF${SCO_HEADER}\r\n1,T,0,"PEÑA, ""SOCIETY""",,,,SAN JOSÉ,95136,1.50,"H"\r\nbad\r\n2,T,0,B,,,,,,2,H\r\n`,
    );
    const oneByteChunks = Array.from(bytes, (byte) => Buffer.from([byte]));
    const parse = async (chunks: Buffer[]) => {
      const rejected: number[] = [];
      const records = await collect(parseScoCsv(Readable.from(chunks), { onReject: (row) => rejected.push(row) }));
      return { records, rejected };
    };
    const whole = await parse([bytes]);

    expect(whole.records.map((r) => [r.ownerName, r.city, r.holderName])).toEqual([
      ['PEÑA, "SOCIETY"', "SAN JOSÉ", "H"],
      ["B", null, "H"],
    ]);
    expect(whole.rejected).toEqual([3]);
    expect(await parse(oneByteChunks)).toEqual(whole);
  });

  it("throws on a file without the expected columns", async () => {
    await expect(collect(parseScoCsv(Readable.from(["a,b\n1,2\n"])))).rejects.toThrow(/PROPERTY_ID/);
  });

  it("surfaces stream errors instead of hanging", async () => {
    const stream = new Readable({
      read() {
        this.destroy(new Error("disk gone"));
      },
    });

    await expect(collect(parseScoCsv(stream))).rejects.toThrow("disk gone");
  });

  it("stops reading while the consumer is busy and closes the stream on early exit", async () => {
    let pushed = 0;
    const stream = new Readable({
      highWaterMark: 1,
      read() {
        pushed++;
        if (pushed === 1) this.push(`${SCO_HEADER}\n`);
        else this.push(pushed > 1000 ? null : `${pushed},T,0,A,,,,,,1,H\n`);
      },
    });

    for await (const record of parseScoCsv(stream)) {
      expect(record.ownerName).toBe("A");
      await new Promise((resolve) => setTimeout(resolve, 50));
      break;
    }

    expect(pushed).toBeLessThan(100);
    expect(stream.destroyed).toBe(true);
  });
});

describe("parseEoBmfCsv", () => {
  it("parses the real sample rows", async () => {
    const rejected: number[] = [];
    const orgs = await collect(parseEoBmfCsv(fixture("eobmf-sample.csv"), { onReject: (row) => rejected.push(row) }));
    const byEin = new Map(orgs.map((o) => [o.ein, o]));

    expect(orgs).toHaveLength(10);
    expect(rejected).toEqual([]);
    expect(byEin.get("010104976")).toEqual({
      ein: "010104976",
      name: "SAINT ANDREW CHURCH",
      city: "LOS ALAMITOS",
      zip5: "90720",
      ntee: "X21Z",
      subsection: "03",
    });
    expect(byEin.get("002296179")).toMatchObject({ ntee: null, zip5: "92105" });
  });
});
