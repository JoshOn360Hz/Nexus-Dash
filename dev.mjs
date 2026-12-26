import { createServer } from "vite";
Object.assign(process.env, {
  HOST: "127.0.0.1",
  PORT: "4280",
  ORIGIN: "http://localhost:5173",
});
await import("./server.ts");
const vite = await createServer();
await vite.listen();
vite.printUrls();
