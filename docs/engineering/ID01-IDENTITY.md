# Local OIDC identity (ID01 / ID02)

The server uses OpenID Connect authorization code flow with PKCE S256 through
`openid-client` v6. It creates an internal account for the validated
`(issuer, subject)` pair. Email, display name, username, provider access tokens,
and browser input do not select or merge accounts. Re-entering through the same
issuer and subject resolves to the same persisted account.

Each login attempt gets random state, nonce, PKCE verifier, and a separate
browser-binding cookie. The database stores a digest of state, the nonce and
verifier, a digest of the browser binding, and a five-minute expiry. The callback
consumes the flow exactly once before exchanging the code. The OIDC client checks
the issuer, audience, expiry, state, nonce and PKCE, and explicitly enables JWS
signature verification with the provider JWKS. The handler also requires a
nonempty subject and exact issuer. Redirect URI is fixed at
`/auth/callback` under the configured public origin. It never uses the incoming
Host header.

The server creates a 256-bit opaque session token and persists only its SHA-256
digest with the account foreign key, creation/expiry timestamps and revocation
state. Login rotates the current browser's session. `/auth/session` checks the
session row in PostgreSQL on every request and returns only the internal account
ID. `POST /auth/logout` revokes the current session and clears the cookie. Unsafe
HTTP methods require an exact matching Origin. Cookies are HttpOnly, host-only,
SameSite=Lax and Path `/`; Secure is enabled for HTTPS origins and disabled only
for the configured loopback HTTP fixture. No provider token is sent to or stored
in the browser.

Configure all of `DATABASE_URL`, `OIDC_ISSUER`, `OIDC_CLIENT_ID`,
`OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, and `PUBLIC_ORIGIN` to enable identity.
The server rejects partial configuration, a missing database, an inexact public
origin, or any callback URI except the fixed callback on that origin. HTTP is
accepted only when both the issuer and public origin are loopback URLs.

Production startup correction — 2026-10-28: `NODE_ENV=production` now requires
a nonblank `DATABASE_URL` and the complete validated OIDC configuration above.
The server refuses missing game dependencies before constructing or listening
on the app, rather than starting a health-only server that reports ready.
Nonproduction retains the optional identity/database setup used by local tools.
Focused config/app checks pass (12 tests); an actual process with missing
production settings exits with the configuration refusal. A new real
database-down/issuer journey and deployment are NOT_RUN.

The 2026-11-06 post-review correction trims `DATABASE_URL` and normalizes an empty
result to missing before checking identity or encounter-fixture requirements.
With configured OIDC, absent, empty and whitespace-only values refuse startup
in every environment. Previously development/test could retain an identity
configuration while omitting database-backed routes and reporting health-only
readiness200. Production already refused that configuration at its later guard.
Valid padded URLs still normalize to their trimmed value. Regression and actual
entry-process results are recorded in the
[launch follow-up](M1_LOCAL_PLAYTEST.md#post-review-blank-database-correction--2026-11-06).

When identity is enabled, `/health/ready` checks the required identity tables and
columns without reading account data or applying migrations. Missing schema
returns 503. With identity disabled, the database-only readiness probe remains.

## Isolated local fixture

The fixture uses the official Dex v2.41.1 image at verified OCI index digest
`sha256:bc7cfce7c17f52864e2bb2a4dc1d2f86a41e3019f6d42e81d92a301fad0c8a1d`
and the official PostgreSQL 17.6 Alpine image at verified OCI index digest
`sha256:ef257d85f76e48da1c64832459b59fcaba1a4dac97bf5d7450c77753542eee94`.
Dex's fixture uses SQLite on the named volume `warwrit-alpha-identity-dex`;
Warwrit account/session state uses PostgreSQL on the separate named volume
`warwrit-alpha-identity-postgres`. Both containers are in Compose project
`warwrit-alpha-identity`, and both ports bind only to loopback:

- PostgreSQL: `127.0.0.1:55433`
- Dex: `127.0.0.1:5557`
- Fastify: `127.0.0.1:3107`

Run the isolated fixture with:

```sh
bash scripts/identity-local.sh up
DATABASE_URL=postgres://warwrit:warwrit-local-only@127.0.0.1:55433/warwrit pnpm db:migrate:up
bash scripts/identity-local.sh server
```

Open `http://127.0.0.1:3107/auth/login` and sign in as either fixture user:

| Login email               | Local fixture password |
| ------------------------- | ---------------------- |
| `player-one@example.test` | `local-only-pass-one`  |
| `player-two@example.test` | `local-only-pass-two`  |

