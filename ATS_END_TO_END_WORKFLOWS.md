# Talentonus ATS — End-to-End Workflows & User Journeys

**Baseline:** `talentonus-ats` (`main` @ `45c8851`)
**Verification Rule:** Only workflows verified in actual source code (`src/` and `prisma/schema.prisma`) are documented as implemented. Broken or missing steps are explicitly flagged.

---

## 1. High-Level Recruitment & Revenue Architecture Flow

```mermaid
flowchart LR
    C["1. Client Company Created (Admin)"] --> J["2. Job Created + TN-YYNNN (Admin)"]
    J --> PUB["OPEN Jobs Live on Public API + Recruiter Portal"]
    J --> SUB["3. Candidate + Application Created (Recruiter / AP)"]
    SUB --> REV["4. Screening / Shortlisted / Submitted to Client (Admin / AP)"]
    REV --> UR["Optional: Candidate Update Request <-> Recruiter Resolve"]
    REV --> INT["5. L1 / L2 / Final Interview Scheduled + Tracked"]
    INT --> SEL["6. SELECTED: offeredCTC + expectedJoiningDate"]
    SEL --> PL["Placement + 25% OperationsPayout Created"]
    PL --> JND["7. JOINED: joiningDate Set"]
    JND --> PAY["8. Admin Marks Recruiter & Ops Payouts PAID"]
    INT --> REJ["REJECTED / BACKED_OUT (Reason Required)"]
    SEL --> REJ
```

---

## 2. Stage-by-Stage Recruitment Lifecycle (Verified Execution Details)

### Stage 1: Client & Company Onboarding
- **Initiator / Role:** `ADMIN` only (`/companies/new`, `/companies/[id]/edit`, `deleteCompany` in `src/app/companies/actions.ts`).
- **Required Info:** `name` (required). Optional: `isConfidential`, `industry`, `website`, `location`, `totalEmployees`, `workingDays`, `workingHours`, `clientSince`, `status`, `contactPerson`, `phone`, `email`, `round1Name`..`finalRoundDesc`, `notes`, commercial terms (`recruitmentFeePercentage`, `paymentTermsDays`, `replacementPeriodDays`, `gstApplicable`, `clientAgreementSigned`, `agreementExpiryDate`, `commercialRemarks`).
- **Frontend:** Standard HTML `<form action={createCompany | updateCompany}>`.
- **Backend / API:** Next.js inline Server Action (`"use server"`).
- **DB Operations:** `prisma.company.create` / `update`. Soft delete (`status = INACTIVE`) if `_count.jobs > 0`; hard delete otherwise.
- **Next Stage:** Company available in Job Creation dropdown (`/jobs/new`).
- **On Failure:** Inline actions throw `Error("Unauthorized")` or uncaught Prisma errors; no inline validation banner is rendered on the form.

### Stage 2: Job Creation & Publishing
- **Initiator / Role:** `ADMIN` only (`/jobs/new`, `/jobs/[id]/edit`, `deleteJob` in `src/app/jobs/actions.ts`).
- **Required Info:** `companyId`, `title`, `department`, `location`, `vacancies` (min 1). Optional: `industry`, `experience`, `education`, `salaryRange`, `workingDays`, `workingHours` (auto-filled from Company on selection in `NewJobClientForm.tsx`), `skills`, `jobTiming`, `priority`, `status` (default `OPEN`), `gender`, `description`.
- **Frontend:** `NewJobClientForm.tsx` triggers inline Server Action `createJob`.
- **Backend / DB:** Inside `prisma.$transaction`:
  1. Computes 2-digit year in `Asia/Kolkata`.
  2. Executes atomic PostgreSQL `INSERT INTO "JobSequence" ... ON CONFLICT ("year") DO UPDATE SET "lastNumber" = "JobSequence"."lastNumber" + 1 RETURNING "lastNumber"`.
  3. Formats `jobReference = "TN-{YY}{NNN}"` and inserts `Job`.
