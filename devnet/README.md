# SOP Chain — local devnet prototype

This is an educational, experimental, single-node prototype. It is **not a production blockchain**, is not decentralized, has no mainnet, and its test SOP has no monetary value.

## Requirements
- Node.js 20 or newer
- No external npm packages

## Run
From the repository root:

```bash
npm test
npm run devnet
```

The local API binds only to `127.0.0.1:8787`.

## API
- `GET /health` — network name and height
- `GET /chain` — local block list
- `GET /balance/:address` — test balance and next nonce
- `POST /faucet` with `{"address":"sop1..."}` — one test allocation per address
- `POST /transactions` — submit a signed transfer

Amounts are integer atomic SOP (1 SOP = 100,000,000 atomic units). The faucet is test-only and does not create real value.

## Transaction signing
The prototype uses Ed25519 from Node's built-in crypto module. The transaction signature covers the sender, recipient, integer amount, nonce and public key. Addresses are derived from the DER-encoded public key. Private keys are not sent to the node.

## Important limitations
- One process, one in-memory chain; restart resets all state.
- No peer-to-peer networking, distributed consensus, persistent storage, production fee market or independent validation by multiple nodes.
- Faucet issuance is intentionally centralized and test-only.
- This code is not audited and must not be used to store or transfer real assets.

Next engineering steps: persistent state and deterministic replay, independent state-transition validation, peer protocol, consensus design, wallet-side key management, explorer, adversarial testing and external security review.
