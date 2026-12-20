import { createServer } from "node:http";
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SopChain } from "./chain.mjs";

const statePath = join(process.cwd(), "data", "sop-chain-state.json");
async function loadChain() {
  try {
    return SopChain.fromState(JSON.parse(await readFile(statePath, "utf8")));
  } catch (error) {
    if (error.code === "ENOENT") return new SopChain();
    throw error;
  }
}
let chain = await loadChain();
let persistenceQueue = Promise.resolve();
function persistChain() {
  persistenceQueue = persistenceQueue.then(async () => {
    const { mkdir } = await import("node:fs/promises");
    const directory = join(process.cwd(), "data");
    await mkdir(directory, { recursive: true });
    const temporary = statePath + ".tmp";
    await writeFile(temporary, JSON.stringify(chain.exportState()), { mode: 0o600 });
    await rename(temporary, statePath);
  });
  return persistenceQueue;
}
const host = "127.0.0.1";
const port = Number(process.env.PORT ?? 8787);
const adminToken = process.env.SOP_ADMIN_TOKEN ?? "";

function send(res, status, data) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "http://127.0.0.1:5500",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-sop-admin-token",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16_384) throw new Error("Request too large");
  }
  return raw ? JSON.parse(raw) : {};
}

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url, `http://${host}:${port}`);
  try {
    const adminRoute = url.pathname.startsWith("/admin/");
    if (adminRoute && (!adminToken || req.headers["x-sop-admin-token"] !== adminToken)) return send(res, 401, { error: "Admin authentication failed" });
    if (req.method === "GET" && url.pathname === "/admin/state") return send(res, 200, chain.adminState());
    if (req.method === "POST" && url.pathname === "/admin/mint") { const body = await readBody(req); const result = chain.adminMint(body.address, body.amount); await persistChain(); return send(res, 201, result); }
    if (req.method === "POST" && url.pathname === "/admin/freeze") { const body = await readBody(req); const result = chain.adminFreeze(body.address, body.frozen === true); await persistChain(); return send(res, 201, result); }
    if (req.method === "POST" && url.pathname === "/admin/settings") { const body = await readBody(req); const result = chain.adminSetPaused(body.paused); await persistChain(); return send(res, 201, result); }
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, chain.getInfo());
    if (req.method === "GET" && url.pathname === "/chain") return send(res, 200, chain.getChain());
    if (req.method === "GET" && url.pathname.startsWith("/balance/")) {
      const address = decodeURIComponent(url.pathname.slice("/balance/".length));
      return send(res, 200, { address, balanceAtomic: chain.getBalance(address), nonce: chain.getNonce(address) });
    }
    if (req.method === "POST" && url.pathname === "/transactions") {
      const tx = await readBody(req);
      const result = chain.submitTransaction(tx); await persistChain(); return send(res, 201, result);
    }
    return send(res, 404, { error: "Not found" });
  } catch (error) {
    return send(res, 400, { error: error.message || "Invalid request" });
  }
});

server.listen(port, host, () => {
  console.log(`SOP local devnet listening at http://${host}:${port}`);
  console.log("Experimental single-node chain. Test SOP has no monetary value.");
});
