import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { databasePath } from "./databasePath.ts";

const path = databasePath + ".key";
let key: Buffer;
function getKey() {
  if (key) return key;
  if (databasePath === ":memory:") return (key = randomBytes(32));
  if (!existsSync(path))
    writeFileSync(path, randomBytes(32), { flag: "wx", mode: 0o600 });
  return (key = readFileSync(path));
}
export function seal(id: string, values: Record<string, string>) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  cipher.setAAD(Buffer.from(id));
  const body = Buffer.concat([
    cipher.update(JSON.stringify(values)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
export function unseal(id: string, data: string): Record<string, string> {
  const buf = Buffer.from(data, "base64"),
    cipher = createDecipheriv("aes-256-gcm", getKey(), buf.subarray(0, 12));
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([cipher.update(buf.subarray(28)), cipher.final()]).toString(),
  );
}