- **Publishing:** Setting `status = OPEN` exposes the job on `/recruiter/jobs` and public `GET /api/public/jobs` + `GET /api/public/jobs/[id]` (without company fields).
- **Next Stage:** Recruiters/APs view job and submit candidates.
- **On Failure:** `jobs/new/page.tsx` and `jobs/[id]/edit/page.tsx` catch DB errors, log to `console.error`, and still call `redirect("/jobs")` (errors are hidden from user). `deleteJob` blocks deletion if `_count.applications > 0`.

### Stage 3: Candidate Registration / Self-Apply
- **Status:** **Not Implemented.** No candidate self-registration, candidate login, or public application submission endpoint exists.

### Stage 4: Candidate Profile Creation, Resume Upload & Initial Application
- **Initiator / Role:** `RECRUITER` (`/recruiter/candidates/new`) or `ASSOCIATE_PARTNER` (`/candidates/new` or `/recruiter/candidates/new`).
  - **BLOCKER:** `ADMIN` visiting `/candidates/new` (`AdminNewCandidateClientForm.tsx`) fails on submit with **`401 Unauthorized`** because `POST /api/candidates` restricts access to `["RECRUITER", "ASSOCIATE_PARTNER"]`.
- **Required Info:** `jobId`, `firstName`, `email`, `phone`, `currentLocation`, `experience`, `expectedSalary`, `noticePeriod`, `skills`, `resumeFile` (`.pdf`, `.doc`, `.docx`, `<= 5MB`). Optional: `lastName`, `currentSalary`, `portfolioUrl`, `remarks`.
- **Frontend Flow (`NewCandidateClientForm.tsx` / `AdminNewCandidateClientForm.tsx`):**
  1. Validates file size/extension client-side -> sends `FormData` to `POST /api/upload`.
  2. Receives `filePath` (public Supabase URL) and `fileName`, attaches them to `FormData`, and posts to `POST /api/candidates`.
- **Backend / API & DB Writes:**
  1. `POST /api/upload` uploads to Supabase Storage bucket `resumes` and returns `publicUrl`.
  2. `POST /api/candidates` checks global `phone` uniqueness (`prisma.candidate.findFirst`), inserts `Candidate` (`status: ACTIVE`, `recruiterId: session.user.id`, catches `P2002` on `email`), inserts `Application` (`status: SUBMITTED`), and runs `prisma.notification.createMany` for all `ADMIN` and `ASSOCIATE_PARTNER` users (`actionUrl: /candidates/{id}`).
- **Next Stage:** Application enters `SUBMITTED` column on `/applications` Kanban.
- **On Failure:** Duplicate `phone` returns `400`; duplicate `email` returns `500` with formatted `P2002` error message rendered in form error box. Note: Previously uploaded file in Supabase is not rolled back if candidate insert fails.

### Stage 5: Manual Application Assignment (Existing Candidate -> Another Job)
- **Initiator / Role:** `ADMIN` or `ASSOCIATE_PARTNER` via `/applications/new`.
- **Required Info:** `jobId` (from `OPEN` jobs), `candidateId` (bug: query loads all candidates including `ARCHIVED`).
- **Backend / DB:** Inline Server Action `createApplication` inserts `Application` (`status: SUBMITTED`). No duplicate `(jobId, candidateId)` check exists.
- **On Failure:** Catches and logs error, then redirects to `/applications`.

### Stage 6: Screening, Shortlisting, Client Submission & Update Requests
- **Pipeline Stage Updates:**
  - **Initiator / Role:** `ADMIN` or `ASSOCIATE_PARTNER` (RBAC gap: AP should be view-only) via `/applications` (`KanbanBoard.tsx`).
  - **Frontend -> Backend:** Selecting `SCREENING`, `SHORTLISTED`, `SUBMITTED_TO_CLIENT`, `L1_CLEARED`, or `L2_CLEARED` invokes `PATCH /api/applications/[id]`.
  - **DB:** Updates `Application.status`, clears `statusChangeReason`, deletes any `Placement` + `PENDING` `OperationsPayout` if moving backwards from `SELECTED`/`JOINED`, and creates a `Notification` for `candidate.recruiterId`.
  - **On Failure:** Frontend rolls back optimistic card move and shows red error toast.