These credentials are test-only and must not be reused. Confirm
`GET /auth/session` returns an internal account ID, restart Fastify and confirm
the same account ID is returned after signing in again, then log out and confirm
the session endpoint returns 401. The browser session cookie must be HttpOnly,
host-only and absent from local/session storage. Do not include cookies, codes,
state, secrets or tokens in evidence.

`bash scripts/identity-local.sh stop` stops only these two services and retains
both named volumes. It does not remove data. Never run global Compose cleanup for
this fixture.

The Dex fixture demonstrates local standards-based OIDC only. Sign-in with an
external provider, lost-password recovery, provider linking/account merging,
company ownership or recovery, and advertising are outside ID01/ID02 and remain
`NOT_RUN` here. The application has no password login or company-creation path.

## Verification record

The final writer tree passed server build and typecheck, the focused server
config/app/auth tests (8/8), `git diff --check`, Compose configuration parsing,
and launcher shell syntax. The opt-in integration spec passed against the
separate migrated PostgreSQL database using a local RSA test issuer; it verifies
signed-token validation, issuer/audience/nonce/expiry rejection, PKCE,
state/browser binding, one-use callback, unchanged account and session row totals
across rejected callbacks, concurrent unique account creation, discovery retry,
session expiry, logout and Origin rejection. It is not evidence of an external
identity provider or lost-password recovery.

On 2026-09-28, the parent repeated the browser journey on frozen code
`79c6b0cf4ed69c58d94d6ff5c0e5b9df1904e6f0` (tree
`e04f84c3f78483407d028da1e7b107896223171b`) after independent Sol review.
Both existing Chrome/Dex sessions survived a real Fastify process restart with
the same distinct accounts. Logging out the first returned 204 and its session
then returned 401; the second remained authenticated. Signing in through the Dex
form restored the first account, with empty local/session storage. The opt-in
PostgreSQL integration spec passed again. A real empty-schema probe returned 503
with identity enabled and 200 with identity disabled; the migrated database
returned 200 with identity enabled. These are local fixture results, not
external-provider, lost-credential recovery or company-persistence evidence.

## Four local company profiles

Owner request, 2026-10-29; publication scope confirmed 2026-10-30. In development
with a loopback HTTP listener/origin, `GET /auth/local-companies` advertises slots
1–4 and `POST /auth/local-companies` accepts only `{ companyNumber: 1|2|3|4 }`.
Unsafe-method Origin checks apply before session creation. The identities use the
reserved issuer `urn:warwrit:local-test-company` and fixed numbered subjects;
they cannot select or merge an OIDC account. Account upsert, previous-browser
session revocation and new session persistence share one transaction using the
same helper as OIDC. The ordinary HttpOnly/SameSite cookie and expiry apply.

These routes are absent outside explicit `NODE_ENV=development` plus local
listener/origin configuration, and are additionally unavailable in a production
process even if handed a manually enabled option. The Vite production UI never
requests their capability. The client creates each first-use company through the
ordinary authenticated opening/command endpoints; later logins do not reset it.
No additional privilege, provider request, schema or saved-company mutation is
introduced by session entry itself. This is local test functionality, not a
production account-login or recovery method.

## Return from an unfinished sign-in

[Access 5.1](../work-packages/BETA-READINESS.md) · Traces 1–2. A player
following the normal login link can end up on a JSON error page with no
way to start again. On the first screen explain closed access, first
company creation and returning with the same account. Keep the approved
character illustration separate from the form and preserve landscape
controls. Do not promise public registration or invent a support address.

For a browser document request, send provider discovery failure or
unsuccessful callback back to the configured public game origin. Use
only a fixed retry or unavailable marker. Do not forward provider text,
codes, state, destination URLs or credentials. Do not create a session.
Keep the existing JSON status for non-navigation requests and preserve
the same browser binding, expiry, consumption and issuer validation.
The web screen must explain how to retry with a fresh flow and remove
the marker from browser history. The marker grants no access. A valid
existing session continues to determine ownership.

Check unavailable discovery, interrupted or expired callback, retry,
valid owner readback and logout. Include the same cancellation in the
isolated OIDC integration suite and verify that it cannot be consumed
again. External invitation delivery and account recovery remain separate
owner decisions.

**Local result, 2026-12-19.** On Chrome 159 the [built entry screen](evidence/first-company-20261219/production-entry.jpg)
showed only «Войти». On the development server, a rejected callback
returned to the game, cleared the marker and allowed a fresh Dex sign-in
to the same company. The isolated PostgreSQL OIDC test passed discovery
failure, cancelled authorization, spent state, successful login and logout.
The built preview check covered presentation only. Invitations, recovery
and a deployed provider remain open under 5.1.
