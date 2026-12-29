// follows: simple
// This reader opens a ZIP in memory, reads its directory at the end and checks each file against both stored checksums.
import { crc32, inflateRawSync } from 'node:zlib';
export function unzip(bytes) {
  let end = bytes.length - 22; while (end >= 0 && bytes.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('this file is not a ZIP');
  const files = {}; let at = bytes.readUInt32LE(end + 16);
  for (let i = bytes.readUInt16LE(end + 10); i > 0; i--) {
    const how = bytes.readUInt16LE(at + 10), size = bytes.readUInt32LE(at + 20), n = bytes.readUInt16LE(at + 28), more = bytes.readUInt16LE(at + 30),
      note = bytes.readUInt16LE(at + 32), from = bytes.readUInt32LE(at + 42);
    const start = from + 30 + bytes.readUInt16LE(from + 26) + bytes.readUInt16LE(from + 28), data = bytes.subarray(start, start + size);
    const name = bytes.toString('utf8', at + 46, at + 46 + n), file = how === 8 ? inflateRawSync(data) : data, sum = crc32(file);
    // The sum stands in the list, and once more before the bytes.
    if (bytes.readUInt32LE(at + 16) !== sum || bytes.readUInt32LE(from + 14) !== sum) throw new Error(`the sum of « ${name} » is wrong, so no program opens this file`);
    files[name] = file; at += 46 + n + more + note;
  }
  return files;
}
