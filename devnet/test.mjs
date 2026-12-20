import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { SopChain, addressFromPublicKey, transactionPayload, TEST_FAUCET_AMOUNT } from "./chain.mjs";

function wallet() {
  const pair = generateKeyPairSync("ed25519");
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64");
  const privateKey = pair.privateKey;
  return { publicKey, privateKey, address: addressFromPublicKey(publicKey) };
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

test("test faucet issues test SOP once per address", () => {
  const chain = new SopChain();
  const a = wallet();
  chain.faucet(a.address);
  assert.equal(chain.getBalance(a.address), TEST_FAUCET_AMOUNT.toString());
  assert.throws(() => chain.faucet(a.address), /already used/);
});

test("signed transfer updates balances and nonce", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.faucet(a.address);
  chain.submitTransaction(signedTx(a, b.address, 125, 0));
  assert.equal(chain.getBalance(a.address), (TEST_FAUCET_AMOUNT - 125n).toString());
  assert.equal(chain.getBalance(b.address), "125");
  assert.equal(chain.getNonce(a.address), 1);
});

test("rejects forged signatures, replay and overspending", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.faucet(a.address);
  const tx = signedTx(a, b.address, 100, 0);
  assert.throws(() => chain.submitTransaction({ ...tx, amount: 101 }), /signature/);
  chain.submitTransaction(tx);
  assert.throws(() => chain.submitTransaction(tx), /nonce/);
  assert.throws(() => chain.submitTransaction(signedTx(a, b.address, Number(TEST_FAUCET_AMOUNT), 1)), /Insufficient/);
});

test("rejects public key that does not own sender address", () => {
  const chain = new SopChain();
  const a = wallet();
  const b = wallet();
  chain.faucet(a.address);
  const tx = signedTx(a, b.address, 1, 0);
  assert.throws(() => chain.submitTransaction({ ...tx, publicKey: b.publicKey }), /does not match/);
});

test("browser WebCrypto Ed25519 signatures are accepted by the node", async () => {
  const { webcrypto } = await import("node:crypto");
  const pair = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const publicDer = Buffer.from(await webcrypto.subtle.exportKey("spki", pair.publicKey));
  const publicKey = publicDer.toString("base64");
  const address = addressFromPublicKey(publicKey);
  const recipient = wallet();
  const chain = new SopChain();
  chain.faucet(address);
  const body = { from: address, to: recipient.address, amount: 25, nonce: 0, publicKey };
  const signature = Buffer.from(await webcrypto.subtle.sign("Ed25519", pair.privateKey, Buffer.from(transactionPayload(body)))).toString("base64");
  chain.submitTransaction({ ...body, signature });
  assert.equal(chain.getBalance(recipient.address), "25");
});
