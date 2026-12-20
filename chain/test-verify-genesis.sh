#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cat > "$TMP/valid.json" <<'JSON'
{
  "chain_id": "sop-testnet-1",
  "app_state": {
    "staking": {"params": {"bond_denom": "usop"}},
    "bank": {
      "denom_metadata": [{
        "base": "usop",
        "display": "SOP",
        "denom_units": [
          {"denom": "usop", "exponent": 0},
          {"denom": "SOP", "exponent": 8}
        ]
      }]
    }
  }
}
JSON

bash "$ROOT/chain/verify-genesis.sh" "$TMP/valid.json" >/dev/null

jq '.chain_id = "wrong-chain"' "$TMP/valid.json" > "$TMP/wrong-chain.json"
if bash "$ROOT/chain/verify-genesis.sh" "$TMP/wrong-chain.json" >/dev/null 2>&1; then
  echo "Expected wrong chain ID to fail" >&2
  exit 1
fi

jq '.app_state.staking.params.bond_denom = "uatom"' "$TMP/valid.json" > "$TMP/wrong-denom.json"
if bash "$ROOT/chain/verify-genesis.sh" "$TMP/wrong-denom.json" >/dev/null 2>&1; then
  echo "Expected wrong staking denomination to fail" >&2
  exit 1
fi

jq '.app_state.bank.denom_metadata[0].denom_units[1].exponent = 6' "$TMP/valid.json" > "$TMP/wrong-exponent.json"
if bash "$ROOT/chain/verify-genesis.sh" "$TMP/wrong-exponent.json" >/dev/null 2>&1; then
  echo "Expected wrong display exponent to fail" >&2
  exit 1
fi

echo "Genesis validator tests passed."