- **Candidate Update Request Loop:**
  - `ADMIN` or `ASSOCIATE_PARTNER` opens `/candidates/[id]` -> clicks `Request Update` -> `POST /api/candidate-requests` atomically creates `CandidateUpdateRequest` (`status: OPEN`, `priority: NORMAL|HIGH`) + `Notification` (`actionUrl: /recruiter/candidates?candidateId={id}`).
  - Targeted `RECRUITER` (or `AP` if creator) opens candidate modal on `/recruiter/candidates` -> enters `responseText` -> `PATCH /api/candidate-requests/[id]/resolve` atomically sets `status = RESOLVED`, `resolvedAt`, `resolvedById` + notifies `requestedById` (`actionUrl: /candidates/{candidateId}`).
  - **On Failure:** Missing `candidate.recruiterId` returns `400`; unauthorized resolver returns `403`.

### Stage 7: Interview Scheduling, Outcomes & Rescheduling
```mermaid
sequenceDiagram
    participant Admin as Admin / AP
    participant Kanban as KanbanBoard.tsx
    participant AppAPI as PATCH /api/applications/[id]
    participant IntAPI as PATCH /api/interviews/[id]
    participant DB as PostgreSQL
    participant Rec as Recruiter

    Admin->>Kanban: Move card to L1_SCHEDULED / L2_SCHEDULED / FINAL_ROUND_SCHEDULED
    Kanban->>Admin: Modal (Date, Time, Mode, Meeting Link + L1/L2 Outcome if leaving L1/L2)
    Admin->>Kanban: Submit Modal
    Kanban->>AppAPI: PATCH { status, interviewData } (BUG: omits interviewOutcome!)
    AppAPI->>DB: Transaction: Create Interview(SCHEDULED) + Update Application.status
    AppAPI->>DB: Create Notification for Recruiter
    Rec-->>DB: Polls GET /api/notifications every 10s
    Admin->>IntAPI: On /interviews, mark COMPLETED / CANCELLED / NO_SHOW or Reschedule
    IntAPI->>DB: Mutates Interview row directly (does not update Application.status)
```
- **Failure / Bug States:**
  1. Transitioning from `L1_SCHEDULED` -> `L2_SCHEDULED` (or `L2_SCHEDULED` -> `FINAL_ROUND_SCHEDULED`) forces selecting an L1/L2 outcome in the modal, **then drops `interviewOutcome`** in `handleInterviewModalSubmit` (`KanbanBoard.tsx:181`), leaving the earlier `Interview` row stuck at `SCHEDULED`.
  2. Transitioning from `L1_SCHEDULED`/`L2_SCHEDULED` to non-interview stages (`L1_CLEARED`, `SELECTED`, `REJECTED`, `BACKED_OUT`) *does* pass `interviewOutcome` properly.
  3. Leaving `FINAL_ROUND_SCHEDULED` automatically marks `FINAL_ROUND` scheduled interviews `CANCELLED`.
  4. Rescheduling via `PATCH /api/interviews/[id]` mutates the existing `CANCELLED`/`NO_SHOW` row back to `SCHEDULED` instead of preserving immutable history, and does not sync `Application.status`.

### Stage 8: Rejection & Back-Out Handling
- **Initiator / Role:** `ADMIN` or `ASSOCIATE_PARTNER` via `KanbanBoard.tsx`.
- **Required Info:** Non-empty `statusChangeReason` (plus `interviewOutcome` if leaving `L1_SCHEDULED` or `L2_SCHEDULED`).
- **Backend / DB:** `PATCH /api/applications/[id]` validates non-empty reason (`400` if blank), updates `Application`, deletes `PENDING` `OperationsPayout` and `Placement` if moving from `SELECTED`/`JOINED`, and creates an `ERROR` `Notification` containing the reason for the recruiter.

