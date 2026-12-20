import { createHash, verify, createPublicKey } from "node:crypto";

export const COIN = 100_000_000n;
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
    this.frozen = new Set();
    this.totalSupply = 0n;
    this.paused = false;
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

  submitTransaction(tx) {
    if (this.paused) throw new Error("SOP Chain transfers are paused by admin");
    const { from, to, amount, nonce, publicKey, signature } = tx ?? {};
    if (!/^sop1[a-f0-9]{40}$/.test(from ?? "") || !/^sop1[a-f0-9]{40}$/.test(to ?? "")) {
      throw new Error("Invalid SOP address");
    }
    if (this.frozen.has(from) || this.frozen.has(to)) throw new Error("Address is frozen by admin");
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

  adminMint(address, amount) {
    if (!/^sop1[a-f0-9]{40}$/.test(address ?? "")) throw new Error("Invalid SOP address");
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Amount must be positive atomic SOP");
    if (this.frozen.has(address)) throw new Error("Address is frozen");
    const value = BigInt(amount);
    this.balances.set(address, (this.balances.get(address) ?? 0n) + value);
    this.totalSupply += value;
    const tx = { type: "admin_mint", to: address, amount: amount.toString(), unit: "atomic SOP" };
    const block = this.createBlock([tx]);
    return { transaction: tx, block, totalSupply: this.totalSupply.toString() };
  }

  adminFreeze(address, frozen) {
    if (!/^sop1[a-f0-9]{40}$/.test(address ?? "")) throw new Error("Invalid SOP address");
    if (frozen) this.frozen.add(address); else this.frozen.delete(address);
    const tx = { type: frozen ? "admin_freeze" : "admin_unfreeze", address };
    const block = this.createBlock([tx]);
    return { transaction: tx, block };
  }

  adminSetPaused(paused) {
    this.paused = Boolean(paused);
    const tx = { type: "admin_settings", paused: this.paused };
    const block = this.createBlock([tx]);
    return { paused: this.paused, block };
  }

  adminState() {
    return { paused: this.paused, totalSupply: this.totalSupply.toString(), frozenAddresses: [...this.frozen], transactions: this.chain.flatMap(block => block.transactions.map(tx => ({ block: block.index, timestamp: block.timestamp, ...tx }))) };
  }

  getInfo() {
    return {
      network: "SOP-LOCAL-DEVNET",
      status: "experimental",
      chainId: "sop-local-1",
      height: this.chain.length - 1,
      blocks: this.chain.length,
      pendingTransactions: this.pending.length,
      chainValid: this.verifyChain(),
      nativeAsset: "SOP",
      note: "Local single-node prototype. Not decentralized. Test tokens have no monetary value.",
    };
  }

  verifyChain() {
    let previousHash = "0".repeat(64);
    for (let index = 0; index < this.chain.length; index += 1) {
      const stored = this.chain[index];
      const { hash, ...blockData } = stored;
      if (stored.index !== index || stored.previousHash !== previousHash) return false;
      if (sha256(stable(blockData)) !== hash) return false;
      previousHash = hash;
    }
    return this.chain.length > 0;
  }

  getChain() {
    return this.chain;
  }

  exportState() {
    return {
      version: 1,
      chain: this.chain,
      balances: [...this.balances].map(([address, amount]) => [address, amount.toString()]),
      nonces: [...this.nonces],
      frozen: [...this.frozen],
      totalSupply: this.totalSupply.toString(),
      paused: this.paused,
    };
  }

  static fromState(state) {
    if (!state || state.version !== 1 || !Array.isArray(state.chain) ||
        !Array.isArray(state.balances) || !Array.isArray(state.nonces) ||
        !Array.isArray(state.frozen) || typeof state.totalSupply !== "string" ||
        typeof state.paused !== "boolean") {
      throw new Error("Invalid SOP chain state file");
    }
    const restored = Object.create(SopChain.prototype);
    restored.chain = state.chain;
    restored.pending = [];
    restored.balances = new Map(state.balances.map(([address, amount]) => [address, BigInt(amount)]));
    restored.nonces = new Map(state.nonces);
    restored.frozen = new Set(state.frozen);
    restored.totalSupply = BigInt(state.totalSupply);
    restored.paused = state.paused;
    if (!restored.verifyChain()) throw new Error("Stored SOP chain failed integrity verification");

    // Rebuild every consensus-relevant value from the immutable block history.
    const expectedBalances = new Map();
    const expectedNonces = new Map();
    const expectedFrozen = new Set();
    let expectedSupply = 0n;
    let expectedPaused = false;
    const credit = (address, amount) => expectedBalances.set(address, (expectedBalances.get(address) ?? 0n) + amount);
    const debit = (address, amount) => {
      const current = expectedBalances.get(address) ?? 0n;
      if (current < amount) throw new Error("Stored chain history contains an overspend");
      expectedBalances.set(address, current - amount);
    };

    for (const block of restored.chain) {
      for (const tx of block.transactions) {
        if (tx.type === "genesis") continue;
        if (tx.type === "admin_mint") {
          if (!/^sop1[a-f0-9]{40}$/.test(tx.to ?? "") || !/^\\d+$/.test(tx.amount ?? "") || BigInt(tx.amount) <= 0n) {
            throw new Error("Invalid mint in stored chain history");
          }
          credit(tx.to, BigInt(tx.amount));
          expectedSupply += BigInt(tx.amount);
        } else if (tx.type === "transfer") {
          if (!/^sop1[a-f0-9]{40}$/.test(tx.from ?? "") || !/^sop1[a-f0-9]{40}$/.test(tx.to ?? "") ||
              !Number.isSafeInteger(tx.amount) || tx.amount <= 0 ||
              !Number.isSafeInteger(tx.nonce) || tx.nonce !== (expectedNonces.get(tx.from) ?? 0)) {
            throw new Error("Invalid transfer in stored chain history");
          }
          if (expectedPaused || expectedFrozen.has(tx.from) || expectedFrozen.has(tx.to) ||
              addressFromPublicKey(tx.publicKey ?? "") !== tx.from) {
            throw new Error("Stored chain contains a transfer that violates network rules");
          }
          let signatureValid = false;
          try {
            const key = createPublicKey({ key: Buffer.from(tx.publicKey, "base64"), format: "der", type: "spki" });
            const payload = transactionPayload({ from: tx.from, to: tx.to, amount: tx.amount, nonce: tx.nonce, publicKey: tx.publicKey });
            signatureValid = verify(null, Buffer.from(payload), key, Buffer.from(tx.signature ?? "", "base64"));
          } catch { signatureValid = false; }
          if (!signatureValid) throw new Error("Stored chain contains an invalid transaction signature");
          const amount = BigInt(tx.amount);
          debit(tx.from, amount);
          credit(tx.to, amount);
          expectedNonces.set(tx.from, tx.nonce + 1);
        } else if (tx.type === "admin_freeze" || tx.type === "admin_unfreeze") {
          if (!/^sop1[a-f0-9]{40}$/.test(tx.address ?? "")) throw new Error("Invalid freeze event in stored chain history");
          if (tx.type === "admin_freeze") expectedFrozen.add(tx.address);
          else expectedFrozen.delete(tx.address);
        } else if (tx.type === "admin_settings") {
          if (typeof tx.paused !== "boolean") throw new Error("Invalid settings event in stored chain history");
          expectedPaused = tx.paused;
        } else {
          throw new Error("Unknown transaction type in stored chain history");
        }
      }
    }

    const sameMap = (a, b) => {
      const left = [...a].sort(([x], [y]) => x.localeCompare(y));
      const right = [...b].sort(([x], [y]) => x.localeCompare(y));
      return JSON.stringify(left.map(([k,v]) => [k, String(v)])) === JSON.stringify(right.map(([k,v]) => [k, String(v)]));
    };
    if (!sameMap(restored.balances, expectedBalances) ||
        !sameMap(restored.nonces, expectedNonces) ||
        [...restored.frozen].sort().join("|") !== [...expectedFrozen].sort().join("|") ||
        restored.totalSupply !== expectedSupply || restored.paused !== expectedPaused) {
      throw new Error("Stored SOP state does not match verified chain history");
    }
    for (const [address, amount] of restored.balances) {
      if (!/^sop1[a-f0-9]{40}$/.test(address) || amount < 0n) throw new Error("Invalid stored balance");
    }
    return restored;
  }
}
