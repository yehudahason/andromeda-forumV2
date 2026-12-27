# Andromeda Forum V2 — Go API

The uploaded Go API has been reorganized into packages, keeping its routes, queries,
response types, validation logic, and existing behavior intact. The original `go.mod`
and `go.sum` are unchanged.

## Layout

```text
andromeda-forumV2/
├── cmd/
│   └── api/
│       └── main.go                 # App startup, database/JWKS initialization
├── internal/
│   ├── auth/
│   │   └── auth.go                # Supabase JWT/JWKS verification + current user
│   ├── handlers/
│   │   ├── handler.go             # Shared handler dependencies (DB, logger, auth)
│   │   ├── forums.go              # Forum API
│   │   ├── threads.go             # Thread API
│   │   ├── replies.go             # Reply API
│   │   ├── follows.go             # Follow/unfollow API
│   │   ├── posts.go               # Latest posts API
│   │   ├── notifications.go       # Notification helpers
│   │   ├── private_messages.go    # Private messaging API
│   │   ├── users.go               # User and /api/me API
│   │   ├── uploads.go             # Image upload HTTP endpoint
│   │   └── admin.go               # Administrative delete endpoint
│   ├── models/
│   │   └── models.go              # Shared request and response types
│   ├── server/
│   │   ├── routes.go              # HTTP method and path registration
│   │   ├── loggerMiddleware.go
│   │   ├── recoverMiddleware.go
│   │   ├── corsMiddleware.go
│   │   └── response_writer.go
│   └── storage/
│       └── r2.go                  # Cloudflare R2 client and upload utilities
├── go.mod
├── go.sum
└── README.md
```

## Run

Use the Go version stated in `go.mod` (Go 1.26.5) and supply your existing
`.env` in the project root, then run:

```bash
go mod download
go run ./cmd/api
```

To build the binary:

```bash
go build -o api ./cmd/api
```

The server still listens on `:4000` and loads `.env` from its working directory.

## Existing environment configuration

The code reads these environment variables (copy their existing values from your deployment):

- `DATABASE_URL`
- `JWKS_URL`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_ENDPOINT`
- `R2_BUCKET`
- `R2_PUBLIC_URL`

Do not commit `.env` or credentials to version control.

## Rate limiting behind Cloudflare and Nginx Proxy Manager

The page limiter (30 API GET/HEAD requests per minute) and the admin password
limiter (5 attempts per rolling hour) use the same client IP resolver. By
default they use the actual TCP connection peer, not user-supplied headers.

If the Go API runs behind a reverse proxy, set the **actual immediate proxy
address seen by Go** in the backend `.env` (the address below is an example,
not a deployment default):

```dotenv
TRUSTED_PROXY_CIDRS=172.18.0.2
```

Multiple exact IP addresses or dedicated proxy-only CIDRs can be separated by
commas. Leave the variable empty when connecting directly to Go. Do not trust
a whole Docker/LAN subnet containing unrelated services or arbitrary clients;
use a stable address for your proxy. Invalid entries and all-address CIDRs
cause startup to fail rather than silently weakening trust.

For Cloudflare → Nginx Proxy Manager → Go:

1. Restrict access to Go's port 4000 to the reverse proxy; prevent direct
   public access. Authenticate traffic from Cloudflare to your origin
   (e.g. zone-specific Authenticated Origin Pulls).
2. Have Nginx restore the visitor address from `CF-Connecting-IP` **only**
   for verified Cloudflare connections. In Nginx this means trusted Cloudflare
   ranges in `set_real_ip_from` and `real_ip_header CF-Connecting-IP;`.
   See [Cloudflare's origin IP restoration guide](https://developers.cloudflare.com/support/troubleshooting/restoring-visitor-ips/restoring-original-visitor-ips/)
   and [NPM advanced configuration](https://nginxproxymanager.com/advanced-config/).
3. Verify the effective Nginx Proxy Manager configuration (for example with
   `nginx -T` in the proxy container): its upstream request must **overwrite**
   `X-Real-IP` with the verified visitor address:

   ```nginx
   proxy_set_header X-Real-IP $remote_addr;
   ```

   Do not add a duplicate header if NPM already sets it. Keep Cloudflare's
   ranges up to date. Never forward a raw client-supplied `X-Real-IP`.
4. Restart Go with the configured proxy address. In staging, verify that two
   clients on different public IPs receive separate rate-limit budgets.

Go only accepts a single valid `X-Real-IP` from a configured trusted peer.
Missing or malformed headers fall back to the socket peer. `X-Forwarded-For`
and `CF-Connecting-IP` are intentionally ignored by the application itself.

## Send email over SMTP

Set these values in the backend `.env` to use the Mailgun SMTP server configured
in `supabase/config.toml`:

```dotenv
SMTP_HOST=smtp.eu.mailgun.org
SMTP_PORT=587
SMTP_ADMIN_EMAIL=postmaster@your-mailgun-domain.example
SMTP_SENDER_NAME="Pitron Halomot"
MAILGUN_KEY=
```

Use your Mailgun **SMTP password** for `MAILGUN_KEY` or `SMTP_PASSWORD`. Set
`SMTP_USER` if your SMTP login differs from `SMTP_ADMIN_EMAIL`. The backend uses
STARTTLS on port 587 and implicit TLS on port 465.

`POST /api/admin/email` requires a signed-in admin's Supabase access token.
Send a single recipient, a subject, and a plain-text message:

```bash
curl -X POST http://localhost:4000/api/admin/email \
  -H "Authorization: Bearer ${ADMIN_ACCESS_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"to":"recipient@example.com","subject":"Test email","text":"Hello from Pitron."}'
