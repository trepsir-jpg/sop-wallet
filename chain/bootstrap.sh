#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IGNITE_VERSION="v29.10.1"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
if ! command -v go >/dev/null 2>&1 || ! command -v git >/dev/null 2>&1; then echo "Go and Git are required." >&2; exit 1; fi
if [ ! -x "$ROOT/.tools/ignite" ]; then
  mkdir -p "$ROOT/.tools"
  git clone --depth 1 --branch "$IGNITE_VERSION" https://github.com/ignite/cli.git "$TMP/ignite-src"
  MODULE_GO_MOD="$(grep -rl '^module github.com/ignite/cli/v29$' "$TMP/ignite-src" --include=go.mod | head -n 1)"
  if [ -z "$MODULE_GO_MOD" ]; then echo "Could not locate Ignite v29 Go module in tagged source." >&2; exit 1; fi
  MODULE_DIR="$(dirname "$MODULE_GO_MOD")"
  (cd "$MODULE_DIR" && go build -trimpath -o "$ROOT/.tools/ignite" ./ignite/cmd/ignite)
fi
VERSION_OUTPUT="$("$ROOT/.tools/ignite" version)"
printf '%s\n' "$VERSION_OUTPUT"
if ! printf '%s\n' "$VERSION_OUTPUT" | grep -q "$IGNITE_VERSION"; then echo "Expected Ignite CLI $IGNITE_VERSION; refusing to scaffold." >&2; exit 1; fi
if [ -e "$ROOT/chain/generated" ]; then echo "chain/generated already exists. Move it away before regenerating." >&2; exit 1; fi
"$ROOT/.tools/ignite" scaffold chain github.com/trepsir-jpg/sop-chain \
  --path "$ROOT/chain/generated" --address-prefix sop --default-denom usop --coin-type 118 --minimal --skip-git
echo
echo "SOP Chain application scaffold created at chain/generated."
echo "Review generated modules and genesis defaults before any public testnet launch."
