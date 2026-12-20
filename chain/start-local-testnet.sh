#!/usr/bin/env bash
set -euo pipefail
# One-validator local testnet for integration only. Not a public/decentralized network.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${SOPD_BIN:-$ROOT/chain/generated/build/sop-chaind}"
HOME_DIR="${SOPD_HOME:-$HOME/.sopd-local}"
CHAIN_ID="sop-testnet-1"
MONIKER="${SOPD_MONIKER:-sop-local-validator}"
if [ ! -x "$BIN" ]; then echo "Missing $BIN. Run chain/bootstrap.sh and build chain/generated first." >&2; exit 1; fi
if [ -e "$HOME_DIR/config/genesis.json" ]; then echo "Home already initialized: $HOME_DIR. Set SOPD_HOME to a new empty directory." >&2; exit 1; fi
"$BIN" init "$MONIKER" --chain-id "$CHAIN_ID" --home "$HOME_DIR" >/dev/null
KEY_JSON="$("$BIN" keys add validator --keyring-backend test --home "$HOME_DIR" --output json)"
ADDRESS="$(printf '%s' "$KEY_JSON" | jq -r '.address // empty')"
if [ -z "$ADDRESS" ]; then echo "Could not read validator address." >&2; exit 1; fi
# Test-only genesis funds, no monetary value and not production tokenomics.
"$BIN" genesis add-genesis-account "$ADDRESS" 1000000000000usop --home "$HOME_DIR"
"$BIN" genesis gentx validator 100000000usop --chain-id "$CHAIN_ID" --keyring-backend test --home "$HOME_DIR"
"$BIN" genesis collect-gentxs --home "$HOME_DIR"
jq '.app_state.staking.params.bond_denom = "usop" | .app_state.bank.denom_metadata = ([.app_state.bank.denom_metadata[]? | select(.base != "usop")] + [{"description":"SOP native test token","denom_units":[{"denom":"usop","exponent":0,"aliases":["microsop"]},{"denom":"SOP","exponent":8}],"base":"usop","display":"SOP","name":"SOP","symbol":"SOP"}])' "$HOME_DIR/config/genesis.json" > "$HOME_DIR/config/genesis.json.tmp"
mv "$HOME_DIR/config/genesis.json.tmp" "$HOME_DIR/config/genesis.json"
bash "$ROOT/chain/verify-genesis.sh" "$HOME_DIR/config/genesis.json"
sed -i 's/^enable = false/enable = true/' "$HOME_DIR/config/app.toml"
sed -i 's#^address = "tcp://localhost:1317"#address = "tcp://127.0.0.1:1317"#' "$HOME_DIR/config/app.toml"
echo "Local single-validator SOP testnet: REST http://127.0.0.1:1317; CometBFT RPC http://127.0.0.1:26657"
echo "Local-only test chain. Do not expose its validator key or treat tokens as assets."
exec "$BIN" start --home "$HOME_DIR"
