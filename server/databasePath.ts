import { resolve } from "node:path";
const db = process.env.DB || "nexus.sqlite";
export const databasePath =
  process.env.NEXUS_ROOT && db !== ":memory:"
    ? resolve(process.env.NEXUS_ROOT, db)
    : db;
