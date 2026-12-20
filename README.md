# SOP — Own currency. Own network.

SOP is an early-stage project for a native digital currency and an independent blockchain network.

## Product vision
- **SOP Coin** — the native asset of SOP Chain.
- **SOP Chain** — an independent blockchain with its own transaction and validation rules.
- **SOP Wallet** — a self-custody wallet for SOP addresses, keys and transfers.
- **SOP Explorer** — a public interface for inspecting blocks and transactions.
- **SOP Accounts** — an account experience whose SOP balances must always correspond to real on-chain SOP. An internal database must never create a second, unbacked balance.

## Current status
The website is currently a product preview. No SOP blockchain, token, testnet, wallet key generation, balances or transfers are live. The interface intentionally does not display fabricated balances or claim that a network is running.

## Development principles
1. Build and test a local development network before any public deployment.
2. Use established cryptographic libraries; do not invent cryptographic primitives.
3. Keep private keys and recovery material under the user's control. Never request seed phrases or private keys.
4. Ensure account balances reconcile with on-chain state; prevent double spending and replay.
5. Test transaction validation, signatures, nonces, address parsing, state recovery and node synchronization.
6. Do not handle real funds until threat modelling, extensive testing, independent security review and applicable legal review are complete.

## Website
Static site intended for GitHub Pages. Open index.html locally or deploy the repository with GitHub Pages.
