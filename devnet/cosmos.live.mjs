// Optional end-to-end transfer against a running local Cosmos SDK rehearsal network.
// This is a compatibility harness (for example Gaia), NOT the production SOP Chain.
// Run only with valueless test tokens. Never point it at a mainnet.
import { spawnSync } from "node:child_process";
import * as cc from "../src/cosmos-core.src.js";
import * as core from "../src/wallet-core.js";

const env = process.env;
const cfg = {
  prefix: env.PREFIX ?? "cosmos",
  chainId: env.CHAIN_ID ?? "sop-rehearsal-1",
  denom: env.DENOM ?? "stake",
  gasPrice: env.GAS_PRICE ?? "0.025",
  gasAdjustment: 1.3,
};
const binary = env.BINARY ?? "gaiad";
const home = env.NODE_HOME;
const rest = new cc.CosmosRest(env.COSMOS_REST ?? "http://127.0.0.1:1317");
if (!home || !env.RPC_URL) throw new Error("Set NODE_HOME and RPC_URL for node0.");
const a = cc.cosmosAccountFromMnemonic(core.newMnemonic(), cfg.prefix);
const b = cc.cosmosAccountFromMnemonic(core.newMnemonic(), cfg.prefix);
const ok = (label, condition, detail = "") => {
  console.log((condition ? "PASS " : "FAIL ") + label + (detail ? " — " + detail : ""));
  if (!condition) process.exitCode = 1;
};
const node = await rest.nodeInfo();
ok("node reports expected chain ID", node.default_node_info?.network === cfg.chainId, node.default_node_info?.network);
if (process.exitCode) process.exit(1);
const fund = spawnSync(binary, [
  "tx","bank","send",env.FUNDING_KEY ?? "node0",a.address,"50000000"+cfg.denom,
  "--home",home,"--keyring-backend","test","--chain-id",cfg.chainId,
  "--node",env.RPC_URL,"--fees","5000"+cfg.denom,"--yes","--output","json"
], {encoding:"utf8"});
if (fund.status !== 0) throw new Error("Funding failed: "+(fund.stderr||fund.stdout).slice(-1200));
let balance = "0";
for (let n=0;n<30;n++) {
  balance = await rest.balance(a.address,cfg.denom);
  if (BigInt(balance)>0n) break;
  await new Promise(resolve=>setTimeout(resolve,1000));
}
ok("funding transaction visible through REST",BigInt(balance)>0n,balance+cfg.denom);
if (process.exitCode) process.exit(1);
const account = await rest.account(a.address);
ok("funded account exists",account.exists,"account_number="+account.accountNumber+" sequence="+account.sequence);
const plan = await cc.sendTokens({rest,account:a,cfg,to:b.address,amountBase:1000000n,memo:"SOP rehearsal"});
const hash = await rest.broadcast(plan.sign());
const tx = await rest.waitForTx(hash,45000);
ok("transfer included in a block",Number(tx.height)>0,hash);
ok("recipient received exact amount",await rest.balance(b.address,cfg.denom)==="1000000");
if (Number(tx.code)!==0) throw new Error("Transfer failed: "+tx.raw_log);
