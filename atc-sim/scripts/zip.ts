import { crc32, deflateRawSync } from "node:zlib";

export interface ZipEntry { name: string; data: Uint8Array }
/** A plain ZIP archive: deflated entries, UTF-8 names with forward slashes, no dates. The same content gives the same file. */
export function zip(entries: ZipEntry[]): Buffer {
  const body: Buffer[] = [], directory: Buffer[] = []; let offset = 0;
  for (const { name, data } of entries) {
    if (name.includes("\\") || name.startsWith("/")) throw new Error(`ZIP: ungültiger Name ${name}`);
    const path = Buffer.from(name, "utf8"), packed = deflateRawSync(data, { level: 9 }), common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); common.writeUInt16LE(0x800, 2); common.writeUInt16LE(8, 4); common.writeUInt16LE(0, 6); common.writeUInt16LE(0x21, 8);
    common.writeUInt32LE(crc32(data), 10); common.writeUInt32LE(packed.length, 14); common.writeUInt32LE(data.length, 18); common.writeUInt16LE(path.length, 22); common.writeUInt16LE(0, 24);
    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), common, path, packed]), rest = Buffer.alloc(14); rest.writeUInt32LE(offset, 10);
    directory.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00", "latin1"), common, rest, path])); body.push(local); offset += local.length;
  }
  const list = Buffer.concat(directory), end = Buffer.alloc(18); end.writeUInt16LE(entries.length, 4); end.writeUInt16LE(entries.length, 6); end.writeUInt32LE(list.length, 8); end.writeUInt32LE(offset, 12);
  return Buffer.concat([...body, list, Buffer.from("PK\x05\x06", "latin1"), end]);
}
