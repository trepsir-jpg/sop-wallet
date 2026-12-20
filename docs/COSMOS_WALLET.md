# Cosmos wallet integration status

## Wallet format

The Cosmos-compatible wallet uses a separate secp256k1 account derived at
`m/44'/118'/0'/0/0`. It is intentionally distinct from the older Ed25519
local-prototype address. SOP Chain addresses use the `sop` Bech32 prefix.
The native denomination is `usop`; display precision is **8 decimal places**:

- 1 SOP = 100,000,000 usop
- 0.00000001 SOP = 1 usop

Amounts are converted with integer arithmetic only. Never use floating-point
values for token amounts.

## Signing and send flow

Transactions use Cosmos SDK `SIGN_MODE_DIRECT` and include the chain ID in
the signed SignDoc. The client checks the node's chain ID and recipient prefix
before simulation and signing. A missing account is reported explicitly;
it must be funded on the test network before a transfer can be simulated.

## Rehearsal failure diagnosis

The prior four-validator run was a local Gaia compatibility rehearsal, not a
SOP Chain testnet. Its validators ran on one host, used `cosmos` addresses
and `stake`, and therefore do not demonstrate SOP network decentralization.

The reported funding command used an inline assignment like
`H=/path gaiad ... --home $H`. Shell expansion happens before that temporary
assignment is applied to the command, so `$H` expands to the old (often empty)
value. The keyring command can consequently use the wrong home and the newly
generated wallet remains unfunded. The replacement live test passes
`--home "$NODE_HOME"` as a normal argument and verifies the funded balance
through REST before trying simulation.

## Run tests

```bash
npm install
npm test
npm run build:wallet
```

Optional live compatibility check against a local Gaia rehearsal:

```bash
NODE_HOME=/path/to/node0/gaiad \
RPC_URL=http://127.0.0.1:26657 \
COSMOS_REST=http://127.0.0.1:1317 \
CHAIN_ID=sop-rehearsal-1 PREFIX=cosmos DENOM=stake \
npm run test:cosmos-live
```

This live check is for a valueless local rehearsal only. It must not be used
against a public network or real funds. A production SOP testnet must use the
SOP-built chain binary, `sop` prefix, `usop` denomination, and its own chain ID.
