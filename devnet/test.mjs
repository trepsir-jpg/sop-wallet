import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { SopChain, addressFromPublicKey, transactionPayload, COIN } from "./chain.mjs";

function wallet() {
  const pair = generateKeyPairSync("ed25519");
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64");
  return { publicKey, privateKey: pair.privateKey, address: addressFromPublicKey(publicKey) };
}
function signedTx(sender, to, amount, nonce) {
  const body = { from: sender.address, to, amount, nonce, publicKey: sender.publicKey };
  const signature = sign(null, Buffer.from(transactionPayload(body)), sender.privateKey).toString("base64");
  return { ...body, signature };
}

test("genesis block has a valid initial hash link", () => {
  const chain = new SopChain();
  assert.equal(chain.getInfo().height, 0);
  assert.equal(chain.getChain()[0].previousHash, "0".repeat(64));
});

test("admin mint creates test balance and records a block", () => {
  const chain = new SopChain();
  const a = wallet();
  chain.adminMint(a.address, Number(1000n * COIN));
  assert.equal(chain.getBalance(a.address), (1000n * COIN).toString());
  assert.equal(chain.getChain().at(-1).transactions[0].type, "admin_mint");
});

test("signed transfer updates balances and nonce", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.adminMint(a.address, Number(1000n * COIN));
  chain.submitTransaction(signedTx(a, b.address, 125, 0));
  assert.equal(chain.getBalance(a.address), (1000n * COIN - 125n).toString());
  assert.equal(chain.getBalance(b.address), "125");
  assert.equal(chain.getNonce(a.address), 1);
});

test("rejects forged signatures, replay and overspending", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.adminMint(a.address, Number(1000n * COIN));
  const tx = signedTx(a, b.address, 100, 0);
  assert.throws(() => chain.submitTransaction({ ...tx, amount: 101 }), /signature/);
  chain.submitTransaction(tx);
  assert.throws(() => chain.submitTransaction(tx), /nonce/);
  assert.throws(() => chain.submitTransaction(signedTx(a, b.address, Number(1000n * COIN), 1)), /Insufficient/);
});

test("rejects public key that does not own sender address", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.adminMint(a.address, 1000);
  const tx = signedTx(a, b.address, 1, 0);
  assert.throws(() => chain.submitTransaction({ ...tx, publicKey: b.publicKey }), /does not match/);
});

test("frozen address cannot send or receive", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.adminMint(a.address, 1000);
  chain.adminFreeze(b.address, true);
  assert.throws(() => chain.submitTransaction(signedTx(a, b.address, 1, 0)), /frozen/);
  chain.adminFreeze(b.address, false);
  chain.submitTransaction(signedTx(a, b.address, 1, 0));
});

test("browser WebCrypto Ed25519 signatures are accepted by the node", async () => {
  const { webcrypto } = await import("node:crypto");
  const pair = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const publicDer = Buffer.from(await webcrypto.subtle.exportKey("spki", pair.publicKey));
  const publicKey = publicDer.toString("base64");
  const address = addressFromPublicKey(publicKey);
  const recipient = wallet();
  const chain = new SopChain();
  chain.adminMint(address, 1000);
  const body = { from: address, to: recipient.address, amount: 25, nonce: 0, publicKey };
  const signature = Buffer.from(await webcrypto.subtle.sign("Ed25519", pair.privateKey, Buffer.from(transactionPayload(body)))).toString("base64");
  chain.submitTransaction({ ...body, signature });
  assert.equal(chain.getBalance(recipient.address), "25");
});


test("chain integrity check accepts valid blocks and detects tampering", () => {
  const chain = new SopChain();
  const a = wallet();
  chain.adminMint(a.address, 500);
  assert.equal(chain.verifyChain(), true);
  chain.getChain()[1].transactions[0].amount = "999";
  assert.equal(chain.verifyChain(), false);
  assert.equal(chain.getInfo().chainValid, false);
});

test("paused network rejects transfers and resumes cleanly", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.adminMint(a.address, 100);
  chain.adminSetPaused(true);
  assert.throws(() => chain.submitTransaction(signedTx(a, b.address, 1, 0)), /paused/);
  chain.adminSetPaused(false);
  chain.submitTransaction(signedTx(a, b.address, 1, 0));
  assert.equal(chain.getBalance(b.address), "1");
});

test("mint rejects invalid amounts and frozen recipients", () => {
  const chain = new SopChain();
  const a = wallet();
  assert.throws(() => chain.adminMint(a.address, 0), /positive/);
  chain.adminFreeze(a.address, true);
  assert.throws(() => chain.adminMint(a.address, 10), /frozen/);
});


test("chain state survives export and restore with balances and admin state", () => {
  const chain = new SopChain();
  const a = wallet();
  chain.adminMint(a.address, 12345);
  chain.adminSetPaused(true);
  const restored = SopChain.fromState(JSON.parse(JSON.stringify(chain.exportState())));
  assert.equal(restored.getBalance(a.address), "12345");
  assert.equal(restored.totalSupply.toString(), "12345");
  assert.equal(restored.paused, true);
  assert.equal(restored.verifyChain(), true);
});

test("restoring a tampered snapshot fails closed", () => {
  const chain = new SopChain();
  const snapshot = JSON.parse(JSON.stringify(chain.exportState()));
  snapshot.chain[0].transactions[0].message = "tampered";
  assert.throws(() => SopChain.fromState(snapshot), /integrity/);
});


test("restore rejects balances changed independently of the block history", () => {
  const chain = new SopChain();
  const a = wallet();
  chain.adminMint(a.address, 500);
  const snapshot = JSON.parse(JSON.stringify(chain.exportState()));
  snapshot.balances[0][1] = "999999";
  assert.throws(() => SopChain.fromState(snapshot), /does not match/);
});

test("restore rejects tampered supply, nonce, frozen set and pause state", () => {
  const chain = new SopChain();
  const a = wallet();
  chain.adminMint(a.address, 500);
  chain.adminFreeze(a.address, true);
  chain.adminSetPaused(true);
  for (const mutate of [
    state => { state.totalSupply = "501"; },
    state => { state.nonces.push([a.address, 7]); },
    state => { state.frozen = []; },
    state => { state.paused = false; },
  ]) {
    const snapshot = JSON.parse(JSON.stringify(chain.exportState()));
    mutate(snapshot);
    assert.throws(() => SopChain.fromState(snapshot), /does not match/);
  }
});


test("restored history re-verifies signed transfers", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.adminMint(a.address, 1000);
  chain.submitTransaction(signedTx(a, b.address, 250, 0));
  const snapshot = JSON.parse(JSON.stringify(chain.exportState()));
  const restored = SopChain.fromState(snapshot);
  assert.equal(restored.getBalance(a.address), "750");
  assert.equal(restored.getBalance(b.address), "250");
  snapshot.chain[2].transactions[0].signature = "ZmFrZQ==";
  const { hash, ...blockData } = snapshot.chain[2];
  snapshot.chain[2].hash = createHash("sha256").update(JSON.stringify(blockData)).digest("hex");
  assert.throws(() => SopChain.fromState(snapshot), /signature/);
});
