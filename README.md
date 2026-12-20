# SOP Wallet + SOP Chain

SOP Wallet is wired to a Cosmos SDK-compatible wallet backend. SOP Chain is being generated as a separate Cosmos SDK / CometBFT application. The public network is not launched yet.

## Implemented

- Browser-side BIP-39 recovery phrase generation and restore.
- Cosmos secp256k1 key derivation at `m/44'/118'/0'/0/0`, coin type 118.
- `sop` Bech32 account addresses and Cosmos SDK `SIGN_MODE_DIRECT` transaction encoding.
- AES-GCM encrypted local keystore (PBKDF2-SHA-256, 310,000 iterations); private keys and phrases are not sent to a server.
- Integer-only amount handling: 1 SOP = 100,000,000 usop.
- Cosmos REST client for balances, account sequence, simulation, fee calculation, broadcast and confirmation.
- The wallet displays the calculated fee and gas estimate before signing/broadcast.
- CI tests wallet functions and builds the browser bundle.
- Ignite CLI scaffold workflow and a local-only one-validator startup script.

## Current limitation

There is no public SOP testnet RPC endpoint yet. The wallet can create and restore Cosmos-compatible SOP addresses, but balance lookup, transaction simulation, transfers and live explorer data remain unavailable until the generated SOP Chain binary is deployed to a persistent node. `src/config.js` intentionally leaves `rpc` empty. Do not replace it with a Gaia endpoint or another chain.

The one-validator script is only for local integration checks. It is not decentralized and its test tokens have no monetary value. A public testnet requires separate validator operators on separate hosts, persistent infrastructure, a reviewed genesis and publicly reachable RPC/API endpoints.

## Quick start

```bash
npm install
npm test
npm run build:wallet
```

Serve the repository over HTTPS or localhost. After SOP testnet exists, set `rpc` in `src/config.js` to the official SOP gRPC-gateway REST URL.

## Generate and build SOP Chain

```bash
bash chain/bootstrap.sh
cd chain/generated
../../.tools/ignite chain build
```

The generated application appears in `chain/generated`. GitHub Actions performs the same generation/build and uploads its artifact.

## Run a local single-validator SOP testnet

After the generated binary is built:

```bash
bash chain/start-local-testnet.sh
```

This initializes a fresh home under `~/.sopd-local`, creates a local test key, configures `sop-testnet-1`, `usop` and 8-decimal SOP metadata, validates genesis and starts the node. It is local-only. Do not expose this node or its test key publicly.

## Chain parameters

- Chain ID: `sop-testnet-1`
- Address prefix: `sop`
- Base denomination: `usop`
- Display denomination: `SOP`
- Precision: 8 decimals
- Coin type: 118

These are target network parameters; they do not imply that a public network is live.

## Security

- Never put recovery phrases, private keys or validator keys in GitHub, CI, Workers, logs or chat.
- Keep validator keys on the validator operator's own host.
- Do not use real funds. Independent review/audit is required before any production use.
- See `docs/SECURITY.md`, `docs/COSMOS_WALLET.md` and `docs/DECENTRALIZATION.md`.
