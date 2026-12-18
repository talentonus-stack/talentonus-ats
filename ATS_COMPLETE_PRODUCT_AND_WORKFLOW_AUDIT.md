# Talentonus ATS — Complete Product and Workflow Audit

**Audit Date:** 2026-12-10
**Repository Baseline:** `talentonus-ats` (`main` @ `45c8851`)
**Audit Method:** Complete read-only inspection of all source files (`src/`), Prisma schema & migrations (`prisma/`), package configuration (`package.json`, `tsconfig.json`, `next.config.ts`), git branch/PR history, and imported Jules migration documentation (`Talentonus-ATS-Jules-Migration-Inventory.md`, `docs/jules-history/associate-partner-performance-dashboard.md`, and the initial handover report).
**Scope Notice:** No source files, database schemas, or dependencies were modified. Local `node_modules/` and `.next/` do not exist in this checkout, and live production/Supabase runtime state was not queried; runtime environment configuration and live DB column state are explicitly marked **Needs Verification** where applicable.

---

## PART 1 — COMPLETE ATS PRODUCT OVERVIEW

### 1.1 What the Application Currently Does & Main Business Purpose
Talentonus ATS is a multi-portal, agency-oriented **Applicant Tracking System (ATS)** built to manage third-party / recruitment-agency hiring operations. Rather than serving direct corporate self-apply candidates, the platform is designed around an internal agency team (**Admins** and **Associate Partners**) collaborating with external or partner **Recruiters** who source and submit candidates for client **Companies** and **Jobs**.

Core business functions implemented in the codebase include:
- **Client & Commercial Management:** Maintaining client company profiles, confidentiality flags (`isConfidential`), interview round templates, and recruitment fee/payment terms.
- **Job Requisition Management:** Creating structured job openings with auto-generated `TN-YYNNN` reference codes, publishing `OPEN` jobs to an unauthenticated public careers JSON API (`/api/public/jobs`), and tracking per-job pipeline funnels.
- **Recruiter & Partner Sourcing:** Allowing recruiters (and Associate Partners) to browse active openings (with confidential company names masked in the UI) and submit candidates with resumes and salary/notice metadata.
- **13-Stage Recruitment Pipeline & Interview Tracking:** Moving applications through screening, client submission, L1/L2/Final interviews, selection, joining, rejection, or back-out, while scheduling and tracking individual `Interview` records.
- **Two-Way Candidate Update Requests & Notifications:** Allowing Admins/APs to request clarifications from recruiters on specific candidates and polling in-app notifications (`10s` interval) across portals.
- **Automated Placement & Revenue-Share Accounting:** Calculating `Placement` totals (`placementValue`, `recruiterShare`, `talentonusShare`) and `OperationsPayout` (25% of `talentonusShare` for non-self-sourced placements) when a candidate reaches `SELECTED`, unlocking payout settlement tracking once `JOINED`.
- **Automated Data Retention:** API cron endpoint (`/api/cron/retention`) to archive active candidates older than 90 days and permanently delete archived candidates older than 365 days.

### 1.2 Existing Modules & How They Connect
```
[Client Companies] ──(1:N)──> [Jobs (TN-YYNNN)] ──(GET JSON)──> [Public Careers API]
        │                            │
        │                            ▼ (1:N)
[Users: Admin / AP / Recruiter] ──> [Candidates] ──(1:N)──> [Applications (13 stages)]
        │                                                       │       │       │
        ├──> [BankDetails]                                      │       │       ▼
        ├──> [PasswordResetRequests]                            │       │   [Interviews]
        ├──> [Notifications]                                    │       ▼
        └──> [CandidateUpdateRequests] <────────────────────────┘   [Placements]
                                                                        │
                                                                        ▼
                                                              [OperationsPayouts]
```

### 1.3 Complete Application Architecture & Current Tech Stack
| Layer | Implementation in Codebase |
| :--- | :--- |
| **Framework** | Next.js `16.5.1` App Router (`src/app/`), Server Components (`async` pages querying Prisma directly), Client Components (`*Client.tsx` / `*Form.tsx`), Next.js Server Actions (`*/actions.ts` and inline `"use server"` actions), and Route Handlers (`src/app/api/**/route.ts`). |
| **Frontend & Styling** | React `19.2.4`, TypeScript `^5.9.3` (`strict: true`), Tailwind CSS v4 (`@tailwindcss/postcss`), custom dark theme CSS variables in `src/app/globals.css`, `lucide-react` icons, and `nextjs-toploader` progress bar. |
| **Backend & ORM** | Prisma `^5.22.0` (`@prisma/client`) connected to PostgreSQL via `DATABASE_URL` (`src/lib/prisma.ts` singleton). |
| **Authentication** | `next-auth` `^4.24.14` (`CredentialsProvider` with `bcryptjs` password verification and JWT session strategy in `src/lib/auth.ts`). |
| **File Storage** | `@supabase/supabase-js` `^2.106.2` uploading resumes and bank documents to the Supabase Storage `resumes` bucket (`src/app/api/upload/route.ts`). `@vercel/blob` `^2.4.0` is listed in `package.json` but completely unused. |
| **Email Integration** | `resend` `^6.28.1` sending recruiter support tickets and confirmation emails (`src/app/api/support/ticket/route.ts`). |
| **Routing / Middleware** | **No Next.js `middleware.ts` or `proxy.ts` exists.** All authentication and role checks happen inside individual page Server Components, API routes, and Server Actions. |
| **Deployment / CI / Tests** | No `vercel.json`, no `.github/workflows/`, and no unit/integration/E2E tests exist in the repository. Note that `eslint-config-next` (`16.2.6`) lags `next` (`16.5.1`). |

### 1.4 Authentication & Authorization Architecture
- **Login Entry Points:** `/login` (branded *Admin Portal*) and `/recruiter-login` (branded *Recruiter Portal*, includes "Forgot password?"). Both call `signIn("credentials", { email, password, redirect: false })`.
- **Credential Validation (`src/lib/auth.ts`):** Looks up `User` by `email`, requires `user.status === 'ACTIVE'` and non-null `password`, compares with `bcrypt.compare`, updates `User.lastLogin = new Date()`, and embeds `id` and `role` in the NextAuth JWT token and `session.user`.
- **Post-Login Routing:**
  - `/login` hard-navigates (`window.location.href`) to `/`. If the signed-in user has `role === "RECRUITER"`, `src/app/page.tsx` redirects to `/recruiter`. `ADMIN` and `ASSOCIATE_PARTNER` remain on `/`.
  - `/recruiter-login` hard-navigates to `/recruiter`. If the user is `ASSOCIATE_PARTNER`, `src/app/recruiter/page.tsx` redirects to `/`. **Bug:** If an `ADMIN` accidentally logs in on `/recruiter-login`, `src/app/recruiter/page.tsx` redirects them right back to `/recruiter-login` despite having a valid Admin session cookie.
- **Session & UI Shell:** `src/app/LayoutWrapper.tsx` wraps non-auth routes with `Sidebar.tsx` (which chooses navigation links from client `useSession()`), `RecruiterNotifications.tsx` (for all 3 roles), and `SupportWidget.tsx` (rendered for `RECRUITER` and `ASSOCIATE_PARTNER`). While `useSession()` is loading (`role === undefined`), `Sidebar.tsx` temporarily falls back to `adminNavigation`.

---

## PART 2 — USER ROLES AND PERMISSIONS

Verification of `prisma/schema.prisma` (`enum Role`) and every authorization check in `src/` confirms **only 3 roles exist**: `ADMIN`, `RECRUITER`, and `ASSOCIATE_PARTNER`. There is **no `SUPER_ADMIN` role** and **no `CANDIDATE` role or login**.

### 2.1 Role-by-Role Breakdown

