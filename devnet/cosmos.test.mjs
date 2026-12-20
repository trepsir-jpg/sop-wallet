import test from "node:test";
import assert from "node:assert/strict";
import * as cc from "../src/cosmos-core.src.js";

const M = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const M2 = "legal winner thank year wave sausage worth useful legal winner thank yellow";

test("SOP uses exactly 8 decimal places", () => {
  assert.equal(cc.toBase("1"), 100000000n);
  assert.equal(cc.toBase("1.23456789"), 123456789n);
  assert.equal(cc.fromBase("123456789"), "1.23456789");
  assert.equal(cc.fromBase("1"), "0.00000001");
  assert.throws(() => cc.toBase("1.123456789"));
  assert.throws(() => cc.toBase("-1"));
});

test("Cosmos SOP addresses are bech32 with sop prefix and 20-byte payload", () => {
  const a = cc.cosmosAccountFromMnemonic(M, "sop");
  assert.match(a.address, /^sop1/);
  assert.equal(cc.classifyAddress(a.address, "sop"), "cosmos");
  assert.equal(cc.classifyAddress(a.address, "cosmos"), "invalid");
  assert.equal(cc.classifyAddress("sop1" + "a".repeat(40)), "prototype");
  a.lock();
  assert.throws(() => a.sign(new Uint8Array([1])), /заблокирован/);
});

test("Cosmos signing bytes bind the transaction to its chain ID", () => {
  const a = cc.cosmosAccountFromMnemonic(M, "sop");
  const b = cc.cosmosAccountFromMnemonic(M2, "sop");
  const body = cc.txBodyBytes([cc.msgSend({from:a.address,to:b.address,amount:"100000000",denom:"usop"})]);
  const authInfo = cc.authInfoBytes({publicKey:a.publicKey,sequence:0,feeAmount:"5000",feeDenom:"usop",gasLimit:200000});
  const one = cc.signDocBytes({body,authInfo,chainId:"sop-testnet-1",accountNumber:0});
  const two = cc.signDocBytes({body,authInfo,chainId:"another-chain",accountNumber:0});
  assert.notDeepEqual(Buffer.from(one), Buffer.from(two));
  const tx = cc.buildSendTx({account:a,chainId:"sop-testnet-1",accountNumber:0,sequence:0,to:b.address,amount:"100000000",denom:"usop",feeAmount:"5000",feeDenom:"usop",gasLimit:200000});
  assert.ok(tx.length > 100);
});
