#!/usr/bin/env bash
set -euo pipefail

# Reproducible SOP Chain scaffold. This creates a real Cosmos SDK application
# source tree; it does not start validators or launch a public network.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IGNITE_VERSION="v29.10.1"
IGNITE_URL="https://github.com/ignite/cli/releases/download/${IGNITE_VERSION}/ignite_29.10.1_linux_amd64.tar.gz"
IGNITE_SHA256="33caf7fd24d10aecad7654536fabb3416d9d222ec1e667452de4cc1ec16a26f7"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if ! command -v go >/dev/null 2>&1; then
  echo "Go is required. Install the Go version supported by Ignite CLI v${IGNITE_VERSION}." >&2
  exit 1
fi

if [ ! -x "$ROOT/.tools/ignite" ]; then
  mkdir -p "$ROOT/.tools"
  curl -fsSL "$IGNITE_URL" -o "$TMP/ignite.tar.gz"
  echo "${IGNITE_SHA256}  $TMP/ignite.tar.gz" | sha256sum -c -
  tar -xzf "$TMP/ignite.tar.gz" -C "$TMP"
  BIN="$(find "$TMP" -type f -name ignite -perm -u+x | head -n 1)"
  test -n "$BIN"
  install -m 0755 "$BIN" "$ROOT/.tools/ignite"
fi

"$ROOT/.tools/ignite" version
if [ -e "$ROOT/chain/generated" ]; then
  echo "chain/generated already exists. Move it away before regenerating." >&2
  exit 1
fi

"$ROOT/.tools/ignite" scaffold chain github.com/trepsir-jpg/sop-chain \
  --path "$ROOT/chain/generated" \
  --address-prefix sop \
  --default-denom usop \
  --coin-type 118 \
  --minimal \
  --skip-git

echo
echo "SOP Chain application scaffold created at chain/generated."
echo "Next: review generated modules and genesis defaults before any testnet launch."