#### 1. `ADMIN`
- **Provisioning & Login:** Seeded via `prisma/seed.ts` (`admin@ats.com`) or managed directly in the DB (no UI exists in `/users` to create new Admin accounts). Logs in at `/login`.
- **Dashboard:** Root `/` (`src/app/page.tsx`) showing 10 agency-wide KPIs, 13-stage Recruitment Funnel, Top-5 Combined Performance Leaderboard (Recruiters + APs), Pipeline Activity, and Latest Candidates Submitted.
- **Accessible Modules:** All Admin pages (`/`, `/companies`, `/placements`, `/recruiter-payments`, `/jobs`, `/candidates`, `/archived-candidates`, `/applications`, `/interviews`, `/recruiters`, `/users`, `/password-resets`, `/settings`).
- **Actions Permitted:** Full CRUD on Companies, Jobs, Recruiters/APs; approve/process Password Resets; enable/disable any non-self User; mark Recruiter Payouts and Operations Share Payouts as `PAID`; manage pipeline stages, schedule/update interviews, request candidate updates, restore archived candidates, and update own Admin profile/password.
- **Restrictions & Bugs:**
  - Cannot access `/recruiter/*` pages (redirected back to `/recruiter-login`).
  - **Blocker Bug:** Submitting `/candidates/new` (`AdminNewCandidateClientForm`) fails with `401 Unauthorized` because `POST /api/candidates` only allows `RECRUITER` and `ASSOCIATE_PARTNER`.
  - Cannot add/edit invoice metadata on `/placements` (no UI/API built).

#### 2. `RECRUITER`
- **Provisioning & Login:** Created by Admin (or mistakenly by AP via `/recruiters/new`). Logs in at `/recruiter-login` (can submit a Forgot Password request via `requestPasswordReset` server action).
- **Dashboard:** `/recruiter` (`src/app/recruiter/page.tsx`) showing 6 personal KPIs, 5-stage personal funnel, Action Center (including open Candidate Update Requests), Priority Tasks, and Assigned Jobs (jobs they have submitted to).
- **Accessible Modules:** `/recruiter`, `/recruiter/jobs`, `/recruiter/candidates` (+ `/new`, `/[id]/edit`), `/recruiter/interviews`, `/recruiter/profile`, `/recruiter/earnings` (accessible via URL, though omitted from `recruiterNavigation` in `Sidebar.tsx`!), plus Support Widget (`WhatsApp` + email ticket) and Notification Bell.
- **Actions Permitted:** View `OPEN` jobs; submit new candidates (`POST /api/candidates`); edit own `recruiterId`-matched candidates; resolve `OPEN` `CandidateUpdateRequest` items assigned to them; update own `name` & `location` (`PUT /api/recruiter/profile`) and `BankDetails` (`PUT /api/recruiter/bank-details`); submit support tickets (`POST /api/support/ticket`); dismiss own notifications.
- **Restrictions & Security Gaps:**
  - Cannot access any Admin routes (`/`, `/companies`, `/jobs`, `/candidates`, `/applications`, `/interviews`, `/placements`, `/recruiter-payments`, `/recruiters`, `/users`, `/password-resets`, `/settings`).
  - **Security Leaks:** Although confidential company names are hidden visually in `/recruiter/jobs` and `/recruiter/profile`, full `Company` records (`name`, `contactPerson`, `email`, `phone`, `notes`, `recruitmentFeePercentage`) and `User.password` hashes are serialized to the client in `/recruiter/jobs`, `/recruiter/profile`, `/recruiter/interviews`, and `GET /api/interviews`. Candidate resumes use public Supabase URLs without download RBAC.
  - **Authorization Gap:** `src/app/candidates/[id]/edit/page.tsx` inline `updateCandidate` server action checks `if (!authSession)` without checking `role`.

