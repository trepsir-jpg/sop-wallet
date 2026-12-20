# SOP Cloud API (deployment scaffold)

This is a Cloudflare Workers + D1 scaffold for the SOP experimental test network.

## Security model
- GitHub OAuth verifies the real GitHub user through GitHub's API.
- Only the exact GitHub login `trepsir-jpg` receives the admin role.
- Sessions are random, stored as SHA-256 hashes in D1, and sent in Secure, HttpOnly cookies.
- No admin token is embedded in the website or browser code.
- SOP remains an experimental test asset with no monetary value.

## Important: deployment is not automatic
A Cloudflare account, a D1 database, and a GitHub OAuth App are required. These are account-level resources and cannot be created from this repository connection.

## One-time setup
1. Create a Cloudflare D1 database named `sop-chain` and put its database ID into `wrangler.toml`.
2. Deploy the Worker once to obtain its `*.workers.dev` URL.
3. Create a GitHub OAuth App. Set its callback URL to `https://YOUR-WORKER.workers.dev/auth/callback`.
4. Set Worker secrets/variables:
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `GITHUB_CALLBACK_URL` = the callback URL above.
5. Redeploy the Worker.

## API
- `GET /auth/github` — start GitHub login
- `GET /auth/callback` — OAuth callback
- `GET /auth/me` — current session
- `POST /auth/logout` — clear session cookie
- `GET /health`, `GET /chain`, `GET /balance/:address`
- `POST /transactions`
- Admin-only: `GET /admin/state`, `POST /admin/mint`, `POST /admin/freeze`, `POST /admin/settings`

The Worker currently provides the server foundation. The static GitHub Pages UI is not connected to this cloud API yet; do not treat deployment as a completed launch. Before use, add OAuth state-cookie/CSRF validation, rate limits, durable transaction atomicity, and independent security tests/audit. This is not a production blockchain and must never custody real funds.