```

The endpoint returns `204 No Content` when the SMTP server accepts the message
and `503 Service Unavailable` when SMTP is unconfigured.

### Notification emails

The **All Notifications** page lets each user control emails for thread replies
and private messages separately. Both are on by default for accounts without
saved choices. The Go server emails new notifications to the recipient's
confirmed account address with a link to the notification.
Set `NOTIFICATION_EMAIL_BASE_URL` in the backend `.env` to the public frontend
URL before starting the notification email worker.

For a database that already has the baseline migration, apply just the new
schema section once from the repository root with `DATABASE_URL` set:

```bash
sed -n '/^-- BEGIN NOTIFICATION EMAIL$/,/^-- END NOTIFICATION EMAIL$/p' \
  supabase/migrations/20261003201000_forum_documented.sql \
  | psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f -
```

If the notification email tables and trigger are already installed, update the
column defaults and trigger function instead. This preserves saved choices:

```bash
{
  printf '%s\n' 'ALTER TABLE public.notification_email_preferences ALTER COLUMN thread_replies SET DEFAULT TRUE, ALTER COLUMN private_messages SET DEFAULT TRUE;'
  sed -n '/^CREATE OR REPLACE FUNCTION public\.queue_notification_email()/,/^\$\$;$/p' \
    supabase/migrations/20261003201000_forum_documented.sql
} | psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f -
```

## Banned user role

In the admin user list, set a user's role to `banned` to block sign-in, token
refresh, and authenticated API access while preserving their account and forum
data. Assign an active role to restore access.

Apply the `20261214120000_banned_user_role.sql` migration before deploying this
feature. For hosted Supabase, enable the Postgres Custom Access Token Hook
under Authentication → Hooks and select `public.forum_access_token_hook`.
If the project already uses a Custom Access Token Hook, add the ban check to
that function before deploying.

For local Supabase, use this section in `supabase/config.toml`.

```toml
[auth.hook.custom_access_token]
enabled = true
uri = "pg-functions://postgres/public/forum_access_token_hook"
```

## Migration notes

- `package main` now only contains startup code in `cmd/api/main.go`.
- Shared types live in `internal/models` (for example `models.User`, `models.Forum`).
- Handlers are methods of `*handlers.Handler`. They receive the database pool,
  logger, and authentication service explicitly instead of importing globals
  from `main`.
- To add an endpoint: implement a method in `internal/handlers`, then register
  it in `internal/server/routes.go`.
- No database migrations were modified or required by this code reorganization.

## Validation

All Go files passed `gofmt` and local Go AST parsing. A structural check found
no missing handler methods, duplicate method declarations, or unused imports.
The 30 HTTP route registrations and all 190 Go raw string literals were compared
with the uploads and found unchanged.

A full `go test ./...` could not be run in the refactoring environment because
Go 1.26.5 and the module dependencies were not installed and outbound
module downloads were unavailable. Please run the build and test commands
in your normal Go environment.
