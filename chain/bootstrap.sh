#!/usr/bin/env bash
set -euo pipefail

# Reproducible SOP Chain scaffold. This creates a real Cosmos SDK application
# source tree; it does not start validators or launch a public network.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IGNITE_VERSION="v29.10.1"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if ! command -v go >/dev/null 2>&1; then
  echo "Go is required. Install the Go version supported by Ignite CLI v${IGNITE_VERSION}." >&2
  exit 1
fi

if [ ! -x "$ROOT/.tools/ignite" ]; then
  mkdir -p "$ROOT/.tools"
  # Build from the tagged source: the v29.10.1 release archive was found to
  # contain a v30 prerelease binary, so do not trust that mismatched artifact.
  GOBIN="$ROOT/.tools" go install "github.com/ignite/cli/v29/ignite/cmd/ignite@${IGNITE_VERSION}"
fi

VERSION_OUTPUT="$("$ROOT/.tools/ignite" version)"
printf "%s\n" "$VERSION_OUTPUT"
if ! printf "%s\n" "$VERSION_OUTPUT" | grep -q "v29.10.1"; then
  echo "Expected Ignite CLI ${IGNITE_VERSION}; refusing to scaffold with another version." >&2
  exit 1
fi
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
