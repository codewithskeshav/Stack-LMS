# Pilot runbook (IT + circulation)

Operational steps to run a safe pilot of this LMS. See also [`PILOT_SCOPE.md`](PILOT_SCOPE.md).

## A. Environment and security

Complete in order; check each box when done.

- [ ] **MongoDB**: Production URI set (`MONGODB_URI`); backups scheduled outside this app.
- [ ] **`NODE_ENV=production`** on the Node process (see root `npm run start:prod` or host equivalent).
- [ ] **`JWT_SECRET`**: Long random secret; never committed to git.
- [ ] **Librarian account**: Strong `SEED_LIBRARIAN_EMAIL` / `SEED_LIBRARIAN_PASSWORD` / `SEED_LIBRARIAN_NAME` in server env. **`SEED_LIBRARIAN_RESET_PASSWORD` must not be `true`** in production.
- [ ] **`CORS_ORIGIN`**: Exact SPA origin(s), comma-separated if multiple (must match browser URL).
- [ ] **Reverse proxy**: If TLS terminates in front of Node, set **`TRUST_PROXY=1`** (see [README.md](../README.md)).
- [ ] **Optional single host**: Build client (`npm run build` from repo root), set **`SERVE_STATIC=1`** if the API serves `client/dist`.
- [ ] **Client build**: If API is on another host, set **`VITE_API_BASE_URL`** at build time (see [client/.env.example](../client/.env.example)).

## B. Optional email reminders

- [ ] **`EMAIL_ENABLED=true`** only with complete SMTP vars (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- [ ] Confirm server timezone / `REMINDER_CRON` matches when you want “due tomorrow” emails sent.

## C. Staff training (Walk-in vs Requests)

Cover in a short session (15–30 minutes + cheat sheet).

| Topic | What to say |
|-------|----------------|
| **Member self-service** | Catalog → **Request** (or **Join waitlist** if no copy on shelf) → track under **My borrow requests** / **My loans**. |
| **Librarian queue** | **Requests**: approve pending (issues copy, sets due date) or reject; waitlist shows who is next when copies return. |
| **Walk-in** | **Walk-in**: student at desk → search by **name or roll** → select member → choose book → **Check out at desk**. No app request needed. |
| **Returns** | Member: **My loans** → **Request return**. Librarian: **Loans** → **Confirm return** (fine applied if overdue). |
| **Roll number** | Students should save **Student / member ID** on **Profile** so Walk-in search is reliable. |

## D. Smoke test before opening to students

Run through with two test accounts (librarian + member):

1. Member registers, sets roll on profile, requests a book, sees pending request.  
2. Librarian approves; member sees active loan.  
3. Librarian uses **Walk-in** to issue another copy/title to a second test member.  
4. Member requests return; librarian confirms return; catalog shows copy back on shelf.  
5. Librarian downloads **Export loans CSV** from dashboard.

## E. Support during pilot

- [ ] Single contact for “app down” (hosting + DNS).  
- [ ] Single contact for “policy / fines / exceptions” (library lead).  
- [ ] Link to [README.md](../README.md) manual checklist for regression after upgrades.

## F. End of pilot

- [ ] Export final CSV; archive audit policy if required.  
- [ ] Review open issues and move to [`PHASE2_TRIAGE.md`](PHASE2_TRIAGE.md).
