# SOP Wallet — product direction

## Product
SOP Wallet is being built as a non-custodial wallet interface. The user connects an existing Ethereum-compatible wallet; SOP reads the public account address, selected network, and native ETH balance through the wallet's EIP-1193 provider.

## Current implementation
- Connect a compatible injected wallet such as MetaMask.
- Read connected account and chain ID.
- Read the live native ETH balance from the selected network's RPC.
- React to account and network changes.
- Look up public Ethereum addresses, ERC-20 balances, and transaction hashes through Blockscout.

## Not implemented yet
- Creating or importing wallet keys.
- Sending or signing transactions.
- Token transfers and swaps.
- Multi-chain asset aggregation and price valuation.

## Product principles
- Self-custody: SOP must never ask for or receive seed phrases or private keys.
- Clear transaction review: before any future signature, show chain, recipient, asset, amount, and estimated network fee.
- No fake balances or fabricated transaction history.
- Start with one network and add functionality only after testing.
