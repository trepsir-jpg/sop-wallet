#!/usr/bin/env bash
set -euo pipefail

# Validate the public SOP testnet genesis before publishing it.
# This script intentionally does not create keys, mint funds, or edit genesis.
GENESIS="${1:-}"
if [ -z "$GENESIS" ] || [ ! -f "$GENESIS" ]; then
  echo "Usage: $0 /path/to/config/genesis.json" >&2
  exit 2
fi
if ! command -v jq >/dev/null 2>&1; then
  echo "jq is required." >&2
  exit 2
fi

fail() { echo "GENESIS INVALID: $*" >&2; exit 1; }

CHAIN_ID="$(jq -r '.chain_id // empty' "$GENESIS")"
[ "$CHAIN_ID" = "sop-testnet-1" ] || fail "expected chain_id sop-testnet-1, got '${CHAIN_ID:-<missing>}'"

BOND_DENOM="$(jq -r '.app_state.staking.params.bond_denom // empty' "$GENESIS")"
[ "$BOND_DENOM" = "usop" ] || fail "staking bond_denom must be usop, got '${BOND_DENOM:-<missing>}'"

jq -e '
  [.app_state.bank.denom_metadata[]? | select(.base == "usop")] as $m
  | ($m | length) == 1
    and $m[0].display == "SOP"
    and ([$m[0].denom_units[]? | select(.denom == "usop" and .exponent == 0)] | length) == 1
    and ([$m[0].denom_units[]? | select(.denom == "SOP" and .exponent == 8)] | length) == 1
' "$GENESIS" >/dev/null || fail "bank metadata must define usop as base and SOP with exponent 8"

echo "GENESIS VALID"
echo "chain_id: $CHAIN_ID"
echo "bond denomination: $BOND_DENOM"
echo "display denomination: SOP (8 decimal places)"
echo "This validates configuration only; it does not certify the chain or validator set."
