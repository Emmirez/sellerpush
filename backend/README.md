# SellerPush API (backend)

Node.js + Express + MongoDB (Mongoose) REST API and Socket.io server for SellerPush: wallets on a double-entry ledger, assisted deposits, manual withdrawals, transfers, investment campaigns and settlements, referrals, premium seller tools, KYC, live chat, tickets, reports, disputes and the full admin dashboard.

JavaScript with ES modules (`"type": "module"`). Node **20+** required (Node 22 recommended).

---

## 1. Project structure

```
backend/
├── src/
│   ├── server.js              Entry point: env check → DB → seed → HTTP + Socket.io → cron jobs
│   ├── app.js                 Express app (helmet, CORS, cookies, rate limits, routes, errors)
│   ├── config/                env.js (all env vars, validated at boot), db.js (replica-set detection)
│   ├── models/                Mongoose schemas
│   │   ├── User.js            Members and admins
│   │   ├── auth.js            Devices, sessions, verification codes, password resets, blocks, push subs
│   │   ├── finance.js         Wallet, LedgerEntry (immutable), Transaction, Currency, withdrawal methods, reconciliation
│   │   ├── campaign.js        Category, Campaign, Investment, entries, settlements, cancellations, watchlist
│   │   ├── growth.js          Referrals, bonuses, flags, terms, subscription plans, seller-tool records
│   │   ├── support.js         KYC, chats, tickets, member reports, disputes
│   │   └── system.js          Notifications, restrictions, warnings, security events, audit, settings, CMS, monitoring, backups
│   ├── services/              Business logic (ledger, money, campaigns, referrals, fx, email, storage, notify, backup…)
│   ├── controllers/           Member/public handlers; controllers/admin/ for the admin dashboard
│   ├── routes/                index.js (public, auth, account, member) and admin.js
│   ├── middleware/            auth.js (sessions, permissions, 2FA/password checks), common.js (uploads, errors, maintenance)
│   ├── sockets/io.js          Live chat + staff presence (cookie-authenticated)
│   ├── jobs/scheduler.js      Cron: FX, campaign close/maturity, referrals, subscriptions, expiries, reconciliation, backups
│   ├── scripts/               seedData.js (idempotent seed), seed.js (manual run)
│   └── utils/                 money (integer cents), crypto (AES-256-GCM, HMAC), validation, helpers, logger
├── tests/                     node:test + supertest integration tests (in-memory MongoDB replica set)
├── .env.example
└── package.json
```

## 2. How money is handled

- All amounts are stored as **integer cents (USD)**; the API accepts and returns dollars.
- Every movement is a **balanced double-entry journal** in `LedgerEntry`. Entries cannot be edited or deleted — mistakes are corrected with reversals or Super Admin adjustments.
- Wallet balances are updated in the same MongoDB **transaction** with conditional updates, so a balance can never go negative and concurrent requests cannot overspend.
- Reconciliation runs after each transaction and fully every day at 04:00 UTC. A mismatch freezes the affected wallet operations and alerts the Super Admin.
- USD is the base currency. Local-currency values come from open.er-api.com (refreshed daily at 02:00 UTC); admins can override rates, and every change is logged.

> **MongoDB must run as a replica set** (all MongoDB Atlas clusters, including the free tier, do). On a standalone local `mongod` the API refuses to start unless `ALLOW_NO_TRANSACTIONS=true` (development only).

## 3. Installation

```bash
cd backend
npm install
cp .env.example .env        # then fill in the values (see section 4)
npm run dev                 # http://localhost:5000  (auto-restarts on change)
```

Production: `npm start`.

On first start the seed creates the Super Admin, currencies, categories, CMS defaults (draft and published), 11 testimonial slots, FAQs, the three seller-tool plans, referral terms v1 and the withdrawal methods. Seeding is idempotent, so restarts never duplicate or overwrite data. To run it manually: `npm run seed`.

### Local MongoDB as a replica set (if you don't use Atlas)

```bash
mongod --replSet rs0 --dbpath ./data --port 27017
mongosh --eval "rs.initiate()"
# MONGODB_URI=mongodb://127.0.0.1:27017/sellerpush?replicaSet=rs0
```

## 4. Environment variables

All variables are listed with placeholders in `.env.example`. The API validates them at boot and stops with a clear message if something required is missing.

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string (replica set) |
| `JWT_SECRET` | yes | Signs session cookies (32+ chars) |
| `HMAC_SECRET` | yes | Hashes verification codes, recovery codes and tokens |
| `ENCRYPTION_KEY` | yes | 64 hex chars; AES-256-GCM for 2FA secrets, KYC files and backups |
| `CLIENT_URLS` | yes | Allowed frontend origins (comma-separated) |
| `SITE_URL` / `API_PUBLIC_URL` | yes | Public URLs used in emails and file links |
| `COOKIE_DOMAIN` | prod | e.g. `.selllerpushapp.co` so the site and API share the session |
| `TRUST_PROXY` | prod | `1` on Render or behind any proxy |
| `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` / `SUPER_ADMIN_NAME` | yes | Super Admin seed (bcrypt-hashed, never hard-coded) |
| `SUPER_ADMIN_RECOVERY` | no | `true` for a single restart to reset Super Admin credentials |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | prod | Transactional email |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | prod | File storage |
| `FX_API_URL`, `FX_REFRESH_CRON` | no | Exchange-rate source and schedule |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | no | Web push notifications |
| `BACKUP_DIR`, `BACKUP_RETENTION_DAYS`, `BACKUP_CRON` | no | Encrypted daily backups (default 30-day retention) |
| `LOCAL_UPLOADS_DIR` | no | Upload folder when Cloudinary is not configured (development) |
| `DISABLE_CRON`, `ALLOW_NO_TRANSACTIONS` | dev | Development switches only |