### Stage 9: Selection, Placement & Revenue Share Generation
- **Initiator / Role:** `ADMIN` (or `AP` via RBAC gap) moving application to `SELECTED`.
- **Required Info:** `offeredCTC` (`Float`) and `expectedJoiningDate` (`ISO Date`).
- **Backend / DB (`PATCH /api/applications/[id]`):**
  1. Verifies `job.companyId` is non-null (`400` otherwise).
  2. Checks Financial Lock: if existing `Placement` has `recruiterPaymentStatus === 'PAID'` or linked `OperationsPayout.status === 'PAID'`, altering `offeredCTC` returns `400`.
  3. Computes splits (`company.recruitmentFeePercentage`, `user.commissionPercentage`, `talentonusShare * 0.25`).
  4. Upserts `Placement` (`status: SELECTED`, `expectedJoiningDate`).
  5. Finds first `ASSOCIATE_PARTNER` (`findFirst`); if found and `candidate.recruiterId !== opsPartner.id`, upserts `OperationsPayout` (`status: PENDING`).
- **CRITICAL BUG:** Line 227 returns early right after the transaction, **skipping notification creation** (lines 416–500).

### Stage 10: Joining & Payout Settlement
- **Joining (`JOINED`):**
  - Moving `SELECTED` -> `JOINED` updates `Application.status = 'JOINED'` and updates existing `Placement` (`status: 'JOINED'`, `joiningDate: new Date()`).
  - **CRITICAL BUG 1:** Line 359 returns early, **skipping the recruiter notification**.
  - **CRITICAL BUG 2:** Moving directly to `JOINED` without visiting `SELECTED` creates **zero `Placement` and zero `OperationsPayout`**.
- **Payout Settlement (`/recruiter-payments`):**
  - `ADMIN` only for actions (`markRecruiterPaid`, `markOperationsSharePaid` in `src/app/recruiter-payments/actions.ts`).
  - Client UI blocks `Mark as Paid` when `application.status === 'SELECTED'` (showing confirmation modal linking to `/applications`).
  - **BUG:** `markOperationsSharePaid` checks `application.status === 'SELECTED'` on the server, whereas `markRecruiterPaid` **has no server-side status check** and does not update `Placement.status` to `RECRUITER_PAID`.
  - Both actions create a `SUCCESS` `Notification` for the Recruiter / Associate Partner.

### Stage 11: Recruitment Closure & Retention
- **Job Closure:** Manual edit of `Job.status = CLOSED` on `/jobs/[id]/edit`.
- **Client Invoicing:** **Not Implemented** (`INVOICE_GENERATED`, `INVOICE_PAID`, `invoiceNumber`, `invoiceDate`, `invoiceAmount`, `paymentReceivedDate` have no UI or API).
- **Retention Cron (`GET /api/cron/retention`):** Archives `ACTIVE` candidates created `>90` days ago to `ARCHIVED`; permanently deletes `ARCHIVED` candidates (and their `Placement` and `Application` rows; `Interview` and `CandidateUpdateRequest` cascade) created `>365` days ago. **Missing:** `vercel.json` schedule and Supabase file deletion.

---

## 3. Practical End-to-End User Journeys (Verified Navigation)

