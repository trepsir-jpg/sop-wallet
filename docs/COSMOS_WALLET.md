# Cosmos wallet integration

The visible SOP Wallet defaults to the Cosmos backend.

## Key and address format

- BIP-39 English mnemonic (12 words).
- BIP-44 path `m/44'/118'/0'/0/0`.
- secp256k1 public/private key.
- Account address: `RIPEMD160(SHA256(compressed_pubkey))`, Bech32 prefix `sop`.
- Native coin `usop`, display `SOP`, 8 decimal places.

The mnemonic is encrypted locally with AES-GCM. The AES key is derived from the user's password with PBKDF2-HMAC-SHA256 (310,000 iterations). The plaintext mnemonic and private key remain in browser memory only while unlocked. The app auto-locks after five minutes without input.

## Transaction flow

1. Verify node chain ID is exactly `sop-testnet-1`.
2. Verify recipient is a valid `sop` Bech32 address.
3. Read account number and sequence from Cosmos auth REST.
4. Simulate a bank `MsgSend` transaction.
5. Calculate gas and fee using integer arithmetic.
6. Display amount, fee and gas before signing/broadcast.
7. Sign the Cosmos `SignDoc` locally with `SIGN_MODE_DIRECT`.
8. Broadcast, wait for inclusion and refresh balance.

The client refuses to send if the account is not registered/funded, the node chain ID differs, or the recipient prefix is invalid.

## RPC configuration

`src/config.js` intentionally contains `rpc: ""` until an official SOP testnet endpoint is deployed. Do not point the wallet at Gaia or another network. Configure the official gRPC-gateway REST URL only after the SOP chain binary and genesis have been reviewed and the node is running.

## Verification status

CI unit tests cover address derivation, Bech32 prefix, 8-decimal amount conversion and transaction encoding. These do not prove compatibility with a running SOP node. Live transfer verification remains blocked until the SOP testnet exists and is funded with valueless test tokens.
