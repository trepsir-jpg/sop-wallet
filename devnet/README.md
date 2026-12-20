# SOP Chain — local devnet prototype

Educational experimental single-node prototype. It is not decentralized, has no mainnet, and test SOP has no monetary value.

## Requirements
- Node.js 20 or newer

## Start with an admin token (Windows PowerShell)

In the project folder, run:

```powershell
$env:SOP_ADMIN_TOKEN = [guid]::NewGuid().ToString("N")
$env:SOP_ADMIN_TOKEN
npm run devnet
```

Copy the printed token into the Admin section of the local wallet page. Keep this terminal open. The token exists only in this PowerShell session and is not stored in GitHub. Do not share it. The API binds only to 127.0.0.1.

In a second terminal:

```powershell
py -m http.server 5500 --bind 127.0.0.1
```

Open http://127.0.0.1:5500/.

## Local admin
The admin token protects local admin endpoints. The console can issue test SOP, freeze/unfreeze addresses, inspect transaction history and pause/resume transfers. This is a local development control, not production governance. Anyone who obtains the token while the local server is running can use these controls.

## Wallet and safety
The browser wallet creates an Ed25519 key in memory. Refreshing or closing the tab loses access. Do not use this prototype for real assets or enter an existing wallet's private key or recovery phrase.

## API
- GET /health
- GET /chain
- GET /balance/:address
- POST /transactions
- Admin (header x-sop-admin-token): GET /admin/state, POST /admin/mint, POST /admin/freeze, POST /admin/settings

Amounts are integer atomic SOP (1 SOP = 100,000,000 atomic units).

## Limitations
One process and one in-memory chain; restart resets all state. No peer-to-peer networking, distributed consensus, persistent storage, independent state replay, or production fees. Not audited; never use for real funds.


## Persistent local state
The local development server stores its experimental state in
`data/sop-chain-state.json` and writes updates through a temporary file followed
by an atomic rename. On startup it verifies the saved block hashes and refuses
to load a tampered/corrupt snapshot. Back up this file if you need to preserve
test data. This is local single-node persistence, not decentralized consensus,
and it is not suitable for real funds.