### 3.1 Admin User Journey
1. **Sign In:** Navigate to `/login` -> enter credentials -> redirected to `/`.
2. **Setup Client & Requisition:** Sidebar `Companies` (`/companies`) -> `Add Company` (`/companies/new`) -> fill commercial fee % & interview rounds -> `Save Company`. Then Sidebar `Jobs` (`/jobs`) -> `Create New Job` (`/jobs/new`) -> select company (auto-fills working days/hours) -> `Create Job` (`TN-YYNNN` assigned).
3. **Review Incoming Candidates:** Notification Bell alerts on new recruiter submissions -> click notification (`/candidates/{id}`) or open Sidebar `Candidates` (`/candidates`) -> filter by Name/Job/Stage/Recruiter -> inspect resume & profile -> click `Request Update` if clarification is needed. *(Cannot currently add candidates on `/candidates/new` due to `401` bug.)*
4. **Drive Hiring Pipeline:** Sidebar `Applications` (`/applications`) -> update candidate stage dropdown on `KanbanBoard` through Screening -> Shortlisted -> Submitted to Client -> L1/L2/Final Round (filling Schedule Interview modal) -> Selected (entering `offeredCTC` + `expectedJoiningDate`) -> Joined.
5. **Track Interviews & Payouts:** Sidebar `Interviews` (`/interviews`) to mark `COMPLETED`/`NO_SHOW`/`CANCELLED` or reschedule -> Sidebar `Placements` (`/placements`) to inspect margins -> Sidebar `Recruiter Payouts` (`/recruiter-payments`) to mark Recruiter & Operations payouts `PAID`.
6. **Administration:** Sidebar `Recruiters` (`/recruiters`) to onboard/edit recruiters or APs -> `Users` (`/users`) to enable/disable accounts & audit `lastLogin` -> `Password Reset` (`/password-resets`) to fulfill reset requests -> `Settings` (`/settings`) to update Admin credentials. *(Must manually visit `/archived-candidates` to restore 90d+ archived candidates.)*

### 3.2 Associate Partner User Journey
1. **Sign In:** Navigate to `/recruiter-login` (or `/login`) -> redirected to `/` (Admin/AP Dashboard; AP also appears in Top-5 Performance Leaderboard if they submit candidates).
2. **View Agency Pipeline:** Sidebar exposes `Dashboard`, `Companies`, `Placements`, `Recruiter Payouts`, `Jobs`, `Candidates`, `Applications`, `Interviews`, `Recruiters`, and `My Earnings`.
3. **Submit Own Candidates (Optional):** Can visit `/candidates/new` (or `/recruiter/candidates/new`) -> submit candidate -> attributed to AP's `User.id` -> earns standard `recruiterShare` (not `OperationsPayout`).
4. **Collaborate & Track Earnings:** Issue `Request Update` on `/candidates/[id]`; track combined Recruiter Share + 25% Operations Share under Sidebar `My Earnings` (`/recruiter/earnings`).
5. **Current Dead-Ends:** Clicking Sidebar `Support -> Raise a Ticket` fails with `401`; cannot change own password (`/settings` blocked, Forgot Password ignores AP); mistakenly granted mutation access on `/applications`, `/interviews`, `/recruiters`, and delete server actions.

### 3.3 Recruiter User Journey
1. **Sign In:** Navigate to `/recruiter-login` (can click `Forgot password?` if locked out) -> redirected to `/recruiter` (Recruiter Dashboard).
2. **Browse Jobs & Submit Candidates:** Sidebar `Job Openings` (`/recruiter/jobs`) -> click `View` to read job details (confidential client masked in UI) -> click `Submit Candidate` -> `/recruiter/candidates/new?jobId=...` -> upload PDF/DOCX resume + candidate details -> submit.
3. **Monitor Progress & Resolve Updates:** Check Notification Bell or `/recruiter` Action Center -> open Sidebar `My Candidates` (`/recruiter/candidates`) -> click candidate to view 11-stage timeline (or rejection/backout reason) and resolve `OPEN` Update Requests inline. *(Editing on `/recruiter/candidates/[id]/edit` currently forces re-uploading resume.)*
4. **Track Interviews, Bank Details & Support:** Sidebar `Interviews` (`/recruiter/interviews`) for read-only interview schedule -> Sidebar `My Profile` (`/recruiter/profile`) to inspect commission cards and update `BankDetails` -> Sidebar `Support` for WhatsApp, FAQs, or raising an email ticket. *(Earnings also viewable at `/recruiter/earnings` via direct URL.)*

### 3.4 Candidate Journey
- **Verified Status:** **No candidate-facing workflow exists.** Candidates interact solely outside the ATS with Recruiters and Clients; Recruiters/APs enter and maintain all candidate records on their behalf.

