# Talentonus ATS — Current Product User & Operations Guide

**Document Purpose:** Practical training and operations manual for the Talentonus ATS **as currently implemented** (`main` @ `45c8851`).
**Reference Baseline:** Cross-checked directly against all source files in `src/` and `prisma/schema.prisma`, alongside:
- [ATS_COMPLETE_PRODUCT_AND_WORKFLOW_AUDIT.md](file:///Users/360technosoft/Music/Music/ATS/talentonus-ats/ATS_COMPLETE_PRODUCT_AND_WORKFLOW_AUDIT.md)
- [ATS_END_TO_END_WORKFLOWS.md](file:///Users/360technosoft/Music/Music/ATS/talentonus-ats/ATS_END_TO_END_WORKFLOWS.md)
- [ATS_MASTER_FEATURE_INVENTORY.md](file:///Users/360technosoft/Music/Music/ATS/talentonus-ats/ATS_MASTER_FEATURE_INVENTORY.md)

> [!IMPORTANT]
> **Reality Check:** Every screen, button, field, and route described below was verified in the actual source code. Where a button exists in the UI but fails or drops data in the backend, this guide **explicitly flags it** so your team knows what works today and what must be handled manually or avoided until Phase 1 fixes are deployed.

---

## 1. Application Navigation & Site Map

### 1.1 Login Portals (Unauthenticated Routes)
| Route | Branded Title | Who Uses It | Post-Login Destination |
| :--- | :--- | :--- | :--- |
| `/login` | **Admin Portal** | `ADMIN` (also works for `ASSOCIATE_PARTNER` and `RECRUITER`) | Hard-navigates to `/`. `ADMIN` and `ASSOCIATE_PARTNER` stay on `/`; `RECRUITER` is redirected to `/recruiter`. |
| `/recruiter-login` | **Recruiter Portal** | `RECRUITER` and `ASSOCIATE_PARTNER` | Hard-navigates to `/recruiter`. `RECRUITER` stays on `/recruiter`; `ASSOCIATE_PARTNER` is redirected to `/`. *(Warning: If an `ADMIN` logs in here, `/recruiter` redirects them back to `/recruiter-login`.)* |

### 1.2 Global Shell Elements (All Logged-In Pages)
- **Top Progress Bar:** `NextTopLoader` lime-green loading bar (`#AAFF00`) shown during page transitions.
- **Left Sidebar (`w-64` desktop sidebar, no mobile hamburger drawer):** Shows Talentonus logo, role subtitle (`ATS Admin`, `Associate Partner`, or `Recruiter Portal`), navigation links, and a bottom `Logout` button (`ADMIN` returns to `/login`; `RECRUITER` and `ASSOCIATE_PARTNER` return to `/recruiter-login`). *(Note: While the browser session hydrates, the sidebar briefly defaults to Admin links before switching.)*
- **Top-Right Notification Bell (`RecruiterNotifications`):** Visible to `ADMIN`, `ASSOCIATE_PARTNER`, and `RECRUITER`. Polls `/api/notifications` every 10 seconds, shows unread count badge, allows clicking linked alerts (`actionUrl`) to jump to a candidate, and lets users dismiss alerts (`X` -> `PATCH /api/notifications/[id]/dismiss`).

### 1.3 Sidebar Menus by Role

#### Admin Sidebar (`ADMIN`)
| Sidebar Item | Route | Purpose |
| :--- | :--- | :--- |
| **Dashboard** | `/` | Agency-wide KPIs, 13-stage funnel, Top-5 leaderboard, pipeline activity, latest candidates. |
| **Companies** | `/companies` | Client directory, KPIs, create/edit/deactivate clients, view company dashboards. |
| **Placements** | `/placements` | Read-only table of placements, CTCs, expected DOJ, total value, Talentonus share, and status. |
| **Recruiter Payouts** | `/recruiter-payments` | Manage `Recruiter Payouts` and `Operations Share Payouts` (`Mark as Paid`). |
| **Jobs** | `/jobs` | Job listings, URL filters, expandable 6-metric job funnel, create/edit/delete/view jobs. |
| **Candidates** | `/candidates` | Paginated candidate directory (25/page), 4-filter toolbar, candidate details, update requests. |
| **Applications** | `/applications` | 13-column Kanban pipeline board (`KanbanBoard`) + `Add application` (`/applications/new`). |
| **Interviews** | `/interviews` | Interview KPIs, schedule table, mark `COMPLETED`/`CANCELLED`/`NO_SHOW`, reschedule. |
| **Recruiters** | `/recruiters` | Onboard, view, edit, and disable Recruiters and Associate Partners + view their bank details. |
| **Users** | `/users` | View all ATS accounts, `lastLogin`, and `Enable`/`Disable` status toggle. |
| **Password Reset** | `/password-resets` | Queue of recruiter password reset requests (`ALL` / `PENDING` / `COMPLETED`). |
| **Settings** | `/settings` | Update Admin's own name, email, mobile, and password. |
| *(Unlinked URL)* | `/archived-candidates` | View 90-day archived candidates and click `Restore` (no sidebar link; visit URL directly). |

#### Associate Partner Sidebar (`ASSOCIATE_PARTNER`)
Shows: **Dashboard** (`/`), **Companies** (`/companies`), **Placements** (`/placements`), **Recruiter Payouts** (`/recruiter-payments`), **Jobs** (`/jobs`), **Candidates** (`/candidates`), **Applications** (`/applications`), **Interviews** (`/interviews`), **Recruiters** (`/recruiters`), **My Earnings** (`/recruiter/earnings`), plus **Support** (`Chat on WhatsApp` / `Raise a Ticket`).
*(Note: `Users`, `Password Reset`, and `Settings` are omitted and blocked for AP. Direct URLs `/recruiter/jobs`, `/recruiter/candidates`, `/recruiter/interviews`, and `/recruiter/profile` are technically accessible by page guard but omitted from AP sidebar.)*

#### Recruiter Sidebar (`RECRUITER`)
| Sidebar Item | Route | Purpose |
| :--- | :--- | :--- |
| **Dashboard** | `/recruiter` | Personal KPIs, 5-stage funnel, Action Center, Priority Tasks, Assigned Jobs. |
| **Job Openings** | `/recruiter/jobs` | Browse `OPEN` jobs, inspect job details modal, launch candidate submission for a job. |
| **My Candidates** | `/recruiter/candidates` | View own submitted candidates, open timeline modal, resolve Update Requests, edit candidates. |
| **Interviews** | `/recruiter/interviews` | Read-only interview KPIs and schedule table for own candidates. |
| **My Profile** | `/recruiter/profile` | Personal earnings cards, commercial terms, bank details CRUD, commission history, edit modal. |
| **Support** | *(Popover)* | `Chat on WhatsApp` (opens `wa.me/918238042567`) or `Raise a Ticket` (opens `SupportWidget`). |
| *(Unlinked URL)* | `/recruiter/earnings` | Combined earnings table (accessible by URL, omitted from Recruiter sidebar). |

---

## 2. Admin Complete User Guide

### Step 1: Logging In
1. Open `/login`.
2. Enter **Email Address** and **Password** (seeded default in `prisma/seed.ts` is `admin@ats.com` / `admin123` unless changed).
3. Click **Sign In to Workspace**. On success, you land on `/` (Admin Dashboard) and `User.lastLogin` is updated.

### Step 2: Dashboard (`/`)
- **What you see:**
  - **Row 1 (5 KPIs):** Total Companies, Active Companies, Total Recruiters, Active Recruiters (submitted a candidate in last 30 days), Open Positions. *(Note: Top-row recruiter counts count `RECRUITER` only, not `ASSOCIATE_PARTNER`.)*
  - **Row 2 (5 KPIs):** Total Jobs, Total Candidates (`ACTIVE`), Total Applications (`ACTIVE` candidates), Interviews Scheduled (`L1/L2/FINAL_ROUND_SCHEDULED`), Hired Candidates (`JOINED`).
  - **Recruitment Funnel:** Horizontal scrolling strip of all 13 stages.
  - **Recruiter Performance:** Top-5 combined ranking of `RECRUITER` and `ASSOCIATE_PARTNER` users, sorted by unique `ACTIVE` candidates submitted, with Role badge, Selected (`SELECTED + JOINED`) count, and Activity progress bar.
  - **Pipeline Activity:** Latest 5 updated applications (`View All` -> `/applications`).
  - **Latest Candidates Submitted:** Latest 5 `ACTIVE` candidates (`View Directory` -> `/candidates`).
- **Missing / Incomplete:** No date-range filter, recruiter filter, or CSV/report export on the dashboard.

### Step 3: Client Management (`/companies`)
1. Click **Companies** in the sidebar. You see all client companies with Active Jobs, Total Candidates, and Hired counts.
2. **Add a Client:** Click **Add Company** (`/companies/new`). Enter:
   - Required: `Company Name`.
   - Optional Profile: `Mark as Confidential Client` checkbox (hides name from recruiter UI), `Industry`, `Website`, `Location / HQ`, `Total Employees`, `Working Days`, `Working Hours`, `Client Since Date`, `Status` (`ACTIVE` / `INACTIVE`), `Contact Person`, `Phone Number`, `Email Address`.
   - Optional Interview Process: `Round 1 Name/Notes`, `Round 2 Name/Notes`, `Round 3 Name/Notes`, `Final Round Name/Notes`.
   - Admin-Only Internal Sections: `Internal Client Notes`, plus `Commercial Terms` (`Recruitment Fee (%)`, `Payment Terms (Days)`, `Replacement Period (Days)`, `GST Applicable`, `Client Agreement Signed`, `Agreement Expiry Date`, `Commercial Remarks`).
   - Click **Save Company**.
3. **View Client Dashboard:** Click the company row or Eye icon (`/companies/[id]`) to view its KPIs, company info, commercial terms, interview process, recent candidate activity, per-company recruiter leaderboard, and open positions.
4. **Edit or Delete Client:** Click Pencil (`/companies/[id]/edit`) to update, or Trash icon to delete. If the company has jobs, the confirmation warns that it will be marked `INACTIVE` rather than permanently deleted.
- **Missing / Incomplete:** No search bar, status filter, or pagination on `/companies`; company dashboard activity feed relabels `SCREENING` as `SUBMITTED` and `L1_CLEARED`/`L2_CLEARED` as `SHORTLISTED`.

### Step 4: Job Management (`/jobs`)
1. Click **Jobs** in the sidebar. Filter by `Search Title`, `Status` (`OPEN`, `ON_HOLD`, `CLOSED`), `Priority` (`HIGH`, `MEDIUM`, `LOW`), or `Location` and click **Filter**.
   - *(Known UI Bug: Because `JobListingClient` caches initial rows in `useState`, clicking **Filter** updates the URL query but may keep showing old rows until you hard-reload the page.)*
2. **View Funnel Stats:** Click any job row to expand its 6-stage funnel drawer (`Submitted`, `Screening`, `Interviews`, `Selected`, `Rejected`, `Joined`).
3. **Create a Job:** Click **Create New Job** (`/jobs/new`). Select `Company (Client)` (automatically pre-fills `Working Days` and `Working Hours` from the selected company), fill `Job Title`, `Department`, `Location`, `Vacancies`, and optional compensation/skills/description fields, then click **Create Job**.
   - The system atomically assigns a `jobReference` (`TN-YYNNN`, e.g., `TN-26001` based on `Asia/Kolkata` year).
   - Any job saved with `Status = OPEN` is immediately live in the Recruiter Portal (`/recruiter/jobs`) and on the public careers JSON endpoints (`/api/public/jobs`).
4. **View / Edit / Delete Job:**
   - Eye icon (`/jobs/[id]`) opens job details. *(Note: `jobReference` is not shown on this detail page.)*
   - Pencil icon (`/jobs/[id]/edit`) edits fields or closes the job (`CLOSED`).
   - Trash icon permanently deletes the job **only if it has 0 applications**; otherwise shows an error telling you to close it instead.
- **Missing / Incomplete:** No automatic closing of jobs when `vacancies` are filled; database errors during create/edit are silently logged and still redirect to `/jobs`.

### Step 5: Recruiter & Associate Partner Management (`/recruiters`, `/users`, `/password-resets`)
1. **Create a Recruiter or Associate Partner:** Open **Recruiters** -> **Add Recruiter** (`/recruiters/new`). Fill `Name`, `Email`, `Password`, `Mobile Number`, `Location`, `Status`, and **Commercial & Payment Terms** (`Commission Percentage (%)`, `Payment Terms (Days)`, `Payment Release Condition`, `Recruiter Type`, `Agreement Signed`, `Agreement Date`, `Agreement Expiry Date`).
   - **Important Role Rule:** Selecting `Recruiter Type = "Associate Partner"` creates the user with `role = ASSOCIATE_PARTNER`; any other type creates `role = RECRUITER`.
2. **View / Edit / Disable Recruiters:** On `/recruiters`:
   - Eye (`/recruiters/[id]`): Shows profile info, commercial terms, **Bank Details** (including full account number, IFSC, and cancelled cheque link if uploaded), and 4 candidate stats.
   - Pencil (`/recruiters/[id]/edit`): Edits profile, password (leave blank to keep), and commercial terms. *(Cannot change `User.role` after creation.)*
   - Ban icon (`DisableButton`): Confirms and sets status to `INACTIVE` so they cannot log in.
3. **Global User Management (`/users`):** Lists all users (`ADMIN`, `RECRUITER`, `ASSOCIATE_PARTNER`), shows formatted `Last Login` and `Created` dates, and provides `Disable` / `Enable` buttons (you cannot disable your own account).
4. **Password Reset Requests (`/password-resets`):** Filter by `ALL`, `PENDING`, or `COMPLETED`. For `PENDING` requests submitted by recruiters, click **Reset Password**, enter a new password (min 6 chars) + confirm, and click **Confirm Reset**. **You must manually communicate the new password to the recruiter** (no reset email is sent).
- **Missing / Incomplete:** No UI to create new `ADMIN` accounts; cannot delete completed password reset requests; `AP` users cannot submit forgot-password requests; `Recruiters` page does not enforce Admin-only protection against Associate Partners.

### Step 6: Candidate Management (`/candidates`, `/archived-candidates`)
1. **Search & Filter Candidates (`/candidates`):** Automatically filters on typing `Candidate Name` (400ms debounce) or selecting `Applied Job`, `Application Stage` (matches latest application via SQL CTE), and `Recruiter Name`. Paginated at 25 candidates per page.
2. **View Candidate Profile (`/candidates/[id]`):** Click a candidate name or Eye icon to inspect contact details, formatted `₹` salaries, skills, latest applied job & `ApplicationStatusBadge`, recruiter attribution, remarks, portfolio link, **View Resume / Download Resume**, and **Candidate Update Requests**.
   - **Requesting an Update from a Recruiter:** Click **Request Update**, enter `Request Details` and `Priority` (`NORMAL` / `HIGH`), and click **Send Request**. This creates an `OPEN` request and sends a notification to the assigned recruiter. *(Note: Fails with `400` if the candidate has no `recruiterId`.)*
3. **Adding a Candidate as Admin (`/candidates/new`):**
   - **CRITICAL BLOCKER:** Clicking **Add candidate** opens `AdminNewCandidateClientForm`, **but clicking `Submit Candidate` fails with `401 Unauthorized`** because `POST /api/candidates` currently rejects `ADMIN` users. (Workaround: Create/use an Associate Partner or Recruiter account to submit candidates.)
4. **Editing / Deleting Candidates:**
   - **Edit (`/candidates/[id]/edit`):** Inline Server Action updates candidate fields; requires manually pasting a `Resume URL` (no file upload widget) and lacks `portfolioUrl`.
   - **Delete (`Trash2` icon):** Permanently deletes applications then candidate. **Fails if a `Placement` exists** (`Placement.candidateId` FK constraint).
5. **Archived Candidates (`/archived-candidates`):** Visit `/archived-candidates` directly by URL to view candidates older than 90 days (if archived by retention cron) and click **Restore** to return them to `ACTIVE`.
- **Missing / Incomplete:** Admin candidate creation is blocked (`401`); no sidebar link to `/archived-candidates`; candidate detail page displays only the latest application (`applications[0]`) rather than full multi-job history; resume links point to public Supabase URLs rather than RBAC-protected downloads.

### Step 7: Application Pipeline Management (`/applications`)
1. Click **Applications** in the sidebar to view the 13-column horizontal `KanbanBoard` (`SUBMITTED`, `SCREENING`, `SHORTLISTED`, `SUBMITTED_TO_CLIENT`, `L1_SCHEDULED`, `L1_CLEARED`, `L2_SCHEDULED`, `L2_CLEARED`, `FINAL_ROUND_SCHEDULED`, `SELECTED`, `REJECTED`, `JOINED`, `BACKED_OUT`).
2. **Manual Application Creation:** Click **Add application** (`/applications/new`) to attach an existing candidate to an `OPEN` job (`status = SUBMITTED`). *(Warning: Candidate dropdown includes `ARCHIVED` candidates and does not block duplicate applications to the same job.)*
3. **Moving Stages:** Use the `<select>` dropdown inside any candidate card (cards are **not** drag-and-drop despite the page subtitle):
   - **Standard Stages** (`SCREENING`, `SHORTLISTED`, `SUBMITTED_TO_CLIENT`, `L1_CLEARED`, `L2_CLEARED`): Updates immediately and notifies the recruiter.
   - **Scheduling Interviews** (`L1_SCHEDULED`, `L2_SCHEDULED`, `FINAL_ROUND_SCHEDULED`): Opens **Schedule Interview** modal (`Interview Date`, `Interview Time`, `Interview Mode`, locked `Round`, optional `Meeting Link`). Submitting creates an `Interview` row (`SCHEDULED`) and notifies the recruiter.
   - **Leaving `L1_SCHEDULED` or `L2_SCHEDULED`:** Prompts *"What happened in the L1/L2 Interview?"* (`COMPLETED`, `CANCELLED`, `NO_SHOW`).
     - *(Known Bug: When moving from `L1_SCHEDULED` directly to `L2_SCHEDULED` or `L2_SCHEDULED` to `FINAL_ROUND_SCHEDULED`, the modal requires choosing the outcome **but drops it before calling the API**, leaving the previous `Interview` stuck in `SCHEDULED`. Moving to `L1_CLEARED`/`L2_CLEARED`/`SELECTED`/`REJECTED`/`BACKED_OUT` sends the outcome properly.)*
   - **Rejection / Backed Out (`REJECTED` / `BACKED_OUT`):** Opens mandatory reason modal; saves `statusChangeReason`, deletes any `Placement` & `PENDING` `OperationsPayout`, and notifies the recruiter with the reason.
   - **Selection (`SELECTED`):** Opens **Candidate Selected** modal requiring `Final Offered CTC` and `Expected Joining Date`. Atomically creates/updates `Placement` and `OperationsPayout` (25% of `talentonusShare` if non-self-sourced).
     - *(Known Bug: Does **not** send a recruiter notification because `PATCH /api/applications/[id]` returns early at line 227.)*
   - **Joining (`JOINED`):** Updates `Placement.status = 'JOINED'` and sets `joiningDate`.
     - *(Known Bugs: Must transition through `SELECTED` first—jumping straight to `JOINED` creates **no `Placement`**; also returns early at line 359 so no recruiter notification is sent.)*

### Step 8: Interview Management (`/interviews`)
1. Click **Interviews** to see 4 KPI cards (`Today`, `Upcoming`, `Completed`, `Cancelled`) and all scheduled interviews.
2. For `SCHEDULED` interviews, click `...` -> **Mark Completed**, **Mark Cancelled**, or **Mark No Show**. *(Note: Updating an interview here does **not** update the parent `Application.status` on the Kanban board or notify the recruiter.)*
3. For `NO_SHOW` or `CANCELLED` interviews, click `...` -> **Reschedule** to enter a new Date, Time, Mode, and Meeting Link. *(Mutates the existing row back to `SCHEDULED` rather than keeping an immutable cancelled/no-show record.)*
- **Missing / Incomplete:** `meetingLink` is never shown in the table; no interviewer feedback/notes field; no search/filters.

### Step 9: Placements, Financial Management & Payouts (`/placements`, `/recruiter-payments`)
1. **Placements (`/placements`):** Read-only ledger showing Candidate/Job, Company, Recruiter, `Offered CTC`, `Expected DOJ`, `Total Value` (`placementValue`), `Our Share` (`talentonusShare`), and `Status`.
   - **Missing / Incomplete:** Cannot edit or delete placements manually; `INVOICE_GENERATED`, `INVOICE_PAID`, `RECRUITER_PAID`, `invoiceNumber`, `invoiceDate`, `invoiceAmount`, and `paymentReceivedDate` have **no UI or API**.
2. **Payout Management (`/recruiter-payments`):**
   - **Tab 1 — Recruiter Payouts:** Shows recruiter placements with `Placement Value`, `Recruiter Share`, `Payment Status` (`PENDING`/`PAID`), and `Payment Date`. Clicking **Mark as Paid** checks on the client if `application.status === 'SELECTED'` (if so, opens a modal blocking payout and offering `Go to Application`). Otherwise marks `recruiterPaymentStatus = 'PAID'`, sets `recruiterPaidDate`, and notifies the recruiter. *(Security/Integrity Gap: Server action `markRecruiterPaid` does not re-verify `JOINED` on the backend and does not set `Placement.status = 'RECRUITER_PAID'`.)*
   - **Tab 2 — Operations Share Payouts:** Lists `OperationsPayout` records for the Associate Partner. Clicking **Mark as Paid** verifies on both client and server that the candidate is not still `SELECTED`, sets status `PAID`, and notifies the AP.

### Step 10: Support Tickets & Account Settings (`/settings`)
- **Support Tickets:** Admins have **no** in-app Support Tickets view. When recruiters submit tickets via `SupportWidget`, Resend emails them directly to `career@talentonus.in` with `replyTo` set to the recruiter's email.
- **Settings (`/settings`):** Update your Admin `Full Name`, `Email Address`, and `Mobile Number` (**Save Changes**), or change password by providing `Current Password`, `New Password` (min 8 chars), and `Confirm New Password` (**Update Password**).

---

## 3. Recruiter Complete User Guide

### Step 1: Logging In & Password Reset
1. Open `/recruiter-login`, enter email and password, and click **Sign In to Portal** -> lands on `/recruiter`.
2. If you forgot your password, click **Forgot password?**, enter your email, and click **Submit Request**. An Admin must manually set a new password in `/password-resets` and share it with you.

### Step 2: Recruiter Dashboard (`/recruiter`)
Displays:
- **My Performance (6 cards):** Total Open Jobs, Total Submitted, Interviews, Selected, Rejected, Selection Ratio %.
- **Recruitment Funnel (5 bars):** Submitted, Screening, Interview, Selected, Joined. *(Note: `Screening` bar currently includes `Backed Out` candidates.)*
- **Action Center (5 cards):** Interview Feedback Pending, Candidate Follow-ups Pending, New Applications Received, Offer Acceptance Pending, and **Candidate Updates Required** (count of `OPEN` update requests).
- **Priority Tasks & Assigned Jobs:** Lists up to 6 active applications needing attention and jobs you have submitted candidates to.
- **Missing / Incomplete:** Cards and Priority Tasks are not clickable links to filtered candidate views.

### Step 3: Clients & Job Openings (`/recruiter/jobs`)
- **Clients:** Recruiters have **no Clients page**. You see the client company name on each job card—or **"Confidential Client"** if the Admin marked `isConfidential`—and in your commission history.
- **Browsing Jobs (`/recruiter/jobs`):** Shows all `OPEN` jobs with title, `TN-YYNNN` badge, `NEW` badge (if posted within 7 days), Priority badge, Company name (or `Confidential Client`), and 6 metadata fields (`Experience`, `Location`, `Salary`, `Working Hours`, `Working Days`, `Gender`).
- Click **View** (or job title) to open the full job modal (includes Employment Type, Vacancies, Industry, Required Skills, and Job Description) and click **Submit Candidate** to jump to `/recruiter/candidates/new?jobId=...`.
- **Missing / Incomplete:** No search bar or filters on `/recruiter/jobs`; confidential company payloads are only masked in the UI (still present in RSC page data).

### Step 4: Submitting & Managing Candidates (`/recruiter/candidates`)
1. **Submit a New Candidate (`/recruiter/candidates/new`):**
   - Select `Job Applied For` (`OPEN` jobs only).
   - Fill required fields (`First Name`, `Email Address`, `Mobile Number`, `Current Location`, `Total Experience`, `Expected Salary`, `Notice Period`, `Key Skills`, `Resume Upload` PDF/DOC/DOCX max 5MB) and optional fields (`Last Name`, `Current Salary`, `Portfolio / Profile URL`, `Recruiter Remarks`).
   - Click **Submit Candidate**. Global phone/email duplicate checks prevent re-submitting a candidate already in the ATS.
2. **Track Candidates & Resolve Update Requests (`/recruiter/candidates`):**
   - Click a candidate name or Eye icon to open the **Candidate Details Modal**:
     - Left column shows profile, skills, remarks, portfolio, and **View Resume / Download Resume**.
     - Right column shows the **11-stage Application Status Timeline** (including `Expected DOJ` once `SELECTED`/`JOINED`) or the red `Rejected` / `Backed Out` reason box.
     - Top orange banner (**Pending Action Required**) appears whenever an Admin/AP has requested an update (`OPEN` `CandidateUpdateRequest`). Type your response and click **Confirm Update** to resolve it and notify the requester.
3. **Edit a Candidate (`/recruiter/candidates/[id]/edit`):**
   - Click Pencil icon on a candidate row.
   - **CRITICAL BUG:** Even when editing existing text fields, the form currently alerts `"Resume attachment is required."` unless you attach a resume file again.
- **Missing / Incomplete:** No search/filter controls on `/recruiter/candidates`; cannot view multiple applications if Admin attached your candidate to a second job; no page to submit an already-created candidate to another open job.

### Step 5: Applications, Interviews, Placements & Earnings
- **Applications:** Recruiters have no `/applications` Kanban access; track application progress via the dashboard and `/recruiter/candidates` modal timeline.
- **Interviews (`/recruiter/interviews`):** Read-only view showing `Today`, `Upcoming`, `Completed`, `Cancelled` counts and a table (`Candidate`, `Job`, `Round`, `Mode`, `Date & Time`, `Status`). *(Missing: `meetingLink` is not displayed in the table.)*
- **Placements & Earnings:**
  - Open **My Profile** (`/recruiter/profile`) for the 5-card **Placement Earnings Center** (`Total Placements`, `Revenue Generated` [Selected only], `Commission Earned` [Joined & Pending], `Commission Received` [Joined & Paid], `Total Lifetime Earned`) and the **Placement Commission History** table.
  - Direct URL `/recruiter/earnings` also displays your payout ledger (though it is not linked in the Recruiter sidebar).

### Step 6: Profile Management & Bank Details (`/recruiter/profile`)
1. **Working Features:** View your Commercial Agreement Details (`Commission %`, `Payment Terms`, `Release Condition`, `Recruiter Type`, `Agreement Signed/Dates`, 30-day expiry warning), Placement Statistics, Bank Details (with `Reveal`/`Hide` account number toggle), and **Edit Profile** modal (`Full Name`, `Location`, plus `Bank Details`: `Account Holder Name`, `Bank Name`, `Account Number`, `IFSC Code`, `Cancelled Cheque`).
2. **BROKEN / NON-PERSISTED UI SECTIONS (Do Not Use):**
   - `LinkedIn Profile URL`, `WhatsApp Number`, `Portfolio / External Resume Link`, `Documents Vault` (`Resume`, `PAN Card`, `Aadhaar Card`), and `Private Notes` (`Save Notes`) **do not exist in the database or `/api/recruiter/profile`**. Clicking Save reports success in the UI while discarding those values!
   - `Account Settings` card hardcodes `Last Login: Today`, `Email Verified: Yes`, `Mobile Verified: Yes`, and header subtitle hardcodes `Senior Technical Recruiter`.

### Step 7: Notifications & Support
- **Notification Bell:** Alerts you on Update Requests, Payouts marked Paid, and pipeline updates *(except `SELECTED`, `JOINED`, and share-amount updates, which currently fail to trigger due to early returns in `/api/applications/[id]`)*.
- **Support Menu:** Hover `Support` in sidebar -> **Chat on WhatsApp** (opens WhatsApp) or **Raise a Ticket** (searchable 12-item FAQ; click `Raise a Ticket`, choose a category, enter up to 1,000 characters, and click **Submit Ticket** to email `career@talentonus.in`).

---

## 4. Associate Partner Complete User Guide

### Step 1: Access & Dashboard
1. Log in via `/recruiter-login` (or `/login`). You are routed to `/` (the shared Admin/AP Dashboard).
2. You appear in the **Recruiter Performance** Top-5 Leaderboard with Role `Associate Partner` based on unique `ACTIVE` candidates you personally submit (`Candidate.recruiterId = your User ID`).

### Step 2: Viewing Clients, Jobs, Placements & Payouts (Intended View-Only)
- **Companies (`/companies`, `/companies/[id]`):** View-only; Add/Edit/Delete buttons and client `Contact Person`, `Email`, `Phone`, `Internal Client Notes` are hidden. *(Note: `Recruitment Fee (%)` and other commercial terms are still visible to AP on `/companies/[id]`, and clicking a job title links to `/recruiter/jobs`.)*
- **Jobs (`/jobs`, `/jobs/[id]` & `/recruiter/jobs`):** View-only on `/jobs` (Create/Edit/Delete buttons hidden). You can also visit `/recruiter/jobs` via URL to view `OPEN` jobs.
- **Placements (`/placements`) & Payouts (`/recruiter-payments`):** `Total Value` and `Our Share` (`talentonusShare`) are hidden/zeroed out. You can view `Recruiter Share` and `Operations Share Payouts`, while `Mark as Paid` buttons are hidden (`Admin Only`).

### Step 3: Candidate Submission, Tracking & Pipeline Access
- **Submitting Candidates:** Click **Candidates** -> **Add candidate** (`/candidates/new`). Unlike Admin, **AP can successfully submit candidates here** (because `POST /api/candidates` accepts `ASSOCIATE_PARTNER`), and those submissions count toward your personal performance & `recruiterShare`.
- **Update Requests:** On `/candidates/[id]`, AP can click **Request Update** to request info from recruiters.
- **Current Unintended Permissions (RBAC Bugs):** The UI/API currently still permits AP to open `/applications`, `/applications/new`, `/interviews`, `/recruiters` (including Add/Edit/Disable recruiters and viewing recruiters' `BankDetails`), and mutate application stages or interview statuses. **Avoid performing Admin-only mutations as AP until Phase 1/4 RBAC locks are applied.**

### Step 4: Earnings, Profile & Support Limitations
- **My Earnings (`/recruiter/earnings`):** Sidebar link shows a unified ledger of both your `Recruiter Share` (candidates you sourced directly) and your `Operations Share` (25% of `talentonusShare` on placements sourced by other recruiters).
  - *(Note: The system finds the Operations Partner via `findFirst({ where: { role: 'ASSOCIATE_PARTNER' } })`, assuming only one AP account exists.)*
- **Broken / Missing Self-Service for AP:**
  - **Support Ticket (`401`):** Sidebar shows `Support -> Raise a Ticket`, **but submitting returns `401 Unauthorized`** because `/api/support/ticket` only accepts `RECRUITER`.
  - **Profile / Bank Details (`401`):** Visiting `/recruiter/profile` directly works for viewing, but saving profile or bank details fails (`401`).
  - **Password Changes:** `/settings` is `ADMIN`-only, and `Forgot password?` on `/recruiter-login` ignores `ASSOCIATE_PARTNER`.

---

## 5. Complete Practical Recruitment Example (End-to-End Walkthrough)

**Scenario:** Client *Acme FinTech Pvt Ltd* needs a *Senior Backend Engineer* (`₹20,00,000` CTC). Agreement fee is `8.33%`; Recruiter *Priya* has `50%` commission; Associate Partner *Roshni* gets `25%` operations share on Talentonus's retained portion.

| Stage | Actor | Exact Inputs & Screen | System Outcome & Current Working Status |
| :--- | :--- | :--- | :--- |
| **1. Create Client** | Admin | `/companies/new`: Name=`Acme FinTech Pvt Ltd`, `isConfidential`=checked, `Recruitment Fee (%)`=`8.33`, `Working Days`=`Mon-Fri`, `Working Hours`=`10:00 AM - 7:00 PM` -> **Save Company**. | **Works.** `Company` created. Name masked in Recruiter UI, though still present in RSC payload. |
| **2. Create Job** | Admin | `/jobs/new`: Select `Acme FinTech Pvt Ltd` (auto-fills Working Days/Hours), Title=`Senior Backend Engineer`, Dept=`Engineering`, Location=`Bengaluru`, Status=`OPEN` -> **Create Job**. | **Works.** Transaction increments `JobSequence` and assigns `jobReference = "TN-26001"`. Immediately visible on `/recruiter/jobs` and `/api/public/jobs`. |
| **3. Access Job** | Recruiter (Priya) | `/recruiter/jobs`: Sees card showing `Senior Backend Engineer`, `TN-26001`, `Confidential Client`, working hours/days -> clicks **Submit Candidate**. | **Works.** Navigates to `/recruiter/candidates/new?jobId=...`. |
| **4. Source & Submit Candidate** | Recruiter (Priya) | Offline sourcing, then `/recruiter/candidates/new`: Enters *Rahul Sharma*, email, unique phone, skills, CTCs, uploads `rahul_cv.pdf` -> **Submit Candidate**. | **Works.** `POST /api/upload` uploads to Supabase (`publicUrl`), `POST /api/candidates` creates `Candidate(ACTIVE)` + `Application(SUBMITTED)` + notifies all Admins & APs. |
| **5. Review & Screen** | Admin | Bell notification -> `/candidates/[id]`. Clicks **Request Update** (`"Confirm 30-day notice buyout?"`) -> Priya resolves via `/recruiter/candidates` modal -> Admin moves card on `/applications` to `SCREENING` -> `SHORTLISTED` -> `SUBMITTED_TO_CLIENT`. | **Works.** Update request + status notifications reach both parties. |
| **6. Schedule & Conduct Interview** | Admin | `/applications` Kanban: Changes dropdown to `L1_SCHEDULED` -> fills Date, Time, `ONLINE`, `https://meet.google.com/...` -> **Schedule Interview**. Later moves to `L2_SCHEDULED` and selects `COMPLETED` for L1. | **Partially Broken.** L1 `Interview` is created and Priya is notified, **but moving L1 -> L2 drops `interviewOutcome`**, leaving L1 stuck as `SCHEDULED`, and `/interviews` never shows the Google Meet link. *(Admin must manually mark L1 `COMPLETED` on `/interviews`.)* |
| **7. Selection & Placement Creation** | Admin | `/applications` Kanban: Changes dropdown to `SELECTED` -> enters `Final Offered CTC`=`2000000`, `Expected Joining Date`=`2026-12-20` -> **Confirm Selected**. | **Partially Broken.** Creates `Placement`: `placementValue = ₹1,66,600` (`8.33%`), `recruiterShare = ₹83,300` (`50%`), `talentonusShare = ₹83,300`, and `OperationsPayout` for Roshni = `₹20,825` (`25%`). **Bug: Early return skips Priya's selection notification.** |
| **8. Candidate Joins** | Admin | `/applications` Kanban: Changes dropdown from `SELECTED` -> `JOINED`. | **Partially Broken.** Updates `Placement` (`status = JOINED`, `joiningDate = today`). **Bug: Early return skips Priya's joined notification.** |
| **9. Financial Settlement** | Admin | `/recruiter-payments`: Tab `Recruiter Payouts` -> **Mark as Paid** on Rahul's row (`₹83,300`); Tab `Operations Share Payouts` -> **Mark as Paid** (`₹20,825`). | **Works (when `JOINED`).** Both mark `PAID` and notify Priya & Roshni. *(Client invoicing `INVOICE_GENERATED` / `INVOICE_PAID` must be tracked externally outside ATS.)* |

---

## 6. Candidate Journey (Internal vs. Self-Service)

- **Candidate Self-Service Functionality:** **None exists.** There is no `CANDIDATE` user role, no registration/login page, no candidate dashboard, no self-upload portal, and no public job application submission form (`POST /api/public/apply` does not exist; `/api/public/jobs` is `GET`-only).
- **Internal Candidate Management (Actual Behavior):**
  - Candidates exist strictly as data records (`Candidate`) owned by their submitting `User` (`recruiterId`).
  - Recruiters and APs create and monitor them; Admins/APs advance them across the 13-stage pipeline, schedule interviews, and issue update requests; after 90 days `/api/cron/retention` archives them (`ARCHIVED`), and after 365 days deletes them from the database (without deleting Supabase Storage files).

---

## 7. Complete Screens, Forms & Actions Reference

| Route | Access | Form Fields / Filters | Buttons & Actions | API / Server Action Triggered |
| :--- | :--- | :--- | :--- | :--- |
| `/login` | Public | `email`, `password` | `Sign In to Workspace` | `signIn("credentials")` -> `/api/auth/[...nextauth]` |
| `/recruiter-login` | Public | `email`, `password`; Reset mode: `email` | `Sign In to Portal`, `Forgot password?`, `Submit Request`, `Cancel`, `Return to Login` | `signIn("credentials")`, `requestPasswordReset` (`recruiter-login/actions.ts`) |
| `/` | `ADMIN`, `AP` | None | `View All` (`/applications`), `View Directory` (`/candidates`), Candidate name links | RSC Prisma queries |
| `/companies` | `ADMIN`, `AP` | None | `Add Company` (Admin), Eye (`/companies/[id]`), Edit (Admin), Delete modal -> `Confirm Delete` | `deleteCompany` (`companies/actions.ts`) |
| `/companies/new` & `[id]/edit` | `ADMIN` | `name*`, `isConfidential`, `industry`, `website`, `location`, `totalEmployees`, `workingDays`, `workingHours`, `clientSince`, `status`, `contactPerson`, `phone`, `email`, `round1..finalRound` (Name+Desc), `notes`, `recruitmentFeePercentage`, `paymentTermsDays`, `replacementPeriodDays`, `gstApplicable`, `clientAgreementSigned`, `agreementExpiryDate`, `commercialRemarks` | `Save Company` / `Update Company`, `Cancel` | Inline Server Actions (`createCompany`, `updateCompany`) |
| `/companies/[id]` | `ADMIN`, `AP` | None | `Edit Company` (Admin), job links | RSC Prisma queries |
| `/jobs` | `ADMIN`, `AP` | Filters (`GET`): `q`, `status`, `priority`, `location` | `Filter`, `Create New Job` (Admin), row click (expand 6-stat funnel), Eye (`/jobs/[id]`), Edit (Admin), Trash -> `Delete Job` | `deleteJob` (`jobs/actions.ts`) |
| `/jobs/new` & `[id]/edit` | `ADMIN` | `companyId*`, `title*`, `department*`, `location*`, `industry`, `experience`, `education`, `salaryRange`, `workingDays`, `workingHours`, `vacancies*`, `skills`, `jobTiming`, `priority`, `status`, `gender`, `description` | `Create Job` / `Save Changes`, `Cancel` | Inline Server Actions (`createJob` with `JobSequence`, `updateJob`) |
| `/jobs/[id]` | `ADMIN`, `AP` | None | `Back to Jobs`, `Edit Job` (Admin) | RSC Prisma query |
| `/candidates` | `ADMIN`, `AP` | Auto-filters (`CandidateFilters`): `name` (debounced), `jobId`, `stage`, `recruiterId` | `Add candidate`, Pagination (`Previous`, pages, `Next`), Eye (`/candidates/[id]`), Pencil (Admin), Trash (Admin) | `deleteCandidate` (`candidates/actions.ts`) |
| `/candidates/new` | `ADMIN` *(broken)*, `AP` | `jobId*`, `firstName*`, `lastName`, `email*`, `phone*`, `currentLocation*`, `experience*`, `currentSalary`, `expectedSalary*`, `noticePeriod*`, `portfolioUrl`, `skills*`, `resumeFile*`, `remarks` | `Submit Candidate`, `Cancel` | `POST /api/upload` -> `POST /api/candidates` (`401` for `ADMIN`) |
| `/candidates/[id]` | `ADMIN`, `AP` | Modal: `requestText*`, `priority` (`NORMAL`/`HIGH`) | `Edit` (Admin), `Back`, `View Resume`, `Download Resume`, `Request Update` -> `Send Request` | `POST /api/candidate-requests` |
| `/candidates/[id]/edit` | `ADMIN`, `AP` *(gap)* | `firstName*`, `lastName`, `email*`, `phone`, `currentLocation`, `experience`, `currentSalary`, `expectedSalary`, `noticePeriod`, `resumeUrl`, `skills`, `remarks` | `Save Changes`, `Cancel` | Inline `updateCandidate` (no role check!) |
| `/archived-candidates` | `ADMIN` | None | `Back to Active Candidates`, Eye, `Restore` | `restoreCandidate` (`archived-candidates/actions.ts`) |
| `/applications` | `ADMIN`, `AP` | Per-card stage `<select>`; Modals (`offeredCTC`, `expectedJoiningDate`, `reason`, `date`, `time`, `mode`, `meetingLink`, `outcome`) | `Add application`, stage dropdowns, modal submit buttons | `PATCH /api/applications/[id]` |
| `/applications/new` | `ADMIN`, `AP` | `jobId*`, `candidateId*` | `Create Application` | Inline `createApplication` |
| `/interviews` | `ADMIN`, `AP` | Reschedule modal: `date*`, `time*`, `mode*`, `meetingLink` | `...` -> `Mark Completed`, `Mark Cancelled`, `Mark No Show`, `Reschedule` -> `Confirm Reschedule` | `GET /api/interviews`, `PATCH /api/interviews/[id]` |
| `/placements` | `ADMIN`, `AP` | None | Read-only table | RSC Prisma query |
| `/recruiter-payments` | `ADMIN`, `AP` | Tabs: `Recruiter Payouts`, `Operations Share Payouts` | `Mark as Paid` (Admin), `Go to Application` modal | `markRecruiterPaid`, `markOperationsSharePaid` (`recruiter-payments/actions.ts`) |
| `/recruiters` | `ADMIN`, `AP` *(gap)* | None | `Add Recruiter`, Eye, Pencil, Ban (`DisableButton`) | `disableRecruiter` (`recruiters/actions.ts`) |
| `/recruiters/new` & `[id]/edit` | `ADMIN`, `AP` *(gap)* | `name*`, `email*`, `password`, `mobile*`, `location`, `status`, `commissionPercentage`, `paymentTermsDays`, `paymentReleaseCondition`, `recruiterType`, `agreementSigned`, `agreementDate`, `agreementExpiryDate` | `Save Recruiter` / `Save Changes`, `Cancel` | Inline `createRecruiter`, `updateRecruiter` |
| `/recruiters/[id]` | `ADMIN`, `AP` *(gap)* | None | `Edit Recruiter Profile`, `View Cancelled Cheque / Document`, `Back to Recruiters` | RSC Prisma query |
| `/users` | `ADMIN` | None | `Disable` / `Enable` | `toggleUserStatus` (`users/actions.ts`) |
| `/password-resets` | `ADMIN` | Filter tabs (`ALL`, `PENDING`, `COMPLETED`); Modal: `newPassword*`, `confirmPassword*` | `Reset Password` -> `Confirm Reset` | `processPasswordReset` (`password-resets/actions.ts`) |
| `/settings` | `ADMIN` | Form 1: `name*`, `email*`, `mobile`; Form 2: `currentPassword*`, `newPassword*`, `confirmPassword*` | `Save Changes`, `Update Password` | `PUT /api/admin/settings` |
| `/recruiter` | `RECRUITER` | None | Read-only KPIs, funnel, Action Center, tasks, jobs | RSC Prisma queries |
| `/recruiter/jobs` | `RECRUITER`, `AP` | None | `View` (modal), `Submit Candidate` | RSC Prisma query |
| `/recruiter/candidates` | `RECRUITER`, `AP` | Per-request `responseText` textarea inside modal | `Submit Candidate`, Eye, Pencil, `View Resume`, `Download Resume`, `Confirm Update`, `Close Profile` | `PATCH /api/candidate-requests/[id]/resolve` |
| `/recruiter/candidates/new` & `[id]/edit` | `RECRUITER`, `AP` | Same candidate form fields as `/candidates/new` (`jobId` disabled on edit) | `Submit Candidate` / `Save Changes`, `Cancel` | `POST /api/upload` -> `POST /api/candidates` |
| `/recruiter/interviews` | `RECRUITER`, `AP` | None | Read-only KPIs and table | RSC Prisma query |
| `/recruiter/earnings` | `RECRUITER`, `AP` | None | Read-only combined payouts table | RSC Prisma query |
| `/recruiter/profile` | `RECRUITER`, `AP` *(page only)* | Inline `notes` *(dead)*; Modal: `name`, `location`, `linkedinUrl` *(dead)*, `whatsappNumber` *(dead)*, `resumeLink` *(dead)*, 3 Vault uploads *(dead)*, `accountName`, `bankName`, `accountNumber`, `ifscCode`, `cancelledChequeUrl` | `Edit Profile`, `Reveal`/`Hide`, `Add Bank Details`, `Save Notes` *(dead)*, `Save Changes` | `PUT /api/recruiter/profile`, `PUT /api/recruiter/bank-details`, `POST /api/upload` |

---

## 8. Final Owner's Guide

### What Our ATS Can Currently Do
- Run internal agency operations across Clients, Jobs (`TN-YYNNN`), Public Job Feeds (`/api/public/jobs`), Recruiter Candidate Submissions, 13-stage Kanban Pipeline, Interview Scheduling, Candidate Update Requests, Placement Revenue-Share Calculations (including AP 25% Operations Share), Payout Tracking, User Activation, and Password Reset Queueing.

### How Your Team Should Currently Operate It (Required Workarounds)
1. **Adding Candidates:** Never have an `ADMIN` submit `/candidates/new` (`401`). Have a `RECRUITER` or `ASSOCIATE_PARTNER` account submit candidates.
2. **Editing Candidates as Recruiter:** Until Phase 1 removes the forced file check on edit, Recruiters must either re-attach the PDF/DOCX file when editing on `/recruiter/candidates/[id]/edit` or request an Admin to edit text fields on `/candidates/[id]/edit`.
3. **Pipeline & Interviews:**
   - Always transition through **`SELECTED`** (to generate the `Placement` & `OperationsPayout`) **before** moving to **`JOINED`**.
   - After moving `L1_SCHEDULED` -> `L2_SCHEDULED` (or `L2` -> `FINAL_ROUND`), immediately open `/interviews` and manually mark the previous round `COMPLETED`/`NO_SHOW`/`CANCELLED`.
   - Share `meetingLink` and `SELECTED`/`JOINED` status updates directly with recruiters via WhatsApp/email since `meetingLink` is hidden and `SELECTED`/`JOINED` notifications do not fire.
4. **Payouts:** Always verify on `/applications` that a candidate is `JOINED` before clicking **Mark as Paid** on `Recruiter Payouts`.
5. **Filters & Archived Candidates:** Refresh `/jobs` or `/interviews` if table rows appear stale after filtering; bookmark `/archived-candidates` directly if needed.

### Workflows That Must Be Handled Manually Today
- Client invoicing (`INVOICE_GENERATED`, `invoiceNumber`, `invoiceAmount`, client `INVOICE_PAID` tracking).
- Delivering reset passwords to recruiters after Admin resets them in `/password-resets`.
- Collecting structured interviewer scorecards/feedback notes.
- Reassigning candidates or jobs between recruiters, and closing filled jobs (`CLOSED`).
- Communicating directly with candidates (interview invites, offers, onboarding).
- Running or verifying 90d/365d retention & deleting orphaned resume files from Supabase Storage.

### Operations That Are Unsafe Due to Identified Security Issues
- **Do NOT onboard untrusted external recruiters yet:**
  - Any authenticated user on `/api/interviews` or `/recruiter/interviews` or `/recruiter/profile` or `/recruiter-payments` receives `User.password` bcrypt hashes in API/RSC payloads.
  - Confidential clients (`isConfidential = true`) have their real company name, contacts, internal notes, and fee percentages exposed in RSC/API payloads sent to recruiters.
  - Candidate resumes and recruiter cancelled cheques are stored as unauthenticated **public** Supabase URLs without signed-URL RBAC (`/api/resumes/[id]`).
- **Do NOT grant Associate Partner accounts to external/untrusted users:** AP accounts currently retain backend access to mutate Kanban applications, interview records, recruiter accounts/bank details, and delete candidates/jobs.

### What Cannot Yet Be Offered to Customers
- Client self-service portals.
- Candidate self-registration, job application, or status tracking portals.
- Confidential-client NDA guarantee to clients while raw company payloads leak to recruiters.
- Automated client billing/invoicing.

### Pre-Onboarding Readiness Checklist (Required Before Real Clients / External Recruiters)
1. **Complete Phase 1 Security & Blocker Fixes:** Strip all `password` hashes and confidential `Company` objects server-side; restore private uploads + `/api/resumes/[id]` signed URLs; fix Admin `/candidates/new` (`401`), `SELECTED`/`JOINED` notifications, `KanbanBoard` `interviewOutcome`, Recruiter candidate edit resume requirement, Next.js 16 `params` types, and `markRecruiterPaid` `JOINED` check.
2. **Lock Down RBAC & Reconcile Database:** Enforce strict `ASSOCIATE_PARTNER` boundaries and `candidates/[id]/edit` role checks; reconcile `prisma/migrations/` with live Supabase Postgres; fix/remove dead Recruiter Profile fields and enable AP Support/Settings; add `vercel.json` + automated CI/tests.

---

**Next Step:** Documentation is complete. Awaiting your approval before beginning **Phase 1** implementation.
