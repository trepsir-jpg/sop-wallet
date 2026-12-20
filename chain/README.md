# SOP Chain application

This directory contains the reproducible generator for the production-chain codebase. The legacy JavaScript implementation in `../devnet` remains a local educational prototype and is not part of consensus.

## Framework and pinned toolchain

- Cosmos SDK application scaffold generated with Ignite CLI **v29.10.1**.
- Account prefix: `sop`.
- Native base denomination: `usop`.
- Display denomination: `SOP`, with 8 decimal places (1 SOP = 100,000,000 usop).
- Coin type: 118.
- Minimal standard Cosmos SDK module set, including the standard account, bank, staking and governance infrastructure provided by the scaffold.

Ignite CLI v29.10.1 is built from its tagged Go source in `bootstrap.sh`; the script checks the reported CLI version before scaffolding. The generated source is intentionally kept separate from the website and old prototype.

## Generate the chain application

Linux x86_64 with **Go 1.25.4** and curl:

```bash
bash chain/bootstrap.sh
```

The generated application appears in `chain/generated`. The script verifies the downloaded Ignite CLI archive before running the official chain scaffold command. It refuses to overwrite an existing generated directory.

## Network policy

The first public network must be a valueless testnet. Do not copy validator private keys into GitHub, GitHub Actions, this repository, or the website. Each validator operator generates and stores its own node and consensus keys on its own host.

A public network is not decentralized until independently administered validators on separate hosts connect through CometBFT P2P and participate in consensus. A multi-validator Docker setup on one computer is useful for integration testing only; it is not proof of decentralization.

## Not launched

This repository does not yet contain a generated and reviewed chain binary, a signed genesis file, public validator endpoints, or a live testnet. The scaffold generator is the first implementation step, not a claim that SOP is already live.

## References

- [Ignite chain scaffolding](https://docs.ignite.com/v0.25/kb/scaffold-chain)
- [Ignite CLI configuration and genesis](https://docs.ignite.com/configuration/config)
- [Cosmos SDK releases](https://github.com/cosmos/cosmos-sdk/releases)

## Genesis validation

After initializing a testnet node and configuring its genesis, validate the file before sharing it:

```bash
bash chain/verify-genesis.sh /path/to/config/genesis.json
```

The check requires chain ID `sop-testnet-1`, staking denomination `usop`, and bank metadata defining `SOP` with 8 decimal places. It is a configuration check, not a security audit or proof of consensus. It does not create validator keys, allocate balances, or modify the genesis file. Initial supply and allocations remain intentionally unset until tokenomics are reviewed.


## Local single-validator testnet

After the generated binary is built, run `bash chain/start-local-testnet.sh`. It initializes a fresh local node, creates a test validator key locally, allocates valueless test units, sets the `usop` staking denomination and SOP display metadata (8 decimals), validates genesis, and starts the node with loopback-only RPC/API. This is for local wallet integration only; it is not a public testnet or decentralized network. The validator key stays in the local node home and must never be uploaded.
