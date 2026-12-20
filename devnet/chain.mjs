import { createHash, verify, createPublicKey } from "node:crypto";

export const COIN = 100_000_000n;
export const TEST_FAUCET_AMOUNT = 1_000n * COIN;
const sha256 = value => createHash("sha256").update(value).digest("hex");
const stable = value => JSON.stringify(value);
export const addressFromPublicKey = publicKey => "sop1" + sha256(Buffer.from(publicKey, "base64")).slice(0, 40);
export const transactionPayload = ({ from, to, amount, nonce, publicKey }) =>
  stable({ from, to, amount, nonce, publicKey });

export class SopChain {
  constructor() {
    this.chain = [];
    this.pending = [];
    this.balances = new Map();
    this.nonces = new Map();
    this.faucetClaims = new Set();
    this.createBlock([{ type: "genesis", message: "SOP Chain local development network" }]);
  }

  createBlock(transactions) {
    const previousHash = this.chain.at(-1)?.hash ?? "0".repeat(64);
    const block = {
      index: this.chain.length,
      timestamp: new Date().toISOString(),
      previousHash,
      transactions,
    };
    block.hash = sha256(stable(block));
    this.chain.push(block);
    return block;
  }

  getBalance(address) {
    return (this.balances.get(address) ?? 0n).toString();
  }

  getNonce(address) {
    return this.nonces.get(address) ?? 0;
  }

  faucet(address) {
    if (!/^sop1[a-f0-9]{40}$/.test(address)) throw new Error("Invalid SOP address");
    if (this.faucetClaims.has(address)) throw new Error("Test faucet already used for this address");
    this.faucetClaims.add(address);
    const tx = {
      type: "faucet",
      to: address,
      amount: TEST_FAUCET_AMOUNT.toString(),
      unit: "atomic SOP",
    };
    this.balances.set(address, (this.balances.get(address) ?? 0n) + TEST_FAUCET_AMOUNT);
    const block = this.createBlock([tx]);
    return { transaction: tx, block };
  }

  submitTransaction(tx) {
    const { from, to, amount, nonce, publicKey, signature } = tx ?? {};
    if (!/^sop1[a-f0-9]{40}$/.test(from ?? "") || !/^sop1[a-f0-9]{40}$/.test(to ?? "")) {
      throw new Error("Invalid SOP address");
    }
    if (addressFromPublicKey(publicKey ?? "") !== from) throw new Error("Public key does not match sender");
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Amount must be a positive integer in atomic SOP");
    if (!Number.isSafeInteger(nonce) || nonce !== this.getNonce(from)) throw new Error("Invalid nonce");
    const amountBig = BigInt(amount);
    if ((this.balances.get(from) ?? 0n) < amountBig) throw new Error("Insufficient balance");
    if (this.pending.some(item => item.from === from && item.nonce === nonce)) throw new Error("Nonce already pending");
    const payload = transactionPayload({ from, to, amount, nonce, publicKey });
    let valid = false;
    try {
      const key = createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
      valid = verify(null, Buffer.from(payload), key, Buffer.from(signature ?? "", "base64"));
    } catch {
      valid = false;
    }
    if (!valid) throw new Error("Invalid transaction signature");

    const accepted = { type: "transfer", from, to, amount, nonce, publicKey, signature };
    this.balances.set(from, (this.balances.get(from) ?? 0n) - amountBig);
    this.balances.set(to, (this.balances.get(to) ?? 0n) + amountBig);
    this.nonces.set(from, nonce + 1);
    const block = this.createBlock([accepted]);
    return { transaction: accepted, block };
  }

  getInfo() {
    return {
      network: "SOP-LOCAL-DEVNET",
      status: "experimental",
      chainId: "sop-local-1",
      height: this.chain.length - 1,
      blocks: this.chain.length,
      pendingTransactions: this.pending.length,
      nativeAsset: "SOP",
      note: "Local single-node prototype. Not decentralized. Test tokens have no monetary value.",
    };
  }

  getChain() {
    return this.chain;
  }
}
