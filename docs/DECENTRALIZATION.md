# SOP Chain — production decentralization design

## Current status

The code in `devnet/` is an educational single-process prototype. It is not a public blockchain, does not have independent validators, and its balances or test tokens must never be treated as assets. This document defines the production replacement; it does not claim that a network has been deployed.

## Target architecture

Use the Cosmos SDK application framework with CometBFT consensus rather than extending the custom JavaScript prototype into a real-money chain. This delegates peer discovery, authenticated peer transport, block proposal/voting, fork handling, validator signing, and consensus safety to mature, independently reviewed infrastructure.

- Chain name: SOP Chain
- Native denomination: `usop`
- Display denomination: `SOP`
- Display precision: 8 decimal places (1 SOP = 100,000,000 usop)
- Initial chain ID: `sop-testnet-1` (testnet only; never reuse for mainnet)
- Consensus: CometBFT Byzantine Fault Tolerant consensus
- Application: Cosmos SDK modules for bank balances, accounts, staking, governance, and distribution
- Wallet: separate client; keys remain on the user's device
- Public interfaces: separate RPC, REST, and WebSocket endpoints behind rate limits

## Decentralization requirements

A network is not decentralized merely because one server exposes an API or because several processes run on the same machine.

The public testnet must have at least four validators operated by independent people or organizations, on separate hosts and credentials. CometBFT requires more than two-thirds of voting power to commit a block; a validator set controlled by one operator is not meaningful decentralization. Validator keys must never be copied into this repository or shared with the website.

Each validator operator must:
1. Generate its own node and validator keys locally.
2. Keep signing keys outside the application directory, protected by OS permissions and preferably a remote signer or hardware-backed key storage.
3. Run a separately administered host with monitoring, backups, firewall rules, and upgrade procedures.
4. Publish its node ID and peer address through an authenticated, reviewed validator onboarding process.
5. Verify the chain ID, genesis hash, binary release checksum, and software version before joining.

## Monetary policy and genesis

No mainnet supply, distribution, inflation, validator rewards, fees, or admin mint authority is enabled by this specification. These are consensus-critical parameters and must be fixed in a reviewed genesis file before a public testnet or mainnet launch. A public network must not have a hidden unilateral mint/freeze key. Any future emergency powers must be explicit, narrowly scoped, time-locked where possible, and controlled through on-chain governance.

The first network must be a valueless public testnet with clearly labelled test tokens. Do not solicit deposits, sell tokens, promise appreciation, or imply that testnet balances have monetary value.

## Wallet integration

The browser wallet now has a Cosmos-compatible BIP-39 / secp256k1 account, encrypted local backup and restore, `sop` Bech32 addresses, chain-ID checks, local `SIGN_MODE_DIRECT` signing, fee simulation and transaction broadcast code. This is an implementation milestone, not proof of production readiness: it has not completed an end-to-end transfer against a running SOP Chain node, has not received an independent security audit, and has no live RPC endpoint yet. Private keys and recovery phrases must never be sent to the website, RPC service, analytics, or support logs.

## Release gates

Do not call SOP a live decentralized cryptocurrency until all of these are true:

- A reproducible, versioned chain binary builds from reviewed source.
- Genesis and chain parameters are published with checksums.
- Four or more independent validators are online on separate infrastructure.
- Nodes discover and communicate with peers over the public network.
- A public testnet runs continuously and survives validator restarts and node outages.
- Consensus, transaction, upgrade, state-sync, snapshot, and recovery tests pass.
- RPC endpoints are redundant and protected against abuse.
- Wallet signing, backup, restore, chain-ID protection, and address compatibility are tested.
- Independent security review and a documented incident-response process are complete.
- Mainnet launch parameters and governance have been reviewed with qualified adult and legal oversight.

## Implementation sequence

1. Replace the custom single-node consensus engine with a Cosmos SDK / CometBFT chain application.
2. Build deterministic genesis and validator onboarding tooling.
3. Run a multi-host public testnet with independent validator operators.
4. Migrate the SOP Wallet to the production chain's account and signing standards.
5. Run external security review and fix all critical/high findings.
6. Only then consider a mainnet launch.

## Why this repository cannot deploy the network by itself

GitHub Pages hosts static files; it cannot run validators or maintain a peer-to-peer network. A real network also needs separately administered servers, validator operators, persistent storage, public networking, monitoring, and release operations. Those cannot be created by changing front-end code or by pretending one local process is a decentralized chain.