**Development without Brevo:** emails are not sent. Verification and device codes are printed to the server console instead, so you can register and sign in locally.

Never commit `.env`. Secrets are never sent to the frontend, and the logger redacts password, code, token and secret fields.

## 5. Connecting the frontend

The frontend calls `VITE_API_URL` (default `/api/v1`) with cookies (`credentials: 'include'`) and the headers `X-Requested-With: SellerPush` and `X-Device-Id`.

**Development:** run this API on port 5000 and the frontend with `npm run dev` on port 5173. Vite proxies `/api` and `/socket.io` to `http://localhost:5000`, so no CORS setup is needed. Keep `CLIENT_URLS=http://localhost:5173`.

**Production (example: site `selllerpushapp.co`, API `api.selllerpushapp.co`):**

| Backend | Frontend |
|---|---|
| `CLIENT_URLS=https://selllerpushapp.co,https://www.selllerpushapp.co` | `VITE_API_URL=https://api.selllerpushapp.co/api/v1` |
| `SITE_URL=https://selllerpushapp.co` | `VITE_SOCKET_URL=https://api.selllerpushapp.co` |
| `API_PUBLIC_URL=https://api.selllerpushapp.co` | `VITE_SITE_URL=https://selllerpushapp.co` |
| `COOKIE_DOMAIN=.selllerpushapp.co`, `TRUST_PROXY=1` | `VITE_VAPID_PUBLIC_KEY=<same public key>` |

The session cookie is `httpOnly`, `Secure` in production and `SameSite=Lax`. Both hosts must be on the same parent domain.

## 6. Deploying (Render)

1. Create a **Web Service** from the `backend` folder with build command `npm install` and start command `npm start`.
2. Add every variable from section 4 with `NODE_ENV=production` and `TRUST_PROXY=1`.
3. Attach a **persistent disk** (for example at `/var/data`) and set `BACKUP_DIR=/var/data/backups`. Also enable Atlas cloud backups.
4. Health check path: `/health`.
5. Point `api.selllerpushapp.co` at the service, then deploy the frontend with the matching `VITE_*` values.

Run **one instance** so cron jobs don't run twice. To scale out, set `DISABLE_CRON=true` on every instance except one.

## 7. Scheduled jobs (UTC)

| Job | When |
|---|---|
| Exchange-rate refresh | 02:00 daily (`FX_REFRESH_CRON`) |
| Encrypted backup + retention cleanup | 03:00 daily (`BACKUP_CRON`) |
| Full ledger reconciliation | 04:00 daily |
| Campaign closing, maturity settlement calculation, watchlist "closing soon" alerts | every 10 min |
| Temporary suspensions and restrictions ending; Recently Deleted (30 days) cleanup | every 15 min |
| Referral bonus expiry and reminders; scheduled programme start and stop | hourly |
| Subscription renewal notices, opt-in auto-renewals, expiry | hourly |

Settlements are only **calculated** automatically. Paying them always needs Super Admin approval with password.

## 8. Super Admin

- The account is created from `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` on first boot. Changing those env vars later does **not** change the account.
- **Lost access:** set the new email and password in env, set `SUPER_ADMIN_RECOVERY=true`, restart once, sign in, then remove `SUPER_ADMIN_RECOVERY` and restart again. All existing sessions are signed out.
- Only the Super Admin can approve financial adjustments, reversals, settlements, campaign publishing and cancellations, see KYC, restore backups and create other admins. Other admins get permission-based roles. Invited admins verify their email through a set-password link before they can sign in.

## 9. Tests

```bash
npm test
```

The tests start an in-memory MongoDB replica set (mongodb-memory-server) and exercise the real API:

- Auth and new-device verification, CAPTCHA, CSRF header, permissions.
- Deposit approval and duplicate payment references.
- Withdrawal reserve and release, and the KYC gate.
- Transfers and overdraft protection.
- Ledger negative-balance and unbalanced-journal guards.
- Investment limits and cooling-off cancellation.
- Settlements: duplicate-proof and capped at verified campaign funds.
- Referrals, reversals with reconciliation, and CMS publish.
- A sweep of every admin and member GET endpoint.

If your network blocks the MongoDB binary download, point to a local `mongod` (6.0+):

```bash
MONGOMS_SYSTEM_BINARY=/path/to/mongod npm test
```

## 10. API overview

Base path `/api/v1`. The frontend's `API.md` documents every endpoint and payload. In summary:

- Lists return `{ items, page, pages, total }`. Errors return `{ message, code, fields? }`.
- Sensitive member actions (withdrawals, transfers, investing, email change, deletion) require `{ password, totp }` or `{ password, recoveryCode }`.
- Admin financial actions require the admin's `password`.
- Socket.io events: `chat:join`, `chat:leave`, `chat:message`, `chat:read`, `chat:updated`, `support:status`.
- `GET /health` reports liveness for uptime checks.

## 11. Dependencies

Runtime: express, mongoose, socket.io, jsonwebtoken, bcryptjs, cookie, cookie-parser, cors, helmet, express-rate-limit, multer, cloudinary, otplib, node-cron, web-push, dotenv.
Dev: mongodb-memory-server, supertest.
