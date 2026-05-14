# Pilot scope checklist (stakeholders)

Use this before go-live at one college. Fill in decisions and names; keep a signed or emailed copy for the record.

## 1. Unit and audience

| Question | Decision / notes |
|----------|------------------|
| Which physical unit is in scope? (whole library, one reading room, one department) | |
| Expected active users (members) during pilot | |
| Expected concurrent loans (order of magnitude) | |

## 2. Accounts and identity

| Question | Decision / notes |
|----------|------------------|
| Who may self-register? (all students, only enrolled patrons, staff too) | |
| How will **roll / student ID** be verified? (honour system, ID check at desk, import from registrar) | |
| Official email domain policy (e.g. only `@college.edu`) | |
| Who holds the **librarian (admin)** credentials, and backup admin if any | |

## 3. Catalog

| Question | Decision / notes |
|----------|------------------|
| Initial titles to load (count or list source) | |
| Who enters and updates catalog records | |
| Loan rules for pilot (default loan days, fine per day) — align with [`README.md`](../README.md) env vars | |

## 4. Workflows in scope

Confirm staff and students will use these modes as designed:

- **App request** → librarian **Requests** queue → approve/reject  
- **Walk-in** → librarian **Walk-in** → search by name or roll → assign  
- **Return** → member **Request return** → librarian **Loans** → confirm return  

| Workflow | In pilot? (Y/N) | Notes |
|----------|-----------------|-------|
| Borrow requests + waitlist | | |
| Walk-in desk assign | | |
| Renewals | | |
| CSV export for reporting | | |
| Optional email due reminders (SMTP) | | |

## 5. Out of scope for pilot (explicit)

List what this MVP does **not** do so expectations are clear (e.g. campus SSO, in-app fine payment, MARC import, multi-branch).

| Item | Out of scope? (Y/N) |
|------|---------------------|
| | |

## 6. Sign-off

| Role | Name | Date |
|------|------|------|
| Library lead | | |
| IT / hosting (if any) | | |

When this sheet is complete, proceed to [`PILOT_RUNBOOK.md`](PILOT_RUNBOOK.md).