#### 3. `ASSOCIATE_PARTNER`
- **Provisioning & Login:** Created via `/recruiters/new` by selecting `Recruiter Type = "Associate Partner"`, which maps `User.role = "ASSOCIATE_PARTNER"`. Logs in at `/recruiter-login` (redirected from `/recruiter` to `/` upon entry) or `/login` (`Sidebar` logout points AP to `/recruiter-login`).
- **Dashboard:** Shares root `/` Admin/AP Dashboard (including appearing in the combined Performance Leaderboard if they submit candidates).
- **Accessible Modules (Sidebar):** `/`, `/companies`, `/placements`, `/recruiter-payments`, `/jobs`, `/candidates`, `/applications`, `/interviews`, `/recruiters`, `/recruiter/earnings` ("My Earnings"), plus Notification Bell and Support dropdown.
- **Intended vs. Actual Permissions (Major Inconsistency):**
  - Intended (per PR #22 commits) to be **view-only** on Admin views with internal Talentonus margins (`talentonusShare`, `placementValue`) stripped.
  - **Implemented View-Only Restrictions:** Margins stripped on `/placements` and `/recruiter-payments`; Add/Edit/Delete buttons hidden on `/companies`, `/companies/[id]`, `/jobs`, `/jobs/[id]`, `/candidates/[id]`, `CandidateActions` (`/candidates`), and payout action buttons hidden on `/recruiter-payments`.
  - **Unenforced / Contradictory Permissions:** AP **can still mutate/delete** via:
    - `PATCH /api/applications/[id]` (change pipeline stages, create placements/payouts)
    - `PATCH /api/interviews/[id]` and `/interviews` UI dropdown (mark completed/cancelled/no-show, reschedule)
    - `/applications/new` (button visible on `/applications`) and `/candidates/new` (button visible on `/candidates`)
    - `/recruiters/new`, `/recruiters/[id]/edit`, `disableRecruiter` (all CRUD buttons visible to AP on `/recruiters` and `/recruiters/[id]`, including viewing other recruiters' `BankDetails` and commercial terms!)
    - `deleteCandidate` and `deleteJob` Server Actions (allow `ASSOCIATE_PARTNER`)
    - `/recruiter/jobs`, `/recruiter/candidates/*`, `/recruiter/interviews`, `/recruiter/profile` (allowed by page guards, yet `/api/recruiter/profile`, `/api/recruiter/bank-details`, and `/api/support/ticket` return `401` for AP).
    - Cannot use `/settings` (`ADMIN` only) or Forgot Password (`role: "RECRUITER"` filter in `recruiter-login/actions.ts`).

#### 4. `CANDIDATE` (Verified Non-Existent)
- Candidates **do not** have user accounts, passwords, registration forms, login routes, or a candidate portal. They are passive `Candidate` records linked to `Application`, `Interview`, `Placement`, and `CandidateUpdateRequest`.

### 2.2 Role Permission Comparison Matrix

| Capability | `ADMIN` | `ASSOCIATE_PARTNER` | `RECRUITER` |
| :--- | :--- | :--- | :--- |
| View Admin/AP Dashboard (`/`) | Yes | Yes | No (redirect `/recruiter`) |
| View/Add/Edit/Delete Companies | Full CRUD | View only (contact/notes hidden on `[id]`) | No |
| View/Add/Edit/Delete Jobs | Full CRUD | UI View only (`deleteJob` action allows AP!) | View `OPEN` jobs only (`/recruiter/jobs`) |
| Create Candidates | **Broken (`401` on API)** | Works (`/candidates/new` & `/recruiter/candidates/new`) | Works (`/recruiter/candidates/new`) |
| Edit/Delete Any Candidate | Edit (Server Action), Delete (`deleteCandidate` fails if Placement exists) | Edit page accessible, `deleteCandidate` action allows AP | Edit own candidates (`NewCandidateClientForm` blocked unless re-uploading resume) |
| Restore Archived Candidates | Yes (`/archived-candidates`) | No | No |
| Move Kanban Stages / Schedule Interviews | Yes | **Yes (API & UI allow AP!)** | No |
| Create / Resolve Candidate Update Requests | Create | Create (and Resolve if assigned) | Resolve own assigned requests |
| View Placements & Margins | Full view (incl. `talentonusShare`) | View without `talentonusShare` | View own commissions on `/recruiter/profile` & `/recruiter/earnings` |
| Mark Payouts Paid | Yes (`Recruiter` & `Operations`) | No (View only) | No |
| Manage Recruiters & View Bank Details | Full CRUD | **Full CRUD & Bank Details visible!** | Own profile/bank details only |
| Manage Users / Reset Passwords / Settings | Yes | No | No (Forgot Password broken for AP) |
| Submit Support Ticket (`SupportWidget`) | N/A | **UI shown, API returns `401`** | Yes |

---

## PART 3 — COMPLETE RECRUITMENT WORKFLOW (18 Lifecycle Stages)

Below is the verified end-to-end lifecycle mapped directly against `src/` and `prisma/schema.prisma`.

1. **Client & Company Management:**
   - **Who:** `ADMIN` (`/companies/new`, `/companies/[id]/edit`, `deleteCompany` in `companies/actions.ts`).
   - **Data:** `name` (required), `isConfidential`, `industry`, `website`, `location`, `totalEmployees`, `workingDays`, `workingHours`, `clientSince`, `status`, `contactPerson`, `phone`, `email`, `round1..finalRound` names/descriptions, `notes`, and commercial terms (`recruitmentFeePercentage`, `paymentTermsDays`, `replacementPeriodDays`, `gstApplicable`, `clientAgreementSigned`, `agreementExpiryDate`, `commercialRemarks`).
   - **Backend/DB:** Direct Server Action creates/updates `Company`; `deleteCompany` marks `INACTIVE` if `jobs > 0` else hard deletes. Failure redirects silently or throws in Server Action.
2. **Job Creation & Publishing:**
   - **Who:** `ADMIN` (`/jobs/new`, `/jobs/[id]/edit`, `deleteJob` in `jobs/actions.ts`).
   - **Frontend/Backend:** Selecting a Company in `NewJobClientForm.tsx` auto-fills `workingDays` and `workingHours`. Submitting runs a Prisma `$transaction` that atomically upserts `JobSequence` (for `Asia/Kolkata` 2-digit year) to generate `TN-YYNNN` (`jobReference`) and inserts `Job`.
   - **Publishing:** Any job with `status = "OPEN"` immediately becomes visible on `/recruiter/jobs` and public `GET /api/public/jobs` + `GET /api/public/jobs/[id]`. No separate "Publish to Website" toggle exists (historically added then reverted in `b96a276`). If DB transaction fails, `jobs/new/page.tsx` logs error and still redirects to `/jobs`.
3. **Candidate Registration & Onboarding (Self-Service):**
   - **Status:** **Not Implemented.** Candidates cannot self-register, log in, or apply via public careers endpoints.
4. **Candidate Profile Creation:**
   - **Who:** `RECRUITER` (`/recruiter/candidates/new`) or `ASSOCIATE_PARTNER` (`/candidates/new` or `/recruiter/candidates/new`). **`ADMIN` is blocked (`401`)** by `POST /api/candidates`.
   - **Required Inputs:** `jobId`, `firstName`, `email`, `phone`, `currentLocation`, `experience`, `expectedSalary`, `noticePeriod`, `skills`, `resumeFile` (client requires file on both create and edit!). Optional: `lastName`, `currentSalary`, `portfolioUrl`, `remarks`.
   - **Backend/DB:** Validates global phone uniqueness (`findFirst`), enforces `email` uniqueness (`P2002` catch), creates `Candidate` (`status: ACTIVE`, `recruiterId: session.user.id`), creates initial `Application` (`status: SUBMITTED`), and bulk-creates `Notification` rows for all `ADMIN` and `ASSOCIATE_PARTNER` users (`actionUrl: /candidates/{id}`).
5. **Resume & Document Uploads:**
   - **Frontend/Backend:** Client form first posts `file` (`<= 5MB`, `.pdf`/`.doc`/`.docx` on candidate form; `+ .png/.jpg/.jpeg` in `/api/upload` & bank cheque) to `POST /api/upload`.
   - **Storage:** Uploaded to Supabase Storage `resumes` bucket; **returns public URL (`getPublicUrl`)** and stores it in `Candidate.resumeUrl` or `BankDetails.cancelledChequeUrl`. Note: `ProfileClientView.tsx` also uploads `resumeVaultUrl`, `panCardUrl`, `aadhaarUrl` to Supabase Storage, **but never saves their URLs to the database**.
6. **Candidate Sourcing:**
   - Performed offline by Recruiters/APs using job details from `/recruiter/jobs` (or `/jobs`), then entered into the ATS as described in Step 4.
7. **Candidate Application Submission:**
   - **Path A (Standard):** Combined with Candidate Creation in `POST /api/candidates` (creates `Candidate` + `Application` with `status: SUBMITTED`).
   - **Path B (Admin/AP Manual Assignment):** `/applications/new` allows `ADMIN` or `ASSOCIATE_PARTNER` to link any existing candidate (bug: includes `ARCHIVED` candidates) to an `OPEN` job (`status: SUBMITTED`). No duplicate `(jobId, candidateId)` guard exists.
8. **Application Review:**
   - `ADMIN` and `ASSOCIATE_PARTNER` review submissions via Dashboard (`/`), `/candidates`, `/candidates/[id]`, `/jobs` (expandable stats), `/companies/[id]`, and `/applications` (`KanbanBoard`). Recruiters review progress on `/recruiter` and `/recruiter/candidates`.
9. **Shortlisting & Rejection:**
   - **Shortlisting / Client Submission:** On `/applications` (`KanbanBoard`), changing stage dropdown to `SCREENING`, `SHORTLISTED`, `SUBMITTED_TO_CLIENT`, `L1_CLEARED`, or `L2_CLEARED` calls `PATCH /api/applications/[id]`, updates `Application.status`, clears `statusChangeReason`, deletes any prior `Placement` + `PENDING` `OperationsPayout` if moving backwards, and creates a `Notification` for `candidate.recruiterId`.
   - **Rejection / Backed Out:** Selecting `REJECTED` or `BACKED_OUT` opens a mandatory reason modal (`KanbanBoard.tsx`), requires non-empty `statusChangeReason` (`400` if blank), updates `Application`, deletes any prior `Placement`/`PENDING` `OperationsPayout`, and sends an `ERROR` notification with the reason to the recruiter (also shown on the Recruiter Candidate timeline).
10. **Candidate Assignment to Recruiters:**
    - **Automatic Creator Attribution Only:** `Candidate.recruiterId` is set strictly to the creator (`session.user.id`) inside `POST /api/candidates`. There is **no UI or API** to assign/reassign candidates or jobs to specific recruiters, nor can Admin attribute a candidate to a recruiter when creating one.
11. **Associate Partner Involvement:**
    - When a candidate is created by a Recruiter (`recruiterId !== opsPartner.id`), moving the application to `SELECTED` triggers `OperationsPayout` (`25%` of `talentonusShare`) assigned to `prisma.user.findFirst({ where: { role: 'ASSOCIATE_PARTNER' } })`.
    - When an AP directly submits a candidate (`recruiterId === opsPartner.id`), `isSelfSourced` is `true`, so no `OperationsPayout` is created; the AP receives standard `recruiterShare` based on their `User.commissionPercentage`.
    - AP also participates in candidate update requests (`POST /api/candidate-requests`) and (due to missing RBAC guards) can currently trigger application/interview updates.
12. **Candidate Screening:**
    - Moving stage to `SCREENING`, `SHORTLISTED`, or `SUBMITTED_TO_CLIENT` via `KanbanBoard` + optional two-way `CandidateUpdateRequest` (`POST /api/candidate-requests` -> `PATCH /api/candidate-requests/[id]/resolve`) to collect missing candidate info (e.g. notice period, expected CTC) from the recruiter.
13. **Interview Scheduling:**
    - **Initiator:** `ADMIN` (or `ASSOCIATE_PARTNER` via `KanbanBoard`).
    - **Frontend (`KanbanBoard.tsx`):** Moving to `L1_SCHEDULED`, `L2_SCHEDULED`, or `FINAL_ROUND_SCHEDULED` opens the *Schedule Interview* modal requiring Date, Time, Mode (`ONLINE`/`OFFLINE`), locked Round (`L1`/`L2`/`FINAL_ROUND`), and optional `meetingLink`.
    - **Backend/DB (`PATCH /api/applications/[id]`):** Inside `$transaction`, creates a new `Interview` (`status: SCHEDULED`), updates `Application.status`, removes any prior `Placement` if moving backwards, and creates a recruiter `Notification`.
    - **Rescheduling:** On `/interviews`, `NO_SHOW` or `CANCELLED` interviews can be rescheduled via `PATCH /api/interviews/[id]`, which mutates that same `Interview` row back to `SCHEDULED` (does not sync `Application.status`).
14. **Interview Feedback & Outcomes:**
    - **No qualitative feedback notes or scorecards exist.** Only status outcomes (`COMPLETED`, `CANCELLED`, `NO_SHOW`) exist on `Interview`.
    - **Frontend/Backend:** On `/interviews`, dropdown triggers `PATCH /api/interviews/[id]` (does not change `Application.status` or notify recruiter). On `/applications` (`KanbanBoard`), transitioning *away* from `L1_SCHEDULED` or `L2_SCHEDULED` prompts *"What happened in the L1/L2 Interview?"*; **however, `handleInterviewModalSubmit` drops `interviewOutcome` when moving from L1->L2 or L2->Final Round**, and leaving `FINAL_ROUND_SCHEDULED` silently marks `FINAL_ROUND` interviews `CANCELLED`.
15. **Candidate Status Updates:**
    - Driven via `KanbanBoard` -> `PATCH /api/applications/[id]`. Optimistic UI update rolls back with toast error on failure.
16. **Selection & Offer Management:**
    - Moving an application to `SELECTED` opens a modal requiring `offeredCTC` (`Float`) and `expectedJoiningDate` (`Date`).
    - `PATCH /api/applications/[id]` verifies `job.companyId` exists (`400` if null), verifies financial lock (if existing placement/ops payout is `PAID`, changing `offeredCTC` returns `400`), computes:
      - `placementValue = offeredCTC * (company.recruitmentFeePercentage || 0) / 100`
      - `recruiterShare = placementValue * (recruiter.commissionPercentage || 0) / 100`
      - `talentonusShare = placementValue - recruiterShare`
      - `operationsShareAmount = talentonusShare * 0.25` (if non-self-sourced and an AP exists)
    - Upserts `Placement` (`status: SELECTED`) and `OperationsPayout` (`status: PENDING`). **Bug:** Returns early at line 227, so recruiter selection notification never fires.
17. **Placement & Joining:**
    - Moving from `SELECTED` to `JOINED` updates `Application.status = 'JOINED'` and updates `Placement` (`status: 'JOINED'`, `joiningDate: new Date()`). **Bug:** Returns early at line 359, skipping recruiter notification; skipping `SELECTED` directly to `JOINED` creates **no `Placement` at all**.
    - **Payout Settlement (`/recruiter-payments`):** `ADMIN` marks `Recruiter Share` paid (`markRecruiterPaid` — **missing server-side `JOINED` guard!**) and `Operations Share` paid (`markOperationsSharePaid` — blocks `SELECTED`), setting `recruiterPaymentStatus = 'PAID'` / `OperationsPayout.status = 'PAID'` and notifying the recipient.
18. **Recruitment Closure:**
    - **Incomplete:** Jobs must be manually set to `CLOSED` on `/jobs/[id]/edit` (no auto-close when `vacancies` are filled). `PlacementStatus` values `INVOICE_GENERATED`, `INVOICE_PAID`, `RECRUITER_PAID` and `Placement` invoice fields (`invoiceNumber`, `invoiceDate`, `invoiceAmount`, `paymentReceivedDate`) have **no UI or API**. Automated 90-day archival / 365-day deletion exists in `/api/cron/retention`, but `vercel.json` is missing and Supabase resume files are not deleted.

---

## PART 4 — MODULE-BY-MODULE FUNCTIONAL AUDIT

| Module & Routes | Purpose | UI Actions, Forms & Filters | APIs / Actions & DB Models | Permissions & Status | Bugs / Missing Functionality |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth & Login**<br>`/login`, `/recruiter-login`, `/api/auth/[...nextauth]` | Credential login & recruiter reset requests | `/login`: Email, Password.<br>`/recruiter-login`: Email, Password, Forgot Password toggle form. | NextAuth `CredentialsProvider` (`src/lib/auth.ts`), `requestPasswordReset` (`recruiter-login/actions.ts`). Model: `User`, `PasswordResetRequest`. | Public login; `ACTIVE` check + `bcrypt` verify; updates `lastLogin`. **Partially Implemented** | Admin signing into `/recruiter-login` hits redirect loop; AP blocked from Forgot Password (`role: "RECRUITER"` filter); no rate limiting. |
| **Admin/AP Dashboard**<br>`/` (`src/app/page.tsx`) | Executive KPIs, funnel, leaderboard, recent activity | Links to `/applications`, `/candidates`, `/candidates/[id]`. No filters. | Server Prisma queries on `Company`, `User`, `Job`, `Candidate`, `Application`. | `ADMIN` & `ASSOCIATE_PARTNER` (`RECRUITER` redirected). **Fully Implemented** | Memory-level aggregation (`allApplications`, `recruitersList`); ignores `isConfidential` on Recent Candidates table (fine for Admin/AP). |
| **Recruiter Dashboard**<br>`/recruiter` | Recruiter metrics, funnel, tasks & assigned jobs | Read-only KPIs, Action Center, Priority Tasks, Assigned Jobs table. | Server Prisma queries on `User`, `Application`, `Job`, `CandidateUpdateRequest`. | `RECRUITER` (`AP` redirected to `/`, `ADMIN` redirected to `/recruiter-login`). **Fully Implemented** | Funnel `SCREENING` counts `BACKED_OUT` candidates; Priority Tasks not clickable; Assigned Jobs only shows jobs already applied to. |
| **Companies**<br>`/companies`, `/new`, `/[id]`, `/[id]/edit` | Client CRM, confidentiality, interview rounds, commercial terms | List + KPIs + Safe Delete modal; Add/Edit forms (22+ fields); Dashboard view with Leaderboard & Open Positions. | Inline Server Actions (`new`, `edit`), `deleteCompany` (`companies/actions.ts`). Models: `Company`, `Job`, `Application`, `User`. | `ADMIN` full CRUD; `AP` view-only (hides `contactPerson`, `email`, `phone`, `notes`, edit/delete). **Partially Implemented** (UI filters missing) | `companies/[id]` links AP job titles to `/recruiter/jobs`; `companies/[id]` overrides `SCREENING`/`L1_CLEARED`/`L2_CLEARED` badge text; no search/filter on `/companies`. |
| **Jobs (Admin/AP)**<br>`/jobs`, `/new`, `/[id]`, `/[id]/edit` | Job requisitions & `TN-YYNNN` reference tracking | Search Title, Status, Priority, Location filter form; Expandable 6-stat funnel drawer; Safe Delete modal; Create/Edit forms. | Inline Server Actions (`new`, `edit`), `deleteJob` (`jobs/actions.ts`). Models: `Job`, `JobSequence`, `Company`, `Application`. | `ADMIN` full CRUD; `AP` UI view-only (**`deleteJob` action allows AP!**). **Partially Broken** | `JobListingClient` caches `initialJobs` in `useState` (filters don't refresh rows); `jobs/[id]/page.tsx` has non-Promise `params` type (Next 16 TS error) & omits `jobReference`; `jobs/new` swallows transaction errors; missing `JobSequence` migration. |
| **Jobs (Recruiter)**<br>`/recruiter/jobs` | Browse `OPEN` jobs & open detail modal | Job cards + Detail modal (`View` + `Submit Candidate` -> `/recruiter/candidates/new?jobId=...`). No filters/search. | Server Prisma query on `Job` + `Company`. | `RECRUITER` & `ASSOCIATE_PARTNER`. **Partially Implemented (Security Leak)** | Masks `company.name` in UI for `isConfidential`, **but leaks raw `Company` object (name, contacts, notes, fee %) in RSC payload**; no search/filters. |
| **Public Jobs API**<br>`/api/public/jobs`, `/api/public/jobs/[id]` | Careers website integration | `GET` query params: `search`, `location`, `department`, `experience`, `jobTiming`, `industry`, `limit`. | Prisma `Job` (`status: OPEN`, excludes `Company`). | Public (`CORS: *`). **Fully Implemented** | No `limit` upper cap; excludes `jobReference`. |
| **Candidates (Admin/AP)**<br>`/candidates`, `/new`, `/[id]`, `/[id]/edit` | Directory, multi-filter search, pagination, profile & update requests | Debounced Name, Job, Stage, Recruiter filters (`CandidateFilters`); 25/page pagination; Add/Edit forms; Delete button; Request Update modal. | `POST /api/candidates`, `POST /api/candidate-requests`, `deleteCandidate` (`candidates/actions.ts`), inline `updateCandidate` (`[id]/edit`). Models: `Candidate`, `Application`, `CandidateUpdateRequest`, `Notification`. | `ADMIN` & `ASSOCIATE_PARTNER` (`AP` hidden from edit/delete icons in table, **but allowed in `deleteCandidate` & `[id]/edit`!**). **Blocked for Admin Create** | **Admin blocked (`401`) on `/candidates/new`**; `deleteCandidate` crashes if `Placement` exists; `[id]/edit` inline action has no role check, raw `resumeUrl` text box, swallows errors; "Request Update" enabled even if `recruiterId` is null. |
| **Candidates (Recruiter)**<br>`/recruiter/candidates`, `/new`, `/[id]/edit` | Submit, view, track timeline & resolve update requests | Table + Profile Modal (timeline, rejection/backout reason, inline Update Request resolution form); Create/Edit form. | `POST /api/upload`, `POST /api/candidates`, `PATCH /api/candidate-requests/[id]/resolve`. Models: `Candidate`, `Application`, `CandidateUpdateRequest`, `Notification`. | `RECRUITER` & `ASSOCIATE_PARTNER` (scoped to `recruiterId === session.user.id`). **Partially Broken** | Edit mode forces re-uploading resume (`NewCandidateClientForm`); `[id]/edit` has non-Promise `params` type; no search/filter toolbar; only displays `applications[0]`. |
| **Archived Candidates**<br>`/archived-candidates` | View & restore 90d+ archived candidates | Table + `Restore` button (`restoreCandidate`). | `restoreCandidate` (`archived-candidates/actions.ts`). Models: `Candidate`, `Application`, `User`. | `ADMIN` only. **Partially Implemented** | Orphan route (no link in Sidebar or `/candidates`); `useState` prop sync issue. |
| **Applications Pipeline**<br>`/applications`, `/applications/new` | 13-stage Kanban board & manual app creation | 13 horizontal columns; `<select>` stage dropdowns; Modals for Selected, Reason, Interview Schedule, Interview Outcome; `/applications/new` form. | `PATCH /api/applications/[id]`, inline `createApplication` (`applications/new`). Models: `Application`, `Interview`, `Placement`, `OperationsPayout`, `Notification`. | `ADMIN` & `ASSOCIATE_PARTNER` (**AP allowed to mutate!**). **Partially Broken** | `SELECTED`/`JOINED` early returns kill notifications; L1->L2/L2->Final drops `interviewOutcome`; skipping `SELECTED`->`JOINED` skips `Placement`; `/applications/new` includes archived candidates & lacks duplicate guard; rollback deletes `Placement` even if paid. |
| **Interviews**<br>`/interviews`, `/recruiter/interviews`, `/api/interviews/*` | Track scheduled, completed, cancelled & no-show rounds | 4 KPI cards; table; Admin `...` action dropdown (Completed/Cancelled/No Show/Reschedule modal); Recruiter read-only table. | `GET /api/interviews`, `PATCH /api/interviews/[id]`. Models: `Interview`, `Application`, `Candidate`, `Job`, `Company`, `User`. | Admin view allows `ADMIN` & `AP` (**AP can mutate!**); Recruiter view scoped to `recruiterId`. **Partially Broken & Leaking** | Leaks `User.password` hashes & confidential `Company` data in API & RSC payloads; `meetingLink` never displayed; reschedule mutates old record & ignores `Application.status`; `AdminInterviewsClient` caches `initialInterviews`. |
| **Placements**<br>`/placements` | Revenue & placement summary table | Read-only table (Candidate/Job, Company, Recruiter, Offered CTC, Expected DOJ, Total Value, Our Share, Status). | Server Prisma query on `Placement`. | `ADMIN` & `ASSOCIATE_PARTNER` (`talentonusShare` zeroed/hidden for AP). **Partially Implemented** | Read-only: no UI/API for invoicing (`INVOICE_GENERATED`, `INVOICE_PAID`), editing, or deleting placements. |
| **Payout Management**<br>`/recruiter-payments` & `/recruiter/earnings` | Settle recruiter commissions & AP operations payouts; personal earnings view | 2 tabs (`Recruiter Payouts`, `Operations Share Payouts`), `Mark as Paid` buttons + Join Confirmation modal; `/recruiter/earnings` combined table for AP/Recruiter. | `markRecruiterPaid`, `markOperationsSharePaid` (`recruiter-payments/actions.ts`). Models: `Placement`, `OperationsPayout`, `Notification`. | Admin & AP on `/recruiter-payments` (actions Admin only, margins hidden from AP); `/recruiter/earnings` for Recruiter & AP. **Partially Broken** | `markRecruiterPaid` lacks server-side `JOINED` guard, leaves debug `console.log`s, never sets `Placement.status = RECRUITER_PAID`; RSC passes `recruiter`/`associatePartner` password hashes to client component. |
| **Recruiters Management**<br>`/recruiters`, `/new`, `/[id]`, `/[id]/edit` | Onboard & manage recruiters/APs, terms & bank details | Table with Eye/Pencil/Ban icons; Add/Edit forms (basic + commercial terms); Detail view with BankDetails & stats. | Inline Server Actions (`new`, `edit`), `disableRecruiter` (`recruiters/actions.ts`). Models: `User`, `BankDetails`, `Candidate`, `Application`, `Placement`. | `ADMIN` & `ASSOCIATE_PARTNER` (**AP has full CRUD & BankDetails access!**). **Partially Implemented (RBAC Bug)** | AP shouldn't have full write/disable/bank access; lacks `UserStatus` re-enable here; lacks password length validation; swallows errors on edit. |
| **Users Management**<br>`/users` | Global user status toggle & `lastLogin` audit | Responsive mobile cards + desktop table; `Enable`/`Disable` button (blocks self-disable). | `toggleUserStatus` (`users/actions.ts`). Model: `User`. | `ADMIN` only. **Fully Implemented** | `UserListClient` TS type omits `ASSOCIATE_PARTNER`; `useState` prop sync; no "Add Admin" UI. |
| **Password Resets**<br>`/password-resets` | Admin queue for recruiter password resets | `ALL`/`PENDING`/`COMPLETED` filter tabs; `Reset Password` modal (`minLength={6}`). | `processPasswordReset` (`password-resets/actions.ts`), `requestPasswordReset` (`recruiter-login/actions.ts`). Models: `PasswordResetRequest`, `User`. | `ADMIN` only. **Partially Implemented** | Cannot delete resolved requests; `requestPasswordReset` excludes `ASSOCIATE_PARTNER`; server action doesn't validate password length; `useState` prop sync. |
| **Account Settings**<br>`/settings`, `/api/admin/settings` | Admin profile & password self-service | Personal Info form (Name, Email, Mobile), Security form (Current/New/Confirm Password), Read-only info. | `PUT /api/admin/settings`. Model: `User`. | `ADMIN` only. **Fully Implemented** | Unavailable to `ASSOCIATE_PARTNER`; no password reset/self-service page exists for AP. |
| **Recruiter Profile & Bank Details**<br>`/recruiter/profile`, `/api/recruiter/*` | Recruiter metrics, commission summary, profile & bank details | Earnings cards, Commercial Agreement, Placement Stats, Professional Links, Documents Vault, Bank Details (mask/reveal), Account Settings, Commission History, Private Notes, Edit Profile Modal. | `PUT /api/recruiter/profile`, `PUT /api/recruiter/bank-details`, `POST /api/upload`. Models: `User`, `BankDetails`, `Placement`, `Application`. | `RECRUITER` & `ASSOCIATE_PARTNER` on page, **`RECRUITER` only on APIs (`401` for AP!)**. **Partially Broken** | `/api/recruiter/profile` returns `password` hash & drops `mobile`, LinkedIn, WhatsApp, ResumeLink, Vault docs, and Private Notes; hardcoded `"Today"`, `"Yes"`, `"Senior Technical Recruiter"`; RSC leaks `password` & confidential `Company` names in `placements`. |
| **Notifications & Support**<br>`RecruiterNotifications`, `SupportWidget`, `/api/notifications/*`, `/api/support/ticket` | Bell alerts & FAQ + email ticket system | Bell popover polling every `10s`, dismiss (`X`), `actionUrl` deep-links; Support popover (WhatsApp link, 12-FAQ search, Ticket form). | `GET /api/notifications`, `PATCH /api/notifications/[id]/dismiss`, `POST /api/support/ticket` (Resend). Model: `Notification`. | Notifications: all 3 roles; Support UI: `RECRUITER` & `AP`; Support API: `RECRUITER` only. **Partially Broken** | `/api/support/ticket` returns `401` for AP; selection/joined/share notifications unreachable in `applications/[id]`. |
| **Retention Cron & Upload**<br>`/api/cron/retention`, `/api/upload` | 90d archive / 365d delete; Supabase file upload | API endpoints only. | `GET /api/cron/retention`, `POST /api/upload`. Models: `Candidate`, `Application`, `Placement`. | Cron: `CRON_SECRET` Bearer; Upload: any authenticated user. **Partially Implemented** | No `vercel.json` cron schedule; retention doesn't delete Supabase files; upload uses public URLs (no `/api/resumes/[id]` signed URL endpoint); upload validation uses `&&` instead of `\|\|`. |

---

## PART 5 — END-TO-END USER JOURNEYS (Verified Against Code)

### 5.1 Admin Journey
`Login (/login)` -> `Admin Dashboard (/)` -> `Companies (/companies -> /companies/new)` -> `Jobs (/jobs -> /jobs/new)` -> `Recruiters (/recruiters -> /recruiters/new)` -> `Candidates (/candidates -> /candidates/[id])` -> `Applications Kanban (/applications)` -> `Interviews (/interviews)` -> `Placements (/placements)` -> `Payout Management (/recruiter-payments)` -> `Users (/users)` -> `Password Reset (/password-resets)` -> `Settings (/settings)`.
- **Verified Working Path:** Creating a Company, creating a Job (generating `TN-YYNNN`), reviewing Recruiter-submitted candidates, requesting updates, moving applications across Kanban stages, scheduling interviews, viewing placements, settling payouts, resetting recruiter passwords, and updating Admin settings.
- **Verified Breakpoints:** Clicking **Add candidate** (`/candidates/new`) and submitting fails with `401 Unauthorized`; moving L1->L2 drops interview outcome; moving to `SELECTED`/`JOINED` sends no recruiter notification; `/placements` cannot record invoices; `/archived-candidates` must be typed manually into URL.

### 5.2 Associate Partner Journey
`Login (/recruiter-login or /login)` -> `Redirect to Admin/AP Dashboard (/)` -> `Companies (/companies)` (view-only) -> `Jobs (/jobs)` (view-only) -> `Candidates (/candidates -> /candidates/new or /candidates/[id])` -> `Applications (/applications)` -> `Interviews (/interviews)` -> `Placements (/placements)` -> `Payouts (/recruiter-payments)` -> `My Earnings (/recruiter/earnings)` -> `Support -> Raise a Ticket`.
- **Verified Working Path:** Viewing dashboard + appearing in Performance Leaderboard, viewing companies/jobs/placements/payouts with Talentonus internal margins hidden, submitting candidates via `/candidates/new` (successfully sets `recruiterId` to AP's user ID), issuing Candidate Update Requests, and tracking combined Recruiter + Operations shares on `/recruiter/earnings`.
- **Verified Breakpoints:** Clicking **Raise a Ticket** fails with `401 Unauthorized`; AP cannot change own password (`/settings` blocked, Forgot Password ignores AP); AP can unintentionally mutate Kanban stages, interviews, and recruiter accounts due to missing backend RBAC.

### 5.3 Recruiter Journey
`Login (/recruiter-login)` -> `Recruiter Dashboard (/recruiter)` -> `Job Openings (/recruiter/jobs)` -> `Submit Candidate (/recruiter/candidates/new?jobId=...)` -> `My Candidates (/recruiter/candidates)` (open modal, view 11-stage timeline, resolve `OPEN` Update Requests) -> `Interviews (/recruiter/interviews)` -> `My Profile (/recruiter/profile)` (update name/location, add `BankDetails`, view commissions) -> `Support Widget` / `Notification Bell`.
- **Verified Working Path:** Browsing `OPEN` jobs, uploading PDF/DOCX resume, submitting unique candidate, checking dashboard Action Center & Priority Tasks, answering Update Requests, checking read-only interview list, updating bank details, and submitting support tickets (if `RESEND_API_KEY` is configured).
- **Verified Breakpoints:** Editing an existing candidate (`/recruiter/candidates/[id]/edit`) forces re-uploading a resume file; saving LinkedIn/WhatsApp/Private Notes/Documents Vault on `/recruiter/profile` pretends to succeed while saving nothing; `/interviews` shows no meeting links; selection/joining notifications never arrive.

### 5.4 Candidate Journey
**Not Implemented.** There is no candidate registration, login, profile portal, self-apply form, or candidate-facing status tracker in the repository.

---

## PART 6 — DATABASE AND DATA FLOW

### 6.1 Prisma Models (13) & Enums (18)
1. **`User`** (`Role`: `ADMIN`, `RECRUITER`, `ASSOCIATE_PARTNER`; `UserStatus`: `ACTIVE`, `INACTIVE`): Core auth account (`email` unique, `password`, `mobile` unique, `location`, `lastLogin`, unused `otp`/`otpExpiry`), commercial terms (`commissionPercentage`, `paymentTermsDays`, `paymentReleaseCondition`, `recruiterType`, `agreementSigned`, `agreementDate`, `agreementExpiryDate`). Connects `1:1` to `BankDetails`, `1:N` to `Candidate`, `Placement`, `Interview`, `PasswordResetRequest`, `Notification`, `OperationsPayout`, and `CandidateUpdateRequest` (`RequestRecruiter`, `RequestCreator`, `RequestResolver`).
2. **`BankDetails`**: `userId` (unique FK `onDelete: Cascade`), `accountName`, `accountNumber`, `bankName`, `ifscCode`, `cancelledChequeUrl`.
3. **`Company`** (`CompanyStatus`: `ACTIVE`, `INACTIVE`): Profile, `isConfidential`, operational metadata, 4 interview round templates, and Admin commercial terms (`recruitmentFeePercentage`, `paymentTermsDays`, `replacementPeriodDays`, `gstApplicable`, `clientAgreementSigned`, `agreementExpiryDate`, `commercialRemarks`). Connects `1:N` to `Job` and `Placement`.
4. **`JobSequence`**: Composite sequential counter keyed by `year` (`Int @id`) for `TN-YYNNN`.
5. **`Job`** (`JobTiming`: `FULL_TIME|PART_TIME|CONTRACT`; `JobPriority`: `HIGH|MEDIUM|LOW`; `JobStatus`: `OPEN|ON_HOLD|CLOSED`; `JobGender`: `MALE|FEMALE|BOTH`): `jobReference` (`@unique`), details, optional `companyId` FK. Connects `1:N` to `Application`, `Placement`, `Interview`.
6. **`Candidate`** (`CandidateStatus`: `ACTIVE`, `ARCHIVED`): `firstName`, `lastName`, `email` (`@unique`), `phone` (checked via app query, **not `@unique` in DB**), salary/exp/notice/skills/remarks, `resumeUrl`, `resumeFileName`, `portfolioUrl`, `recruiterId` FK. Connects `1:N` to `Application`, `Placement`, `Interview`, `CandidateUpdateRequest`.
7. **`Application`** (`ApplicationStatus`: 13 values): Links `jobId` + `candidateId` (**missing `@@unique([jobId, candidateId])`**), `status`, `statusChangeReason`, `offeredCTC`. Connects `1:1` to `Placement` and `1:N` to `Interview`.
8. **`Placement`** (`PlacementStatus`: `SELECTED|JOINED|INVOICE_GENERATED|INVOICE_PAID|RECRUITER_PAID`): Unique `applicationId` FK plus denormalized `candidateId`, `companyId`, `jobId`, `recruiterId`, financial splits (`offeredCTC`, `placementValue`, `recruiterCommissionPercentage`, `recruiterShare`, `talentonusShare`), `expectedJoiningDate`, `joiningDate`, `recruiterPaymentStatus` (`"PENDING"`/`"PAID"`), `recruiterPaidDate`, and unused invoice fields. Connects `1:1` to `OperationsPayout`.
9. **`OperationsPayout`** (`PayoutStatus`: `PENDING`, `PAID`): Optional unique `placementId` (`onDelete: SetNull`), `associatePartnerId` (`onDelete: Restrict`), `amount`, `status`, `paidDate`, historical snapshots `candidateName` and `companyName`.
10. **`PasswordResetRequest`** (`PasswordResetStatus`: `PENDING`, `COMPLETED`): Links to `User`.
11. **`Notification`** (`NotificationType`: `NEUTRAL`, `SUCCESS`, `ERROR`): `userId`, `message`, `type`, `isDismissed`, `actionUrl`.
12. **`Interview`** (`InterviewStatus`: `SCHEDULED|COMPLETED|CANCELLED|NO_SHOW`; `InterviewRound`: `L1|L2|FINAL_ROUND`; `InterviewMode`: `ONLINE|OFFLINE`): Links to `Application`, `Candidate`, `Job` (`onDelete: Cascade`), `recruiterId` (`onDelete: SetNull`), `interviewDate`, `meetingLink`.
13. **`CandidateUpdateRequest`** (`UpdateRequestStatus`: `OPEN`, `RESOLVED`; `UpdateRequestPriority`: `NORMAL`, `HIGH`): Links to `Candidate` (`onDelete: Cascade`), `recruiter`, `requestedBy`, optional `resolvedBy`, `requestText`, `responseText`, `resolvedAt`.

### 6.2 Entity Relationship Overview
```
Company (1) ───< Job (N) ───< Application (N) >─── Candidate (N) >─── User (Recruiter/AP)
  │                 │               │                  │                  │
  │                 │               ├─(1:1) Placement ─┼─(1:1) OpsPayout  ├─(1:1) BankDetails
  │                 │               │                                     ├─(1:N) Notifications
  │                 │               └─(1:N) Interview                     ├─(1:N) ResetRequests
  │                 └─────────────────────────────────────────────────────┼─(1:N) UpdateRequests
  └───────────────────────────────────────────────────────────────────────┘
```

### 6.3 Document Storage & Migration Drift
- **Document Storage:** Files are stored in Supabase Storage bucket `resumes` with randomized filenames (`{timestamp}-{random}.{ext}`). URLs are saved as public links (`publicUrl`) on `Candidate.resumeUrl` and `BankDetails.cancelledChequeUrl`.
- **Database Migration Status (CRITICAL DRIFT):** `prisma/migrations/` has only 12 migrations (most from May–June 2026, plus `20261012_add_shortlisted_and_submitted_to_client_stages`). **Seven entire models** (`BankDetails`, `JobSequence`, `OperationsPayout`, `PasswordResetRequest`, `Notification`, `Interview`, `CandidateUpdateRequest`), **nine entire enums**, `Role.ASSOCIATE_PARTNER`, `ApplicationStatus` interview-stage changes, and `15+` columns (`lastLogin`, `Candidate.status`, `Job.jobReference`, `Company.isConfidential`, `Placement.expectedJoiningDate`, etc.) **have no migration files**. Meanwhile, `User.otp`/`otpExpiry` were dropped in migration `20260530142508_remove_otp` yet remain in `schema.prisma`. Commit `bfd31f8` notes production DB changes were previously applied manually via SQL or `db push`. Live Supabase schema parity **Needs Verification**.

---

## PART 7 — BUSINESS RULES AND AUTOMATIONS

| Rule / Automation | Classification | Verified Implementation Details |
| :--- | :--- | :--- |
| **Candidate Uniqueness** | **Fully Implemented** (for Recruiter/AP POST) | `POST /api/candidates` checks `phone` globally (`findFirst`) and relies on `Candidate.email @unique`. Not normalized (case/whitespace) and bypassed if Admin inline edit changes email/phone carelessly. |
| **13-Stage Pipeline & Mandatory Reasons** | **Fully Implemented** | `PATCH /api/applications/[id]` rejects empty `statusChangeReason` (`400`) for `REJECTED`/`BACKED_OUT` and clears reason on other transitions. |
| **Job Reference Sequence (`TN-YYNNN`)** | **Fully Implemented** | `jobs/new/page.tsx` uses `Asia/Kolkata` 2-digit year + atomic PostgreSQL `INSERT ... ON CONFLICT DO UPDATE` on `JobSequence`. |
| **Placement & Commission Calculation** | **Partially Implemented** | Runs inside `$transaction` on `SELECTED`: requires `offeredCTC`, `expectedJoiningDate`, and `job.companyId`. Computes `placementValue`, `recruiterShare`, `talentonusShare`. **Gap:** Skipped if transitioning directly to `JOINED`. |
| **Associate Partner 25% Ops Share & Self-Sourced Exclusion** | **Partially Implemented** | Computes `talentonusShare * 0.25` for first `ASSOCIATE_PARTNER` user unless `candidate.recruiterId === opsPartner.id`. **Limitation:** Hardcodes single AP via `findFirst` and creates duplicate payouts if `Placement` was deleted after a `PAID` ops payout and recreated. |
| **Financial Lock & Payout Join Gate** | **Partially Implemented** | Financial lock blocks changing `offeredCTC` once recruiter or ops payout is `PAID`. **Gaps:** `markRecruiterPaid` lacks server-side `JOINED` check; rolling back from `SELECTED`/`JOINED` still deletes `Placement` even when `PAID`. |
| **Notifications** | **Partially Implemented (Broken on Selected/Joined)** | Atomic/post-transaction notifications work for Candidate Creation, Screening/Shortlisted/Submitted to Client/Interviews/Rejected/Backed Out, Update Requests, and Payouts; **dead code blocks `SELECTED`, `JOINED`, and share-change notifications**. |
| **Interview Sync & History** | **Partially Implemented (Broken on L1->L2)** | `KanbanBoard` -> `PATCH /api/applications/[id]` creates `Interview` on L1/L2/Final schedule and cancels `FINAL_ROUND` when moving on, **but drops `interviewOutcome` during L1->L2/L2->Final** and mutates history on `/interviews` reschedule. |
| **Confidential Client Masking** | **Partially Implemented (Security Leak)** | Visually masked as `"Confidential Client"` in `/recruiter/jobs` and `/recruiter/profile` UI, **but full `Company` objects leak in RSC/API payloads**. |
| **Candidate 90d Archive / 365d Retention** | **Partially Implemented** | `GET /api/cron/retention` archives `>90d` and deletes `>365d` rows, **but `vercel.json` is absent and Supabase Storage files are never deleted**. |
| **Document Validation** | **Partially Implemented** | 5MB max size; client checks PDF/DOC/DOCX on candidate forms; `/api/upload` checks PDF/DOC/DOCX/PNG/JPG with `&&` (bypassable MIME/extension mismatch) and uses public URLs. |

---

## PART 8 — CURRENT PROBLEMS AND DEVELOPMENT GAPS

1. **Existing Bugs (Critical / High):**
   - `ADMIN` gets `401` creating candidates on `/candidates/new` (business impact: Admin cannot add candidates at all).
   - `SELECTED` & `JOINED` early returns skip recruiter notifications (recruiters are not notified of selections/commissions/joinings).
   - `KanbanBoard` drops `interviewOutcome` on L1->L2 / L2->Final Round scheduling (interviews stay orphaned as `SCHEDULED`).
   - `NewCandidateClientForm` blocks editing a candidate unless a new resume is uploaded.
   - Next.js 16 `params` non-Promise typing in `jobs/[id]/page.tsx` and `recruiter/candidates/[id]/edit/page.tsx` threatens `next build`.
   - `markRecruiterPaid` lacks server-side `JOINED` validation and logs debug payloads.
   - `deleteCandidate` fails with FK error if a `Placement` exists.
   - `JobListingClient` (`jobs`), `AdminInterviewsClient`, `PasswordResetsClient`, `UserListClient` cache initial props in `useState`, breaking live filter/refresh updates.
2. **Broken or Incomplete Workflows:**
   - Recruiter Profile (`ProfileClientView.tsx`) collects 7 non-persisted fields and displays hardcoded `"Today"` / `"Yes"` values.
   - `ASSOCIATE_PARTNER` Support button (`401` on submit), password reset (`requestPasswordReset` ignores AP), and `/settings` (`ADMIN` only).
   - Skipping `SELECTED` -> `JOINED` skips `Placement` creation.
   - Admin login on `/recruiter-login` creates a redirect dead-end.
3. **Missing Features:**
   - Placement invoice generation & client payment tracking (`INVOICE_GENERATED`, `INVOICE_PAID`, invoice number/amount/dates), plus placement edit/delete.
   - Candidate filters/search on `/recruiter/candidates` and `/companies`.
   - Interview `meetingLink` UI display and immutable reschedule history.
   - Navigation link to `/archived-candidates`.
   - Automated tests and CI/CD pipelines.
4. **Inconsistent UI Behaviour:** `Application` status badges relabeled on `/companies/[id]` (`SCREENING`->`SUBMITTED`, `L1_CLEARED`->`SHORTLISTED`); `KanbanBoard` title says "Drag and drop" despite using dropdowns; `Sidebar` flashes Admin links during session hydration and lacks mobile navigation.
5. **Backend & Frontend Mismatches:** `/api/candidates` vs `AdminNewCandidateClientForm`; `/api/support/ticket` vs `Sidebar`/`LayoutWrapper`; `/api/recruiter/profile` vs `ProfileClientView`; `KanbanBoard` vs `/api/applications/[id]` early returns; `Associate Partner` UI restrictions vs API/Server Action permissions.
6. **Database Issues:** Severe `prisma/migrations/` drift (7 missing models, 9 missing enums, orphan `otp`/`otpExpiry`, missing `@@unique([jobId, candidateId])`, non-unique `Candidate.phone` at DB level).
7. **Security & Permission Problems:** Password hashes leaked in APIs/RSC payloads (`/api/interviews`, `/api/recruiter/profile`, `/interviews`, `/recruiter/interviews`, `/recruiter/profile`, `/recruiter-payments`); confidential company info/commercials leaked to recruiters; public resume URLs instead of signed URLs; missing role check in `candidates/[id]/edit` server action; AP able to mutate applications/interviews/recruiters/candidates/jobs; open non-prod cron fallback.
8. **Performance Concerns:** Full-table in-memory loops for stats on `/`, `/companies`, `/recruiter`, and `/recruiter/profile`; unpaginated tables on `/applications`, `/interviews`, `/placements`, `/recruiter/candidates`; `10s` unconditional notification polling across all users; duplicate `application.findUnique` query in `PATCH /api/applications/[id]`.
9. **Unmerged PRs & Useful Dropped Changes:** Historical commits `02509c1` (signed resume URLs + confidential payload stripping), `93c1037` (`JOINED` payout guard), `d99c775` (dead profile field cleanup), `b9b1949` (placement delete), `5a1ea65` (completed reset delete), and `62487e4`/`05f3be3` (`vercel.json`) sit unmerged on pre-baseline branches and were omitted when `e384b7b` reset `main`.
10. **Technical Debt:** Swallowed DB errors before `redirect()` in 5 pages, unused `@vercel/blob` dependency, `eslint-config-next` version skew (`16.2.6` vs `16.5.1`), `AGENTS.md` referencing missing `JULES_MIGRATION_REFERENCE.md`.

---

## PART 9 — COMPLETE FEATURE INVENTORY (Summary)

A complete, item-by-item matrix covering all modules and features with Frontend, Backend, Database, API, Issue, and Dependency statuses is maintained in the companion document:
- [ATS_MASTER_FEATURE_INVENTORY.md](file:///Users/360technosoft/Music/Music/ATS/talentonus-ats/ATS_MASTER_FEATURE_INVENTORY.md)

---

## PART 10 — FINAL PRODUCT ASSESSMENT

1. **What can our ATS currently do successfully?**
   Manage client companies & commercial terms; create jobs with atomic `TN-YYNNN` references; expose `OPEN` jobs publicly via API; allow Recruiters & Associate Partners to submit candidates with resumes; filter/paginate candidates (Admin/AP); track 13-stage pipelines & schedule interviews; exchange candidate update requests; calculate placements & AP 25% operations payouts; and display role-specific dashboards and earnings.
2. **What are the actual end-to-end workflows that work today?**
   (a) Admin creates Company + Job -> Recruiter views Job & submits Candidate -> Admin/AP moves Candidate through Screening/Shortlisted/Client Submission/L1/L2/Selected/Joined -> Admin marks Payouts Paid.
   (b) Admin/AP issues Candidate Update Request -> Recruiter resolves it via modal -> Admin/AP receives notification.
   (c) Recruiter requests Password Reset -> Admin fulfills reset -> Recruiter logs in with new password.
   (d) Recruiter updates bank details & submits support ticket via Resend.
3. **Which workflows are incomplete?**
   Admin adding candidates (`401`); L1->L2 interview outcome syncing; selection/joined recruiter notifications; Recruiter editing candidates without re-uploading a resume; Recruiter profile links/vault/notes saving; AP support tickets & self-service password reset/settings; Placement invoicing lifecycle; Interview `meetingLink` viewing & immutable rescheduling; Automated retention scheduling + storage deletion.
4. **What is the biggest functional limitation?**
   **Broken cross-role consistency combined with missing database migration integrity:** Admins cannot create candidates through the UI (`/candidates/new` returns `401`), Associate Partner boundaries are unenforced in backend actions/APIs, and `prisma/migrations/` cannot reproduce the database schema.
5. **Which features are ready for real users?**
   Core Company management, Job creation (`TN-YYNNN`), Public Jobs API, Recruiter candidate submission, Admin/AP Candidate filtering & pagination, Update Requests, Password Resets, and Admin Settings are functionally usable *for internal trusted testing*, **but not ready for untrusted external recruiters** due to security leaks.
6. **What needs fixing before production?**
   (1) Strip password hashes & confidential client data from all APIs/RSC payloads; (2) Restore `/api/resumes/[id]` signed URLs & private storage paths; (3) Fix Admin `POST /api/candidates` (`401`), `SELECTED`/`JOINED` early-return notifications, L1->L2 `interviewOutcome`, Recruiter candidate edit resume check, Next 16 `params` types, and `markRecruiterPaid` server guard; (4) Lock down `AP` RBAC & `candidates/[id]/edit`; (5) Reconcile Prisma migrations against live Supabase DB and add `vercel.json`.
7. **What should we develop next?**
   Execute the security & blocker fixes first (Phase 1), stabilize Prisma migrations + Placement invoicing + Profile/Support alignment (Phase 2), and add automated CI + RBAC/pipeline integration tests (Phase 3).
8. **What should we avoid developing because similar functionality already exists?**
   Do **not** build a separate Associate Partner dashboard (root `/` + `/recruiter/earnings` already serve AP), a separate `CandidateFilterClient` (already built as `CandidateFilters.tsx`), a separate `/api/auth/forgot-password` endpoint (`recruiter-login/actions.ts` handles resets), or a new job reference generator (`JobSequence` + `TN-YYNNN` is already atomic).
9. **What are the dependencies between pending features?**
   - **Private Resume Signed URLs** depend on updating `POST /api/upload` and keeping backward compatibility for legacy public URLs in `Candidate.resumeUrl` and `BankDetails.cancelledChequeUrl`.
   - **Placement Invoicing & Delete Placement** depend on fixing `markRecruiterPaid` `JOINED` validation and protecting `PAID` `OperationsPayout` snapshots.
   - **Any Schema Changes (e.g., Recruiter Profile fields or `Application` unique constraints)** depend on first reconciling `prisma/migrations/` with production Supabase.
   - **AP Support & Settings** depend on finalizing the exact `ASSOCIATE_PARTNER` permission specification.
10. **What is the recommended order for completing the product?**
    1. **Blockers & Data-Leak Hotfixes** (Admin candidate create, Next 16 `params`, notifications early-return, interview outcome sync, resume signed URLs, password hash & confidential company stripping, `markRecruiterPaid` guard).
    2. **RBAC & DB Stabilization** (unified auth helpers, AP restrictions, Prisma migration reconciliation, Recruiter Profile/Support alignment).
    3. **Remaining Functional Modules** (Placement invoicing, `meetingLink` UI, interview immutable history, retention file cleanup + `vercel.json`, client state prop sync).
    4. **Testing, Performance & Production Hardening** (CI, integration/E2E tests, SQL aggregations, rate limiting).
