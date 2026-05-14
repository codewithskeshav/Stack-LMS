# Library Management System (MERN MVP)

Full-stack library app: **React (Vite)**, **Express**, **MongoDB**, JWT auth, role-based access, book catalog, **borrow requests with librarian approval**, issue/return with assign and due dates, fines, borrowing history, librarian dashboard with **in-app reminders** (due soon / overdue), and **search-aware recommendations**.

## Prerequisites

- Node.js 18+
- MongoDB running locally **or** [MongoDB Atlas](https://www.mongodb.com/atlas) URI

## Quick start

```bash
# From repo root
npm run install:all
```

Copy environment file for the server:

```bash
cp server/.env.example server/.env
# Edit server/.env — set MONGODB_URI; set JWT_SECRET for production
```

### Librarian (admin) login — seeded on server start

On every successful MongoDB connection, the server ensures a **librarian** admin account exists. Default credentials (override in `server/.env`):

| Field | Default |
|--------|---------|
| Email | `librarian@lms.local` |
| Password | `Librarian123!` |

Environment variables: `SEED_LIBRARIAN_EMAIL`, `SEED_LIBRARIAN_PASSWORD`, `SEED_LIBRARIAN_NAME`. Optional `SEED_LIBRARIAN_RESET_PASSWORD=true` resets the librarian password to the seed value on each start (use with care).

**Members** register only via **Register** (`/register`). The seeded librarian email cannot be used for self-service registration.

### Borrow workflow

1. **Member**: **Catalog** → **Request** or **Join waitlist** when every copy is checked out; pending slots still cannot exceed on-shelf copies.
2. **Librarian**: **Requests** → **Approve** (sets assignment date = now unless you add `assignedAt` later; **return date** = `issueDate + loanDays` or an explicit **due date**) or **Reject** (optional reason).
3. **Inventory** decreases when the request is **approved**, when a librarian uses **Walk-in** desk assign, or **desk checkout** via API.
4. **Return**: the member taps **Request return** in **My loans** when they bring the book back; a librarian **Confirms return** on **Loans** (this finalizes the copy on shelf and any fine). Members cannot complete a return themselves.
5. **Profile** (members): set **Student / member ID** (roll number), optional **Program**, request **renewals** for active loans, and see current loans on one page.
6. **Walk-in** (librarian): **Walk-in** page — search member by **name** or **roll**, assign a copy at the desk (no borrow request in the app).

Run both apps:

```bash
npm run dev
```

`npm run dev` runs **`predev` first**, which frees **5001** and **5173** with [`kill-port`](https://www.npmjs.com/package/kill-port) so a stuck server or duplicate Vite does not cause `EADDRINUSE`. If you still see “port in use”, run `npm run dev:kill` and try again. If you change the API port in `server/.env` (`PORT`), set the same value in `client/.env` as `VITE_API_PORT` (see [`client/.env.example`](client/.env.example)).

- Frontend: [http://localhost:5173](http://localhost:5173) (proxies `/api` to the server)
- API: [http://localhost:5001](http://localhost:5001) (default `5001` avoids macOS AirPlay using port 5000)

## API overview

| Method | Path | Notes |
|--------|------|--------|
| POST | `/api/auth/register` | Body: `name`, `email`, `password` — creates a **member** |
| POST | `/api/auth/login` | |
| GET | `/api/auth/me` | Bearer token (includes `studentId`, `program` for members) |
| GET | `/api/books` | Query: `q`, `category` |
| POST/PUT/DELETE | `/api/books`… | Admin only |
| POST | `/api/borrow-requests` | Member; body `{ bookId }` — **pending** if shelf slots exist, else **waitlist** when `availableCopies === 0` |
| GET | `/api/borrow-requests/mine` | Member; list own requests |
| GET | `/api/borrow-requests/pending` | Admin; `{ pending, waitlist }` queues |
| POST | `/api/borrow-requests/:id/approve` | Admin; body `{ loanDays }` and/or `{ dueDate }`, optional `{ assignedAt }` |
| POST | `/api/borrow-requests/:id/reject` | Admin; optional `{ reason }` — **pending** or **waitlist** |
| POST | `/api/transactions/issue` | **Admin only** desk checkout; body `userId`, `bookId`, optional `loanDays`, optional `walkIn` (audit flag) |
| GET | `/api/admin/members/search` | Admin; query `q` (min 2 chars) — search members by **name**, **roll / studentId**, or **email** |
| POST | `/api/transactions/return-request` | Member; body `{ transactionId }` — marks loan awaiting staff check-in |
| POST | `/api/transactions/return` | **Admin only**; body `{ transactionId }` — confirms return, fine, shelf copy |
| PATCH | `/api/auth/profile` | Body `{ name?, studentId?, program? }` — members may set `studentId` / `program` |
| GET | `/api/transactions/history` | Member: self; admin: `?userId=` |
| GET | `/api/transactions/active` | Admin; query `sort=return_first` (default) or `due_first`; `filter=return_requested` |
| POST | `/api/transactions/renewal-request` | Member; body `{ transactionId, note? }` |
| POST | `/api/transactions/:id/approve-renewal` | Admin; body `{ newDueDate }` or `{ extendDays }` |
| POST | `/api/transactions/:id/reject-renewal` | Admin; optional `{ reason }` |
| GET | `/api/admin/export/transactions.csv` | Admin; query optional `from`, `to` (ISO); default last 90 days |
| GET | `/api/reminders/me` | Member: overdue + due-soon active loans |
| GET | `/api/reminders/admin` | Admin: lists + counts for overdue, due soon, pending requests |
| GET | `/api/recommendations?q=` | Authenticated; ranked suggestions |
| GET | `/api/admin/dashboard` | Admin stats (pending + waitlist borrow counts, due soon, etc.) |

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | unset / `development` | Set to **`production`** on live servers |
| `PORT` | `5001` | API port |
| `HOST` | `0.0.0.0` | Bind address (`127.0.0.1` only if you want local-only) |
| `TRUST_PROXY` | — | Set **`1`** with `NODE_ENV=production` behind nginx / a load balancer |
| `SERVE_STATIC` | — | Set **`1`** to serve `client/dist` from the API process |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/lms` | Mongo connection string |
| `JWT_SECRET` | *(dev fallback)* | **Set in production** — signs JWTs |
| `JWT_EXPIRES_IN` | `7d` | JWT expiry |
| `FINE_PER_DAY` | `1` | Units per calendar day late |
| `DEFAULT_LOAN_DAYS` | `14` | Default loan length (approve + desk checkout) |
| `REMINDER_DAYS_AHEAD` | `3` | “Due soon” window for in-app reminders |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin |
| `SEED_LIBRARIAN_EMAIL` | `librarian@lms.local` | Seeded admin email |
| `SEED_LIBRARIAN_PASSWORD` | `Librarian123!` | Seeded admin password |
| `SEED_LIBRARIAN_NAME` | `Head Librarian` | Display name |
| `SEED_LIBRARIAN_RESET_PASSWORD` | — | Set `true` to reset librarian password on each start |
| `EMAIL_ENABLED` | `false` | Set `true` plus full SMTP vars to send due-tomorrow reminder emails |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | — | Outbound mail (see `server/.env.example`) |
| `REMINDER_CRON` | `0 9 * * *` | [node-cron](https://github.com/node-cron/node-cron) pattern; server **local timezone** |
| `REMINDER_BATCH_SIZE` | `200` | Cap loans processed per cron tick |

When `EMAIL_ENABLED=true` and SMTP is complete, the server starts a daily job that emails members whose **active** loan is due **tomorrow** (calendar day in the server’s timezone).

## Tests

Uses an in-memory MongoDB (`mongodb-memory-server`):

```bash
npm run test --prefix server
```

## College pilot (operational docs)

Stakeholder and runbook templates live in **`docs/`**:

- [`docs/PILOT_SCOPE.md`](docs/PILOT_SCOPE.md) — confirm unit, volume, identity, and in-scope workflows before go-live  
- [`docs/PILOT_RUNBOOK.md`](docs/PILOT_RUNBOOK.md) — production env, training (Walk-in vs Requests), smoke test  
- [`docs/PHASE2_TRIAGE.md`](docs/PHASE2_TRIAGE.md) — after pilot, prioritize SSO, payments, barcode, etc.

## Manual verification checklist

1. **Librarian**: Log in → add a book with at least one copy.
2. **Member**: **Request** from catalog → librarian **Requests** → **Approve** (try optional due date) → member sees active loan with **Assigned** / **Return by** on home and **My loans**.
3. **Slots**: With one copy on shelf, two members cannot both have **pending** requests (second gets **400** until the first is approved or rejected).
4. **Reject**: Librarian rejects; copy count unchanged; member sees reason on **My requests**.
5. **Desk checkout**: Librarian `POST /api/transactions/issue` with `userId` + `bookId` if you use API tools.
6. **Member self-issue**: `POST /api/transactions/issue` as member returns **403**.
7. **Return**: member **Request return** → librarian **Confirm return** on **Loans**; member `POST /api/transactions/return` gets **403**.
8. **Profile**: member sets **Student ID** and optional **Program** on **Profile**; books on loan show there and in **My loans**.
9. **Late fine** / **Reminders** / **Recommendations**: exercise as before.
10. **Waitlist**: one copy issued to member A → member B **Join waitlist** on catalog → librarian **Requests** shows waitlist section → A’s return (or increasing stock) promotes B to **pending** → approve as usual.
11. **Returns desk**: **Loans** page — sort **Return requested first** / filter **Show only return requests**; confirm return still works.
12. **Renewals**: member **Request renewal** on **My loans** or **Profile** → librarian **Loans** approves with extra days or a date (or declines) → member cannot renew while **return** is pending staff.
13. **Export**: librarian **Dashboard** → **Export loans CSV**; open file and confirm headers.
14. **SMTP** (optional): set env from `server/.env.example`, restart server, verify log line that the reminder cron is active (no emails in dev unless you point SMTP at a test inbox).
15. **Walk-in**: librarian **Walk-in** → search by member name or roll → select member → assign book; member sees loan in **My loans** (roll should be saved on **Profile** for reliable lookup).

## Production deployment

### Minimum checklist

1. **MongoDB**: Use Atlas or a managed instance; set `MONGODB_URI` (no default in real deploy).
2. **`JWT_SECRET`**: Long random string; **required** when `NODE_ENV=production` (server exits if missing).
3. **`NODE_ENV=production`**: Set for the Node process (e.g. `npm run start:prod` from repo root, or your host’s env).
4. **`CORS_ORIGIN`**: Exact browser origin(s) of your SPA, comma-separated if several (e.g. `https://lms.example.com`).
5. **Librarian account**: Set **`SEED_LIBRARIAN_EMAIL`**, **`SEED_LIBRARIAN_PASSWORD`**, **`SEED_LIBRARIAN_NAME`** to real values. Do **not** use `SEED_LIBRARIAN_RESET_PASSWORD=true` in production (the server refuses to start if that is set).
6. **Behind a proxy** (nginx, Railway, Render, etc.): set **`TRUST_PROXY=1`** so client IPs and HTTPS are correct for rate limiting and redirects.
7. **Client API URL**: Build the SPA with **`VITE_API_BASE_URL`** pointing at the public API origin if the UI is not served from the same host as `/api` (see [`client/.env.example`](client/.env.example)). If nginx proxies `/api` on the same domain, leave it unset.
8. **Optional single service**: After `npm run build`, set **`SERVE_STATIC=1`** on the server to serve [`client/dist`](client/dist) from Express (same port as the API).

### Security behavior in production

- **Helmet** security headers and **gzip** compression are enabled.
- **Rate limits** apply to `/api/auth/login` and `/api/auth/register` (stricter when `NODE_ENV=production`).
- **5xx errors** return a generic message to clients (details stay in server logs only).

### Process layout

| Layout | What to run |
|--------|-------------|
| Split (common) | API: `NODE_ENV=production node server/src/server.js` (or host start command). SPA: static host for `client/dist` + nginx `/api` → API. |
| Monolith | `npm run build` then run API with `SERVE_STATIC=1` and `TRUST_PROXY=1` if behind TLS termination. |

## Project layout

```
server/src/     Express app, models, routes, librarian seed
client/src/     React UI
```