---

## 4. Candidate Update Request, Password Reset & Support Workflows

| Workflow | Trigger | Backend / DB Effect | Notification / Feedback |
| :--- | :--- | :--- | :--- |
| **Candidate Update Request** | Admin/AP clicks `Request Update` on `/candidates/[id]` | `POST /api/candidate-requests` creates `CandidateUpdateRequest(OPEN)` + `Notification` for assigned `recruiterId` | Recruiter resolves via `/recruiter/candidates` modal -> `PATCH .../resolve` updates row to `RESOLVED` + notifies `requestedById` |
| **Recruiter Password Reset** | Recruiter clicks `Forgot password?` on `/recruiter-login` | `requestPasswordReset` creates `PasswordResetRequest(PENDING)` if none pending | Admin opens `/password-resets` -> `processPasswordReset` updates `User.password` (`bcrypt`) & marks `COMPLETED` (no email sent; Admin shares manually) |
| **Support Ticket** | Recruiter clicks `Support -> Raise a Ticket` | `POST /api/support/ticket` sanitizes HTML, sends email via Resend to `career@talentonus.in` + confirmation email to recruiter | Returns `{ success: true }` (or warning if confirmation fails); **no DB ticket table exists** |
| **In-App Notifications** | Polled every `10s` by `RecruiterNotifications.tsx` | `GET /api/notifications` returns undismissed rows for `session.user.id`; `X` calls `PATCH /api/notifications/[id]/dismiss` | Clicking item navigates to `actionUrl` if set |
| **Recruiter Profile & Bank Details** | Recruiter updates profile/bank in `/recruiter/profile` modal | `PUT /api/recruiter/profile` updates only `name`/`location` (silently drops `mobile`, LinkedIn, WhatsApp, Vault docs, Private Notes) and leaks `password` hash; `PUT /api/recruiter/bank-details` upserts `BankDetails` | Shows `"Profile saved successfully!"` even for dropped fields; returns `401` for `ASSOCIATE_PARTNER` |
| **Retention Cron** | External cron calls `GET /api/cron/retention` (`CRON_SECRET` Bearer) | Archives `ACTIVE` candidates `>90d` (`ARCHIVED`); hard-deletes `ARCHIVED` candidates `>365d` + related `Placement`/`Application` rows | Returns `{ success, archived, deleted }`; **missing `vercel.json` schedule** & leaves Supabase resume files orphaned |

---

## 5. Placement & Financial Settlement State Machine (Verified)

```mermaid
stateDiagram-v2
    [*] --> PreSelection: SUBMITTED -> L2_CLEARED
    PreSelection --> SELECTED: offeredCTC + expectedJoiningDate provided
    PreSelection --> JOINED: BUG - Skips SELECTED -> No Placement created!
    SELECTED --> JOINED: Updates existing Placement to JOINED + sets joiningDate
    SELECTED --> RolledBack: Moved to REJECTED / BACKED_OUT / earlier stage
    JOINED --> RolledBack: Deletes Placement (even if PAID!) & PENDING OpsPayout
    state SELECTED {
        [*] --> PlacementCreated: Placement(SELECTED) + OpsPayout(PENDING if non-self-sourced AP)
    }
    state JOINED {
        [*] --> ReadyForPayout: Admin marks Recruiter & Ops Shares PAID
    }
```

> **Cross-Reference:** See [ATS_COMPLETE_PRODUCT_AND_WORKFLOW_AUDIT.md](file:///Users/360technosoft/Music/Music/ATS/talentonus-ats/ATS_COMPLETE_PRODUCT_AND_WORKFLOW_AUDIT.md) (Parts 3, 6, 7 & 8) and [ATS_MASTER_FEATURE_INVENTORY.md](file:///Users/360technosoft/Music/Music/ATS/talentonus-ats/ATS_MASTER_FEATURE_INVENTORY.md) for full bug, permission, and dependency mappings.
