# Phase 2 triage (after pilot)

Use after the pilot window closes. Score each row **Must / Should / Could / Won’t** for the next release, then pick the top 1–3 **Must** items only.

| Capability | Typical driver | Notes for this codebase today |
|------------|----------------|-------------------------------|
| Campus **SSO** / LDAP | IT mandates single sign-on | App uses JWT + email/password only |
| **Fine payment** in app | Cashless campus, receipts | Fines are stored; no payment gateway |
| **Barcode** / RFID / item-level copies | High volume, fewer mistakes | Copies are counts per title, not item IDs |
| **Staff roles** (catalog vs circulation) | Segregation of duties | Single **admin** role for all librarian actions |
| **MARC / Z39.50** / bulk import | Large legacy catalog | Manual or custom CSV/API import would be new work |
| **Multi-branch** | Several campuses | Single inventory model |
| **Acquisitions / budgets** | Formal buying workflow | Not in MVP |
| **Rich reporting** | Accreditation, stats packs | CSV export + dashboard; extend or BI tool |
| **Lost / damaged** states | Collection maintenance | Would extend `Book` / `Transaction` models |

## Decision log

| Date | Item | Priority (Must/Should/Could/Won’t) | Owner | Notes |
|------|------|--------------------------------------|-------|-------|
| | | | | |

## Next implementation batch

When priorities are chosen, open a separate engineering plan per **Must** item (each is usually a multi-day feature).
