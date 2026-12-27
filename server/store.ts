import { DatabaseSync } from "node:sqlite";
import { defaults, type Config } from "../shared/contracts.ts";

export function createStore(filename: string) {
  const db = new DatabaseSync(filename);
  db.exec("CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY,json TEXT)");
  function get(id: string) {
    let row = db.prepare("SELECT json FROM settings WHERE id=?").get(id);
    if (row) return JSON.parse(String(row.json));
  }
  function put(id: string, data: unknown) {
    db.prepare("INSERT OR REPLACE INTO settings VALUES (?,?)").run(
      id,
      JSON.stringify(data),
    );
    return data;
  }
  const display = (id: string): Config =>
    get("d" + id) || put("d" + id, { ...defaults(), needsSetup: true });
  return {
    get,
    put,
    display,
    remove: (id: string) =>
      db.prepare("DELETE FROM settings WHERE id=?").run(id),
  };
}
