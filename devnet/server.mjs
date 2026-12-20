import { createServer } from "node:http";
import { SopChain } from "./chain.mjs";

const chain = new SopChain();
const host = "127.0.0.1";
const port = Number(process.env.PORT ?? 8787);

function send(res, status, data) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "http://127.0.0.1:5500",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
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
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, chain.getInfo());
    if (req.method === "GET" && url.pathname === "/chain") return send(res, 200, chain.getChain());
    if (req.method === "GET" && url.pathname.startsWith("/balance/")) {
      const address = decodeURIComponent(url.pathname.slice("/balance/".length));
      return send(res, 200, { address, balanceAtomic: chain.getBalance(address), nonce: chain.getNonce(address) });
    }
    if (req.method === "POST" && url.pathname === "/faucet") {
      const { address } = await readBody(req);
      return send(res, 201, chain.faucet(address));
    }
    if (req.method === "POST" && url.pathname === "/transactions") {
      const tx = await readBody(req);
      return send(res, 201, chain.submitTransaction(tx));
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
