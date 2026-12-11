# Glasshouse Works Management System — Product Data Sheet

**Version 1.0 · December 2026**
Glasshouse WMS is a cloud-based works and facilities management platform for commercial buildings, estates and property portfolios. One system runs maintenance, finance, tenancy, vendors and executive reporting — with a dedicated portal for every role from facility manager to landlord.

---

## At a glance

| | |
|---|---|
| **Product** | Glasshouse Works Management System (WMS) |
| **Category** | Facilities & property operations management (CAFM/IWMS class) |
| **Deployment** | Cloud (web application) — installs as an app on phone, tablet and desktop (PWA) |
| **Access model** | Role-based portals — each user sees only the tools their job needs |
| **Data residency** | Managed cloud infrastructure with encrypted connections (HTTPS) |
| **Offline** | Installable progressive web app with local caching |
| **Availability** | 24/7 browser access — nothing to install for end users beyond optional "Add to home screen" |

---

## Role-based portals

Every deployment is configured per organisation; each portal is a complete workspace tuned to one job function.

| Portal | For | What it does |
|---|---|---|
| **Facility Manager** | On-site operations lead | Maintenance requests, work orders, daily-walk checklists, PPM schedules, assets, vendors, SLAs, incidents, fault log, petty cash, monthly FM report |
| **Technician** | Maintenance staff | Personal task list, technician checklists (created by the FM), assigned PPM duties, fault log, job completion records |
| **Supervisor** | Regional / oversight | Approval queue, checklist compliance, PPM registry, sites & rules, facilities management, people registry, checklist builder |
| **Finance** | Accounts team | Payment queue, treasury ledger, chart of accounts, journals, budgets, bank statements & reconciliation, service-charge invoicing, petty cash, vendor payments, financial reports |
| **Procurement** | Purchasing | Request queue, purchase orders, vendor onboarding, vendor scorecards |
| **System Admin** | Platform owner | Users & access, facilities, vendors, treasury, audit log, analytics, plus the executive portfolio view |
| **Tenant** | Building occupants | Log faults with photos, track own request status, tenancy details |
| **Landlord** | Property owners | NOI & occupancy dashboard, arrears, expiring leases, building faults, monthly landlord pack |
| **Legal** | Counsel / compliance | Insurance register, lease registry & stacking plan, landlord pack approvals |
| **ICT Admin** | IT support | System health, storage monitor, support tickets |

---

## Core capabilities

### Maintenance operations
- Full request lifecycle: log → review → purchase order → approve → execute → reconcile → pay, with a stable PRP request reference and PO number on every job.
- Daily-walk and inspection **checklists built by the facility manager** — zones, items, response types (pass/fail, rating, numeric readings) and per-item assignment to FM, technician or both; scheduled daily/weekly/monthly with missed-checklist flagging.
- Planned preventive maintenance (PPM) registry with countdown monitoring, deferrals, contract tracking and job-completion evidence (photos, signed certificates).

### Asset register & lifecycle analytics
- Purchase date/price, repair count and cumulative repair cost per asset, with progressive warning bands (maintenance review ≥20%, observation ≥50%, retire/replace ≥70% of purchase price), optional shelf-life context and attached commissioning/purchase documents.

### Finance suite
- Complete accounting ledger: chart of accounts, journals (draft/pending/published with reversals), contacts, items, documents (invoices, bills, receipts), budgets and recurring entries.
- Facility budgets with committed-vs-paid spend, payment queue with approval trail, bank statement import and reconciliation.
- Service-charge invoicing per tenancy; petty-cash floats and expenses.

### Tenancy, leasing & landlord reporting
- Property-unit registry with floor-by-floor **stacking plans** (occupied / vacant / expiring), lease terms, break and review dates.
- **Monthly landlord pack**: configurable sections owned by each department, auto-pulled financials/occupancy/maintenance/insurance/compliance data, approval tracking, then issued to the landlord as a letterheaded report (viewable in-app, printable PDF, or Excel workbook — per section or combined).

### Risk & compliance
- Insurance register (insurer, broker, premium, sum insured, expiry countdowns, claims), vendor SLAs with breach notices, incident reports with structured narratives, and a full audit log of who did what, when.

### Platform features
- Real-time notifications (in-app bell, email workflow alerts, push), comments on requests, document attachments on assets/tenants/requests, a fill-in forms library (letterheaded PDFs), Excel exports for board reporting, and facility switching for multi-site staff.
- Built-in **support ticketing** so staff can raise platform issues to your ICT/administrators without leaving the app.

---

## Security & governance

- Role-based access enforced at the database level — portals can only read and write their permitted records.
- Full audit trail on approvals, payments, reference numbers and template changes.
- Financial controls: published journals lock, reversals create linked counter-entries, PO numbers are immutable once issued.
- Tenant data isolation — tenants and landlords see only their own building's information.

---

## Technical profile

| | |
|---|---|
| **Frontend** | Progressive web app (React) — installable, responsive 320px→desktop, dark glass design |
| **Backend** | Managed Postgres with row-level security, realtime updates, edge functions |
| **Integrations** | Email (transactional), push notifications, Excel/CSV import & export (incl. Zoho-compatible ledgers) |
| **Documents** | Native PDF/letterhead rendering, signature capture, image upload & preview |
| **Hosting** | Global CDN deployment |
| **Implementation** | Onboarding service: data migration, template & branding setup, staff training |

---

## Ideal for

- Commercial office buildings and retail premises
- Residential estates and serviced apartments
- Property/facilities management companies running multiple sites
- Landlords who want monthly accountability from their FM provider

---

*For pricing, see the Glasshouse Pricing Plan. For a demo, contact us:*

**[Company name] · [Phone] · [Email] · [Website]**
