# Product Requirements Document (PRD)

# Club Management Software

**Document Status:** Draft baseline, pending client confirmation  
**Version:** 2.5.0  
**Target Architecture:** MERN Stack (MongoDB Atlas Replica Set, Express.js, React 18, Node.js 22 LTS), Vite, Tailwind CSS  
**Target Delivery:** Two-Phase Production Release (Phase 1: Core Functionality; Phase 2: Polish & Extended Automations)  
**Deployment Scope:** Single Club (Single Tenant, Dedicated Database, Future-Extensible Architecture)

---

## 1. Executive Summary & Value Proposition

### 1.1 Problem Statement
Service clubs (such as Rotary, Lions, and civic leadership organizations) rely on fragmented tools to manage their administration:
* Membership rosters live in desktop spreadsheets prone to version drift and unauthorized duplication.
* Subscription fees, cash dues, and bank transfers are tracked manually, creating discrepancies between membership status, receipts, and accounting ledgers.
* Community service projects and meeting minutes are scattered across email threads, paper files, and messaging apps.
* Public club websites are static or neglected because publishing requires dedicated developer intervention or double-entry into third-party content management systems.
* Annual reporting and leadership handovers require weeks of manual data reconciliation.

### 1.2 Value Proposition
The **Club Management Software** is a centralized, production-grade management platform and automated public website built for **ONE service club**. It enforces a strict principle of **Zero Double-Entry**:
* Operational records (members, projects, meetings, news) entered by club officers in the private Admin Portal automatically feed the public website when marked "Approved/Public".
* Financial integrity is guaranteed via database-level multi-document ACID transactions linking subscription payments directly to immutable accounting ledgers and sequential receipts.
* Administrative workload is dramatically reduced, providing accurate financial visibility, transparent governance, and real-time community engagement.

### 1.3 User Personas
1. **Club President / Secretary (Club Admin):** Oversees general club administration, approves public-facing records, schedules meetings, tracks attendance, and reviews member directories.
2. **Club Treasurer (Accounts Manager):** Manages dues, configures subscription plans, records member payments, issues official receipts, tracks expenses, and reconciles financial ledgers.
3. **Project Chairman / Committee Head (Project Manager):** Coordinates civic projects, inputs volunteer hours and beneficiary impact metrics, logs project-specific expenses, and uploads event photographs.
4. **Public Relations / Webmaster (Content Manager):** Authors news announcements, publishes dynamic custom pages, reviews incoming public inquiries, and uploads media assets.
5. **System Administrator (Super Admin):** Manages user accounts, assigns system roles, configures club-wide master settings, and executes administrative overrides.
6. **Club Member (Subject):** Profile maintained within the system; receives official payment receipts; eligible for inclusion in the public directory upon explicit consent.
7. **Public Visitor / Prospective Member:** Browses approved club history, civic initiatives, meeting schedules, and submits inquiries via the public website.

---

## 2. Core User Journeys & User Stories

### 2.1 Journey 1: Member Onboarding and Subscription Dues Collection
* **Actor:** Club Admin & Accounts Manager
* **Flow:**
  1. Club Admin registers a new member with profile details, phone number, optional email, family details, and custom classification fields.
  2. Member chooses whether their profile is approved for public directory listing (`isApprovedForWebsite = true` requires verified member consent).
  3. Accounts Manager assigns the member to the current annual `SubscriptionPlan`. The system creates a `Subscription` with `amountPayable` set from the plan, `amountPaid = 0`, and status `Pending`.
  4. Member submits partial payment offline (cash or bank transfer). Accounts Manager records the payment.
  5. The system initiates a MongoDB transaction: validates that payment is positive and does not exceed balance, increments the atomic counter for `receipt_{yearLabel}`, creates an immutable `Payment` record with number `REC-{yearLabel}-{seq}`, posts an `Income/Subscription` entry to the general ledger (`AccountTransaction`), and atomically increments `amountPaid` by the payment amount.
  6. Upon read, `recomputeSubscriptionStatus` dynamically evaluates the subscription as `Partial` (balance remains > 0). Accounts Manager prints or downloads the official receipt.

### 2.2 Journey 2: Payment Full Reversal Workflow
* **Actor:** Accounts Manager (authorized by Club Admin / Super Admin)
* **Flow:**
  1. A payment recorded in error (e.g., incorrect cheque clearance) requires reversal.
  2. Accounts Manager initiates a full reversal on the specific payment, submitting mandatory authorization notes and reason.
  3. The system executes a MongoDB transaction: asserts the payment exists and has no prior reversal, increments the atomic counter for `voucher_{yearLabel}`, creates a `PaymentReversal` record with number `REV-{yearLabel}-{seq}`, posts an offsetting `Income/Subscription` entry to `AccountTransaction` (`isReversal: true`, positive paise amount, same category, dated with reversal date), and atomically decrements `amountPaid` on the `Subscription`.
  4. The subscription status dynamically updates to reflect the recalculated balance. The original payment document remains completely untouched and immutable.

### 2.3 Journey 3: Project Lifecycle and Public Publishing
* **Actor:** Project Manager & Club Admin
* **Flow:**
  1. Project Manager creates a community service project (title, description, venue, scheduled dates, start/end time, budget, and selects a member as Project Chairman). `isApprovedForWebsite` defaults to `false`.
  2. As civic work proceeds, Project Manager records volunteer man-hours, beneficiary counts, and project-linked expenses (permitted via `project_expense_create`).
  3. Upon project completion, photographs are uploaded. Club Admin reviews the project and sets `isApprovedForWebsite = true`.
  4. The write triggers immediate in-memory cache invalidation. The project instantly appears on the public website (`/projects`), displaying the resolved `chairmanName`, impact badges, and media gallery. No financial figures, internal remarks, or private member data are exposed.

### 2.4 Journey 4: Meeting Record and Attendance Management
* **Actor:** Club Admin
* **Flow:**
  1. Club Admin schedules a regular club meeting with date, start time, end time, venue, agenda notes, invited guests, special guests, and sponsors.
  2. At meeting commencement, the Admin marks member attendance (roster checklist) and logs guest counts.
  3. Following the meeting, the Admin authors meeting minutes using the TipTap rich-text editor and uploads meeting photographs.
  4. Club Admin sets `isApprovedForWebsite = true`. Approved meeting details become publicly visible on `/meetings` (financials and attendance records remain strictly private).

### 2.5 Journey 5: Public Enquiry Ingestion and Triage
* **Actor:** Public Visitor & Content Manager / Club Admin
* **Flow:**
  1. A prospective member completes the enquiry form on `/contact` (name, email, phone, subject, message).
  2. The submission passes a hidden honeypot check (`website_hp`) and IP rate limiting (5 submissions per 15 minutes).
  3. The enquiry is saved in the database with status `New`. An on-screen confirmation is displayed to the visitor.
  4. Content Manager or Club Admin reviews new enquiries in the Admin Portal, updates the status to `In Progress` or `Resolved`, and records internal administrative notes.

---

## 3. Product Phasing & Scope Boundaries

### 3.1 Phasing Roadmap
* **Phase 1 (MVP — Core Operations):**
  * Core authentication with JWT access tokens, HttpOnly refresh cookies, lockout, and password change enforcement.
  * Role-Based Access Control (RBAC) with 5 system-seeded roles and in-memory permission caching.
  * Club Settings singleton provider (`getClub()`).
  * Member Management (profiles, photo upload, family details, custom fields, directory, export).
  * Subscription Management (plans, dues tracking, derived status, atomic payments, printable receipts, reversals).
  * Double-entry synchronized Accounting Ledger (income, expense, project/meeting linking, net reversal totals).
  * Project / Purpose Management (volunteers, impact metrics, photo galleries, chairman resolution).
  * Meeting Management (scheduling, attendance rosters, guests, sponsors, TipTap minutes).
  * Dynamic Content (Dynamic Custom Pages, News/Blog posts with TipTap editor and server sanitization).
  * Public REST Gateway (cache invalidation on write, strict whitelist projections, public enquiry form).
  * Role-gated Administrative Dashboard summaries.
  * Media uploads to Cloudinary with prefix isolation and MIME magic-number validation.
* **Phase 2 (Polish & Extended Automation):**
  * Automated email workflows (transactional receipts, overdue payment reminders, enquiry alerts, password reset).
  * Annual Report compilation engine (configurable sections, PDF and PowerPoint PPTX export).
  * Social media publishing integrations (publishing/scheduling posts to configured third-party platforms).
  * Custom domain mapping and automated SSL provisioning.
  * Dynamic OpenGraph server-side meta tag injection for rich social previews.
  * Advanced UI animations and frontend polish.
* **Future Project (Explicitly Out of Scope):**
  * Multi-club SaaS, multi-tenancy, or cross-club federation.

### 3.2 Single-Club Future-Readiness Rules (Architectural Invariants)
To prevent a complete system rewrite when multi-tenancy is introduced in a future project, five architectural rules are enforced in Phase 1:
1. **Repository/Service DAL:** Route controllers must NEVER import Mongoose models directly. All database access must pass through a dedicated Data Access Layer (DAL). Enforced via ESLint `no-restricted-imports`.
2. **Singleton Club Provider:** All club details must be queried through a centralized `getClub()` service function reading from the single `ClubSettings` document. Club metadata must never be hardcoded.
3. **Atomic Counter Service:** Receipt numbers and reversal vouchers must be generated through a dedicated `CounterService`, supporting dynamic fiscal year prefixes.
4. **Cloudinary Prefix Isolation:** All media storage paths must use a runtime-configurable folder prefix provided via environment variables (`CLOUDINARY_FOLDER_PREFIX`).
5. **No Single-Club Code Assumptions:** Code logic must not assume the database contains "only one club" (e.g., avoid hardcoded IDs; query settings via DAL). No `clubId` field shall exist anywhere in Phase 1 schemas or routes.

---

## 4. Functional Requirements (13 Modules)

### 4.1 Module 1: Member Management
* **Data Tracking:** First name, last name, title/role/position, date of birth, wedding anniversary date, family details (structured spouse/children notes), business name, business classification/industry, profile photograph, phone number (mandatory), email address (optional, sparse unique index pending Question 8), residential address, membership type, joining date, and extensible `customFields` array (`[{ key: string, label: string, value: string }]`).
* **Lifecycle State:** Single lifecycle field `status` with enum `['Active', 'Inactive', 'Deactivated']`. Soft delete is implemented via `status = 'Deactivated'`. When deactivated, record `deactivatedBy` (UserId), `deactivatedAt` (Date), and `deactivationReason` (String). Deactivated members are excluded from active directories and cannot receive new subscriptions. A deactivated member may be reactivated via `POST /api/v1/members/:id/reactivate` (sets `status = 'Active'`, records `reactivatedBy` and `reactivatedAt`, and retains past deactivation history). Reactivating an already active member is rejected with HTTP 422 `MEMBER_NOT_DEACTIVATED`.
* **Directory & Public Consent:** Members may be flagged `isApprovedForWebsite = true` ONLY after explicit member consent has been recorded (timestamped in `consentRecordedAt`).
* **Directory Export:** CSV export of members restricted to users with `members:export` permission.

### 4.2 Module 2: Subscription Management
* **Subscription Plans:** Configurable annual or periodic dues schemes (`SubscriptionPlan`) defining name, fee (`amount` in strictly positive paise), cycle type (`Annual`, `Monthly`, `Quarterly`), and validity duration.
* **Subscription Assignment:** Linking a member to a plan creates a `Subscription` with `amountPayable` (positive integer paise), `amountPaid = 0` (non-negative integer paise), `dueDate` (Asia/Kolkata date boundary), `startDate`, and `endDate`. Compound unique index on `(memberId, planId)` prevents duplicate assignments for the same cycle.
* **Derived Balance:** `balance = amountPayable - amountPaid` is dynamically derived and never stored.
* **Subscription Status (Derived On Read):** Subscription status is dynamically evaluated by the function `recomputeSubscriptionStatus(subscription, member)` using strict precedence:
  1. `Inactive`: If associated `member.status === 'Deactivated'`.
  2. `Expired`: If current date > end of `endDate` (evaluated in Asia/Kolkata) AND `balance > 0`.
  3. `Active`: If `balance <= 0` (fully paid subscriptions remain `Active` indefinitely, even past `endDate`).
  4. `Partial`: If `amountPaid > 0` AND `balance > 0`.
  5. `Pending`: If `amountPaid === 0`.
  * *Note:* No scheduled cron job is used in Phase 1; status is computed dynamically on read, eliminating stored-state drift. `dueDate` is used for UI overdue badging and Phase 2 reminder scheduling.
* **Payments & Receipts:**
  * Payment amounts must be strictly positive integers in paise (`> 0`) and $\le$ current `balance`. Overpayments are rejected with HTTP 422 `OVERPAYMENT`.
  * Payments are permitted on `Expired` subscriptions to collect overdue balances; payments are strictly blocked if member is `Deactivated` or subscription is `Inactive`.
  * Each payment is executed inside a MongoDB transaction (`session.withTransaction`) enforcing:
    1. Conditional balance validation (`$expr: { $lte: ['$amountPaid', { $subtract: ['$amountPayable', paymentAmount] }] }`).
    2. Atomic increment of `Counter` for `receipt_{yearLabel}`.
    3. Creation of an immutable `Payment` record with number `REC-{yearLabel}-{00001}`.
    4. Auto-creation of an `AccountTransaction` entry (`type: 'Income'`, `category: 'Subscription'`, `amount: paymentAmount`, `isReversal: false`).
    5. Atomic increment of `amountPaid` on `Subscription` (`$inc: { amountPaid: paymentAmount }`).
  * Payments and auto-created ledger transactions are completely immutable (updates and deletes strictly blocked).
* **Payment Reversals:**
  * Only full payment reversals are permitted.
  * Executed inside a MongoDB transaction:
    1. Assert payment exists and no prior reversal exists (`PaymentReversal.originalPaymentId` unique index).
    2. Atomic increment of `Counter` for `voucher_{yearLabel}`.
    3. Creation of `PaymentReversal` with voucher `REV-{yearLabel}-{00001}`, recording `reason`, `authorizedBy`, and `reversalDate`.
    4. Creation of offsetting `AccountTransaction` (`type: 'Income'`, `category: 'Subscription'`, `amount: payment.amount`, `isReversal: true`, dated on reversal date).
    5. Atomic decrement of `amountPaid` on `Subscription` (`$inc: { amountPaid: -payment.amount }`).
  * No `isReversed` flag on `Payment`; reversed state is determined by existence of a linked `PaymentReversal`.

### 4.3 Module 3: Project / Purpose Management
* **Record Details:** Project name, description, responsible chairman (`chairmanId` referencing Member), start date, end date, start time, end time, venue, status (`Upcoming`, `Ongoing`, `Completed`), beneficiary count, volunteer man-hours, sponsor/partner info, internal remarks, and recurring schedule (`recurringSchedule` enum: `None`, `Weekly`, `Monthly`, `Quarterly`, `Yearly` — treated as a display label in Phase 1).
* **Financial Tracking:** Tracks `budgetedIncome` and `budgetedExpense` (non-negative integer paise). Real-time project income and expenses are aggregated directly from linked `AccountTransaction` records.
* **Soft Delete:** Uses `isDeleted: Boolean` (default `false`).
* **Public Visibility:** Requires `isApprovedForWebsite = true` AND `isDeleted = false`. Public view resolves `chairmanName` on the server from the chairman's member record (`firstName` + ' ' + `lastName`) and exposes zero other member fields.

### 4.4 Module 4: Club Contact Information & Settings
* **Club Master Document:** Single document in `ClubSettings` holding club name, official club logo, contact email, primary phone, postal address, office information, primary contact person, website URL, social media links (Facebook, Instagram, LinkedIn, YouTube, Twitter/X), Google Maps embed URL, and `fiscalYearStartMonth` (integer 1-12; default = 1 calendar year pending Question 7).
* **Accessibility:** Accessible publicly via `GET /public/settings` (sanitized projection).

### 4.5 Module 5: Social Media Management (Phased)
* **Phase 1 Scope:** Configuration storage in `ClubSettings.socialLinks` for public display.
* **Phase 2 Scope:** Authoring interface in Admin Portal to draft posts, select connected channels, upload imagery, and schedule/publish via third-party social APIs.

### 4.6 Module 6: Account Management (Financial Ledger)
* **Double-Entry Ledger Invariant:** Every financial movement is represented as an `AccountTransaction` with `type` (`Income` or `Expense`), positive integer `amount` in paise, `category`, `description`, `transactionDate`, `paymentMode` (`Cash`, `Bank Transfer`, `Cheque`, `UPI`), and optional links (`relatedMemberId`, `relatedProjectId`, `relatedMeetingId`, `relatedPaymentId`).
* **Categories:**
  * Income: `Subscription`, `Project`, `Sponsorship`, `Donation`, `Other Income`.
  * Expense: `Project`, `Meeting`, `Event & Administration`, `Travel & Marketing`, `Other Expense`.
* **Reversal Accounting & Dashboard Formulas:**
  * Reversal entries have `isReversal: true`, retaining the original `type` (`Income` or `Expense`) and `category`, with positive paise amounts.
  * **Total Income:** $\sum(\text{Income with } isReversal: false) - \sum(\text{Income with } isReversal: true)$
  * **Total Expenses:** $\sum(\text{Expense with } isReversal: false) - \sum(\text{Expense with } isReversal: true)$
  * **Net Balance:** $\text{Total Income} - \text{Total Expenses}$.
  * Category financial reports and project breakdowns net out reversals against the corresponding category/project.
  * Stored currency figures are strictly non-negative integer paise, while derived net balance and project profit/loss (`net = income - expenses`) may be negative whenever expenses exceed income.

### 4.7 Module 7: Meeting Record Management
* **Meeting Attributes:** Name/type (`Regular`, `Board`, `AGM`, `Fellowship`, `Committee`), meeting date, start time, end time, venue, description, TipTap rich-text minutes, invited guests array (`[{ name, designation, organization, invitedBy }]`), special guests array (`[{ name, designation, organization, invitedBy }]`), sponsors array (`[{ name, logoUrl, description }]`), photo gallery, and linked income/expenses.
* **Attendance Tracking:** Array of member attendance entries (`[{ memberId: ObjectId, attended: Boolean, notes: String }]`).
* **Soft Delete:** Uses `isDeleted: Boolean` (default `false`).
* **Public Visibility:** Requires `isApprovedForWebsite = true` AND `isDeleted = false`. Exposes meeting schedule, venue, agenda description, and photos. Financial records, detailed attendance rosters, and internal minutes are strictly withheld from public endpoints. (Client decision pending on whether to display sponsors/special guests publicly).

### 4.8 Module 8: Dynamic Page Creation
* **Custom CMS Pages:** Enables administrators to publish rich custom pages without code deployment.
* **Fields:** `title`, `slug` (unique, lowercase alphanumeric and hyphens), `contentHtml` (TipTap sanitized HTML), `heroImageUrl` (Cloudinary URL), `gallery` (array of Cloudinary URLs), `buttons` array (`[{ label, url }]` supporting `http`, `https`, and `mailto`), `seo` metadata (`{ metaTitle, metaDescription, ogImageUrl }`), `status` (`Draft`, `Published`, `Archived`), `publishedAt` (timestamped on first publish), `createdBy` (ref User), and `updatedBy` (ref User).
* **Slug Invariants:** Lowercase letters, digits, and hyphens only (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Auto-generated from `title` if omitted. Reserved slugs rejected (`admin`, `api`, `login`, `news`, `projects`, `members`, `meetings`, `contact`, `about`, `pages`) returning HTTP 400 `RESERVED_SLUG`. Uniqueness collisions return HTTP 409 `SLUG_EXISTS`.
* **Sanitization:** Server-side TipTap HTML sanitization via `sanitize-html` before database persistence and delivery.
* **Archival (Soft-Delete):** `DELETE /api/v1/pages/:id` performs a soft-delete by setting `status = 'Archived'`.

### 4.9 Module 9: Enquiry Management
* **Public Form:** Embedded on `/contact` capturing `name`, `email`, `phone`, `subject`, and `message`.
* **Spam Protection:** Hidden honeypot field `website_hp` (submissions with filled honeypot are silently dropped with HTTP 200) and strict IP rate limiting (max 5 requests per 15 minutes).
* **Administration:** Enquiries stored with `status` (`New`, `In Progress`, `Resolved`, `Archived`). Admin staff with `enquiries:manage` can update status and append internal notes.
* **Notes & Privacy:** Notes are append-only (`[{ authorId, authorName, note, createdAt }]`). Author name is strictly resolved from member display name or role name; staff email addresses are **NEVER** stored in enquiry notes.
* **RBAC Scoping:** Super Admin and Club Admin have full access; Content Manager is read-only (`enquiries:read`); Accounts Manager and Project Manager receive HTTP 403 `FORBIDDEN`.
* **Zero Admin Delete/Create:** Inquiries can only be created via the public portal (Task 9) and cannot be hard-deleted from the database.

### 4.10 Module 10: News / Blog Management
* **Article Attributes:** `title`, `slug` (unique), `featuredImageUrl` (Cloudinary URL), `contentHtml` (TipTap sanitized HTML), `authorId` (ref User, defaults to creator), `category` (default `'News'`), `tags` (array of strings, lowercase, trimmed, deduplicated, max 10), `status` (`Draft`, `Published`, `Archived`), `publishedAt` (timestamped on first publish), `createdBy`, and `updatedBy`.
* **Slug Invariants:** Identical to dynamic pages (lowercase letters/digits/hyphens, auto-generated from title if missing, reserved slugs rejected with 400 `RESERVED_SLUG`, collisions return 409 `SLUG_EXISTS`).
* **Archival (Soft-Delete):** `DELETE /api/v1/news/:id` performs a soft-delete by setting `status = 'Archived'`.
* **Public Visibility:** Only articles with `status = 'Published'` are delivered via public endpoints.

### 4.11 Module 11: Annual Report Management (Phase 2)
* Automated engine aggregating closed fiscal year records: project tallies, total beneficiaries, cumulative man-hours, attendance averages, and audited financial income/expense summaries into compiled report structures. Output formats: PDF and PowerPoint (PPTX).

### 4.12 Module 12: Configurable Report Template (Phase 2)
* Customization suite for the Annual Report: club branding, color schemes, typography, cover layouts, section toggles, and reusable year-over-year templates.

### 4.13 Module 13: Automated Website Management
* **Decoupled Architecture:** Public website runs as an independent SPA consuming sanitized REST endpoints.
* **Cache Clearing on Write:** In-memory caching on public endpoints with instant invalidation upon administrative mutations guarantees that changes appear immediately upon page refresh without build steps. Custom domain and SSL configuration managed in Phase 2.

---

## 5. Security & Role-Based Access Control (RBAC)

### 5.1 System Roles & Fixed Permissions Matrix
The platform defines 5 seeded system roles. Permissions are stored as data in the `Role` collection and cached in-memory with a 60-second TTL. The `Super Admin` role is an immutable system role whose permissions cannot be modified.

| Permission String | Description | Super Admin | Club Admin | Accounts Manager | Project Manager | Content Manager |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `settings:read` | Read club profile and general settings | Yes | Yes | Yes | Yes | Yes |
| `settings:update` | Modify club profile, branding, and config | Yes | No | No | No | No |
| `users:read` | View administrative user accounts | Yes | Yes | No | No | No |
| `users:manage` | Create, update, deactivate, reset users | Yes | No | No | No | No |
| `roles:read` | View system roles and permission catalogs | Yes | Yes | No | No | No |
| `members:read` | View member directory and profiles | Yes | Yes | Yes | Yes (to pick chair) | No |
| `members:manage` | Create, update, deactivate members | Yes | Yes | No | No | No |
| `members:export` | Export member roster to CSV | Yes | Yes | No | No | No |
| `subscriptions:read` | View subscription plans and member dues | Yes | Yes | Yes | No | No |
| `subscriptions:manage` | Create/update plans, assign member dues | Yes | Yes | Yes | No | No |
| `payments:read` | View payment history and receipts | Yes | Yes | Yes | No | No |
| `payments:create` | Record member subscription payments | Yes | Yes | Yes | No | No |
| `payments:reverse` | Execute official payment reversals | Yes | No | Yes | No | No |
| `accounts:read` | View financial ledger transactions | Yes | Yes | Yes | Yes (project-scoped)| No |
| `accounts:manage` | Create manual entries, update ledger | Yes | No | Yes | No | No |
| `project_expense_create`| Create project-linked expenses | Yes | No | Yes | Yes | No |
| `projects:read` | View all community projects | Yes | Yes | Yes (finance) | Yes | No |
| `projects:create` | Create new community projects | Yes | Yes | No | Yes | No |
| `projects:update` | Edit projects and toggle website approval | Yes | Yes | No | Yes (own/unapproved)| No |
| `projects:delete` | Soft delete community projects | Yes | Yes | No | Yes | No |
| `meetings:read` | View meeting records and attendance | Yes | Yes | Yes (finance) | Yes | No |
| `meetings:manage` | Create/edit meetings, attendance, minutes | Yes | Yes | No | No | No |
| `meetings:delete` | Soft delete meeting records | Yes | Yes | No | No | No |
| `pages:read` | View custom dynamic CMS pages | Yes | Yes | No | No | Yes |
| `pages:manage` | Create, edit, archive dynamic pages | Yes | Yes | No | No | Yes |
| `news:read` | View news and blog articles | Yes | Yes | No | No | Yes |
| `news:manage` | Create, edit, publish, archive news | Yes | Yes | No | No | Yes |
| `enquiries:read` | View incoming public website enquiries | Yes | Yes | No | No | Yes |
| `enquiries:manage` | Update enquiry status and internal notes | Yes | Yes | No | No | No |
| `uploads:create` | Upload images and documents | Yes | Yes | Yes | Yes | Yes |
| `dashboard:read` | Access administrative dashboard summary | Yes | Yes | Yes | Yes | Yes |
| `reports:read` | View Annual Report preview data (filtered to caller's permitted sections) | Yes | Yes | Yes | Yes | No |
| `reports:generate` | Generate and stream Annual Report PDF export | Yes | Yes | Yes | Yes | No |

* **Annual Report Definitions (Phase 2 Task 15A):**
  * **Renewed Members *(Decision Pending Client Approval)*:** Defined as members with a subscription overlapping the selected reporting period who also had a subscription overlapping the immediately preceding period of equal duration.
  * **Meeting Average Attendance Rate:** Computed as `Present / (Present + Excused + Absent)` across non-deleted meetings in the period (Excused counts in the marked denominator).

*Special Service Rule for Project Manager Expense Creation:* Enforced in service logic by permission check (`hasPermission('project_expense_create') && !hasPermission('accounts:manage')`): the user may only create transactions of `type: 'Expense'` that contain a valid, existing `projectId`.

### 5.2 Authentication Invariants & Account Lockout
* **Access JWT:** Lifetime 15 minutes. Payload contains only `{ userId: string }`. Roles and permissions are NOT embedded in the token; they are evaluated dynamically on each request from the cached database role.
* **Refresh Token:** Cryptographic random 64-byte hex string. Stored hashed (SHA-256 with server-side `REFRESH_TOKEN_PEPPER`) in the `RefreshToken` collection. Delivered in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie (`path=/api/v1/auth`). Rotated on every use; 7-day lifetime.
* **Same-Origin Cookie Delivery via Vercel Rewrites:** Because the Vercel frontend projects rewrite `/api/*` to the Render backend, requests are same-origin from the browser's perspective. Cookies use `SameSite=Strict` with no `Domain` attribute required. Express sets `trust proxy` to 2.
* **Brute-Force & Lockout:** Keyed by account email and client IP address combined. Progressive delay (1s, 2s, 4s) applied after failed attempts. After 5 consecutive failed attempts, the account is locked for 15 minutes (`lockoutUntil`). A looser rate-limiting cap is applied per IP address. Counter resets to zero upon successful login.
* **Password Policy & Password Change:**
  * Forced password change applies strictly and exclusively to the initial seeded Super Admin account (`mustChangePassword = true` once during database seeding).
  * Admin-created users (`POST /api/v1/users`) and Super Admin password resets (`POST /api/v1/auth/reset-password`) are NOT forced to change their password (`mustChangePassword = false`).
  * When a Super Admin resets a user's password, all active refresh tokens for that user are revoked immediately so old sessions end.
  * Authenticated users can voluntarily change their own password at any time via `POST /api/v1/auth/change-password` (accessible via the user profile menu); the server checks the current password, applies password security rules, and revokes other active sessions.
  * **Email-Based Forgot Password (Phase 2 Task 14A):**
    * `POST /api/v1/auth/forgot-password` accepts `{ email }` and always returns HTTP 200 with a generic message regardless of whether the account exists or is active (rate-limited per IP and 3/hour per email).
    * Generates a 30-minute single-use `PasswordResetToken` (SHA-256 `tokenHash` with `REFRESH_TOKEN_PEPPER`, TTL index, invalidating earlier unused tokens) and queues a reset link (`{ADMIN_URL}/admin/reset-password?token=...`) via `NotificationService` (deactivated users never receive a link).
    * `POST /api/v1/auth/reset-password-with-token` validates the token, enforces password strength rules, updates the password, marks the token used, clears lockouts, revokes all active refresh tokens, and does not auto-login.
  * **Email Foundation (Phase 2 Task 14A):**
    * `NotificationService` supports SMTP via `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` (and a mock transport for tests), shared HTML/plain-text templates branded via `getClub()`, a single-instance background outbox queue with retries/backoff, and a 90-day TTL `EmailLog` collection (no bodies or tokens stored).
    * Super Admins (`settings:update`) can inspect SMTP status, configure email/reminder settings, and view `EmailLog` counts per type and status under **Settings -> Email**.
  * **Automated Notifications, Receipts & Reminders (Phase 2 Task 14B):**
    * **Test Mode Safety (`MAIL_MODE` / `MAIL_TEST_REDIRECT`):** Non-production defaults to `MAIL_MODE=test`, redirecting every email to `MAIL_TEST_REDIRECT` with `[TEST for <recipient>]` prefixed to the subject.
    * **Receipt & Reversal Emails:** Queued *after* MongoDB transaction commit (never inside the transaction, never failing/rolling back payments) when `ClubSettings.emailReceiptsEnabled` is true and the member has an email (no bank details; no PDF attachment in Task 14B). Reversals queue a notice with voucher number and reason. Super Admin and Accounts Manager can resend receipts (`POST /api/v1/payments/:id/resend-receipt`, rate-limited).
    * **Daily Reminders (`Asia/Kolkata` 09:00, `ENABLE_SCHEDULER=true` single-instance only):** Supports `DUE_SOON`, `DUE_TODAY`, `OVERDUE`, and `ENDING_SOON` (balance > 0, Active member with email, not opted out, non-Inactive subscription). Missed days are not backfilled; `ReminderLog` unique index `(subscriptionId, kind, dueKey)` prevents duplicates. Includes signed one-click `/unsubscribe` (`Member.emailOptOut`), plus Dry Run and manual run in Settings.
    * **Enquiry Alerts:** Valid public enquiries (honeypot passed) queue one alert email to `ClubSettings.enquiryNotificationEmails` (up to 5 addresses, rate-limited at 20/hour with overflow summary). **Decision Pending Approval:** Automatic visitor acknowledgement emails are intentionally omitted in Task 14B to prevent spam/abuse relay risk.
  * While `mustChangePassword === true` (initial seeded Super Admin only), any request to protected routes other than `POST /api/v1/auth/change-password`, `POST /api/v1/auth/logout`, or `GET /api/v1/auth/me` is rejected with HTTP 403 `PASSWORD_CHANGE_REQUIRED`.
  * Completing `change-password` revokes all other sessions and sets `mustChangePassword = false`.
* **Super Admin Invariants:**
  * The last active Super Admin user cannot be deactivated or have their role demoted (HTTP 422 `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN`).
  * Lockout recovery and disaster recovery paths: `npm run seed` (idempotent seed of roles, settings, initial Super Admin) and `npm run reset-admin` (clears lockout and resets Super Admin password via CLI).

---

## 6. Data Entities & Indicative Schemas

*(Note: Full database schemas, constraints, and indexes will be defined in DATABASE.md. The following represents the functional entity specification).*

### 6.1 User & Authentication
* **`User`**: `_id`, `email` (string, lowercase, unique), `passwordHash` (string, bcrypt 12), `roleId` (ref: Role), `memberId` (ref: Member, optional), `isActive` (boolean, default true), `mustChangePassword` (boolean, default false), `failedLoginAttempts` (integer, default 0), `lockoutUntil` (date or null), `createdAt`, `updatedAt`.
* **`Role`**: `_id`, `name` (string, unique), `description` (string), `permissions` (array of permission strings), `isSystemRole` (boolean, default false), `createdAt`, `updatedAt`.
* **`RefreshToken`**: `_id`, `userId` (ref: User), `tokenHash` (string, sha256+pepper, indexed), `expiresAt` (date, TTL indexed), `createdAt`.

### 6.2 Club & Member Management
* **`ClubSettings`**: `_id`, `clubName` (string), `logoUrl` (string), `email` (string), `phone` (string), `address` (string), `contactPerson` (string), `officeInfo` (string), `websiteUrl` (string), `charterNumber` (string), `bankDetails` (`{ accountName, accountNumber, bankName, ifscCode, branch }`), `socialLinks` (`{ facebook, instagram, linkedin, youtube, twitter }`), `googleMapsUrl` (string), `fiscalYearStartMonth` (integer 1-12, default 1), `updatedBy` (ref: User), `createdAt`, `updatedAt`.
* **`Member`**: `_id`, `firstName` (string), `lastName` (string), `title` (string, e.g. "Past President"), `dateOfBirth` (date), `weddingAnniversary` (date), `familyDetails` (string, notes on spouse/children), `businessName` (string), `businessClassification` (string), `profilePhotoUrl` (string), `phone` (string, mandatory), `email` (string, optional, sparse unique index pending Question 8), `address` (string), `membershipType` (string, e.g. "Charter", "Regular"), `status` (enum: `Active`, `Inactive`, `Deactivated`, default `Active`), `joiningDate` (date), `customFields` (array of `{ key, label, value }`), `isApprovedForWebsite` (boolean, default false), `consentRecordedAt` (date or null), `deactivatedBy` (ref: User), `deactivatedAt` (date), `deactivationReason` (string), `reactivatedBy` (ref: User), `reactivatedAt` (date), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`.

### 6.3 Subscriptions, Payments & Ledger
* **`SubscriptionPlan`**: `_id`, `title` (string), `fiscalYear` (string, e.g. "2026-27"), `amountPayable` (integer paise, > 0), `startDate` (date), `endDate` (date), `cycle` (enum: `Annual`, `Monthly`, `Quarterly`, `Custom`, default `Annual`), `description` (string), `isActive` (boolean, default true), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`.
* **`Subscription`**: `_id`, `memberId` (ref: Member), `planId` (ref: SubscriptionPlan), `title` (string snapshot), `fiscalYear` (string snapshot, e.g. "2026-27"), `amountPayable` (integer paise, > 0 snapshot), `amountPaid` (integer paise, >= 0, default 0), `startDate` (date snapshot), `endDate` (date snapshot), `dueDate` (date, defaults to plan `endDate`), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`. *(Compound unique index on memberId + planId)*.
* **`Payment`**: `_id`, `subscriptionId` (ref: Subscription), `memberId` (ref: Member), `receiptNumber` (string, unique, format `REC-{yearLabel}-{00001}`), `amount` (integer paise, > 0), `paymentDate` (date), `paymentMode` (enum: `Cash`, `Bank Transfer`, `Cheque`, `UPI`), `notes` (string), `receivedBy` (ref: User), `createdAt`. *(Immutable: updates and deletes strictly forbidden)*.
* **`PaymentReversal`**: `_id`, `originalPaymentId` (ref: Payment, unique), `subscriptionId` (ref: Subscription), `reversalVoucherNumber` (string, unique, format `REV-{yearLabel}-{00001}`), `amount` (integer paise, > 0), `reversalDate` (date), `reason` (string), `authorizedBy` (ref: User), `createdAt`. *(Immutable)*.
* **`AccountTransaction`**: `_id`, `type` (enum: `Income`, `Expense`), `category` (enum: `Subscription`, `Project`, `Sponsorship`, `Donation`, `Meeting`, `Event & Administration`, `Travel & Marketing`, `Other Income`, `Other Expense`), `amount` (integer paise, > 0), `transactionDate` (date), `description` (string), `paymentMode` (enum: `Cash`, `Bank Transfer`, `Cheque`, `UPI`), `payerPayee` (string), `receiptDocumentUrl` (string, Cloudinary URLs only), `isReversal` (boolean, default false), `isAutoGenerated` (boolean, default false), `relatedMemberId` (ref: Member, optional), `relatedProjectId` (ref: Project, optional), `relatedMeetingId` (ref: Meeting, optional), `relatedPaymentId` (ref: Payment, optional), `relatedReversalId` (ref: PaymentReversal, optional), `relatedTransactionId` (ref: AccountTransaction, optional, unique partial index for manual reversals), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`. *(Immutable for auto-generated entries and reversals; amount and type immutable for manual entries; deletion strictly blocked)*.
* **`Counter`**: `_id` (string, e.g. `receipt_2026`, `voucher_2026`), `seq` (integer, default 0).

### 6.4 Operations & Content
* **`Project`**: `_id`, `title` (string), `category` (string), `description` (string, TipTap sanitized HTML), `chairmanId` (ref: Member), `startDate` (date), `endDate` (date), `startTime` (string), `endTime` (string), `venue` (string), `status` (enum: `Upcoming`, `Ongoing`, `Completed`), `beneficiaryCount` (integer, >= 0, default 0), `manHours` (number, >= 0, max 2 decimals, default 0), `sponsors` (array of `{ name, logoUrl, description }`, max 20), `remarks` (string), `recurringSchedule` (enum: `None`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`, default `None`), `budgetedIncome` (integer paise, >= 0, default 0), `budgetedExpense` (integer paise, >= 0, default 0), `photos` (array of strings), `documents` (array of strings, Cloudinary URLs only), `isApprovedForWebsite` (boolean, default false), `isDeleted` (boolean, default false), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`.
* **`Meeting`**: `_id`, `title` (string), `meetingType` (enum: `Regular`, `Board`, `AGM`, `Fellowship`, `Committee`), `meetingDate` (date), `startTime` (string), `endTime` (string), `venue` (string), `description` (string), `minutesOfMeeting` (string, TipTap sanitized HTML), `guests` (array of `{ name, designation, organization, invitedBy }`, max 20), `specialGuests` (array of `{ name, designation, organization, invitedBy }`, max 20), `sponsors` (array of `{ name, logoUrl, description }`, max 20), `attendance` (array of `{ memberId: ref Member, status: enum('Present', 'Absent', 'Excused'), notes: string }`), `photos` (array of strings), `documents` (array of strings, Cloudinary URLs only), `isApprovedForWebsite` (boolean, default false), `isDeleted` (boolean, default false), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`.
* **`DynamicPage`**: `_id`, `title` (string), `slug` (string, unique), `contentHtml` (string, TipTap sanitized HTML), `heroImageUrl` (string), `gallery` (array of strings, Cloudinary URLs), `buttons` (array of `{ label: string, url: string }`), `seo` (`{ metaTitle: string, metaDescription: string, ogImageUrl: string }`), `status` (enum: `Draft`, `Published`, `Archived`, default `Draft`), `publishedAt` (date, default null), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`.
* **`NewsArticle`**: `_id`, `title` (string), `slug` (string, unique), `featuredImageUrl` (string), `contentHtml` (string, TipTap sanitized HTML), `authorId` (ref: User), `category` (string, default `'News'`), `tags` (array of strings, lowercase, trimmed, deduplicated, max 10), `status` (enum: `Draft`, `Published`, `Archived`, default `Draft`), `publishedAt` (date, default null), `createdBy` (ref: User), `updatedBy` (ref: User), `createdAt`, `updatedAt`.
* **`Enquiry`**: `_id`, `name` (string), `email` (string), `phone` (string), `subject` (string), `message` (string), `status` (enum: `New`, `In Progress`, `Resolved`, `Archived`, default `New`), `notes` (array of `{ _id, authorId: ref User, authorName: string, note: string, createdAt: date }`), `ipAddress` (string), `createdAt`, `updatedAt`. *(Enquiry notes store authorId and authorName resolved from member display name or role name; staff email address is never stored)*.

---

## 7. Complete API Endpoint List

### 7.1 Authentication & System Health (`/api/v1/auth`, `/api/v1/health`)
* `GET /api/v1/health` — Public. System health check probe for Render web service.
* `POST /api/v1/auth/login` — Public (Rate limited). Authenticate email/password; returns 15-min JWT access token; sets 7-day HttpOnly refresh cookie.
* `POST /api/v1/auth/refresh` — Public (Cookie required). Rotates refresh token; returns new JWT access token.
* `POST /api/v1/auth/logout` — Authenticated. Revokes current refresh token; clears cookie.
* `GET /api/v1/auth/me` — Authenticated. Returns current user profile and role permissions.
* `POST /api/v1/auth/change-password` — Authenticated. Voluntary or forced password change; verifies current password, enforces password rules, revokes other sessions.
* `POST /api/v1/auth/reset-password` — `users:manage`. Super Admin resets user password; revokes user refresh tokens (`mustChangePassword` is NOT set).

### 7.2 Administrative Users & Roles (`/api/v1/users`, `/api/v1/roles`)
* `GET /api/v1/users` — `users:read`. List administrative staff accounts.
* `POST /api/v1/users` — `users:manage`. Create administrative staff account (`mustChangePassword` is always false; field is not accepted).
* `GET /api/v1/users/:id` — `users:read`. Get single user details.
* `PUT /api/v1/users/:id` — `users:manage`. Update user role or status (Cannot deactivate last Super Admin).
* `POST /api/v1/users/:id/unlock` — `users:manage`. Super Admin manually unlocks locked account.
* `GET /api/v1/roles` — `roles:read`. List roles and permission assignments.

### 7.3 Club Settings (`/api/v1/settings`)
* `GET /api/v1/settings` — `settings:read`. Fetch club configuration document.
* `PUT /api/v1/settings` — `settings:update`. Update club profile, branding, and contact details.

### 7.4 Member Management (`/api/v1/members`)
* `GET /api/v1/members` — `members:read`. List members (filterable by status, query, classification).
* `POST /api/v1/members` — `members:manage`. Register new member.
* `GET /api/v1/members/export` — `members:export`. Export member roster to CSV.
* `GET /api/v1/members/:id` — `members:read`. Get complete member profile.
* `PUT /api/v1/members/:id` — `members:manage`. Update member profile.
* `POST /api/v1/members/:id/deactivate` — `members:manage`. Soft-deactivate member with reason.
* `POST /api/v1/members/:id/reactivate` — `members:manage`. Reactivate deactivated member back to Active.

### 7.5 Subscriptions & Payments (`/api/v1/subscription-plans`, `/api/v1/subscriptions`, `/api/v1/payments`)
* `GET /api/v1/subscription-plans` — `subscriptions:read`. List subscription plans.
* `POST /api/v1/subscription-plans` — `subscriptions:manage`. Create subscription plan.
* `PUT /api/v1/subscription-plans/:id` — `subscriptions:manage`. Update subscription plan.
* `GET /api/v1/subscriptions` — `subscriptions:read`. List subscriptions (status derived on read).
* `POST /api/v1/subscriptions` — `subscriptions:manage`. Assign member to plan.
* `GET /api/v1/subscriptions/:id` — `subscriptions:read`. Get subscription details and payment history.
* `POST /api/v1/subscriptions/:id/payments` — `payments:create`. Record payment inside ACID transaction; auto-creates receipt and ledger entry.
* `GET /api/v1/payments/:id/receipt` — `payments:read`. Fetch printable receipt data.
* `POST /api/v1/payments/:id/reverse` — `payments:reverse`. Execute full payment reversal inside ACID transaction.

### 7.6 Financial Accounts Ledger (`/api/v1/accounts`)
* `GET /api/v1/accounts/transactions` — `accounts:read` (Project Manager scoped to project transactions). List ledger transactions.
* `POST /api/v1/accounts/transactions` — `accounts:manage` OR `project_expense_create`. Create transaction (Project Manager restricted to `Expense` with valid `projectId`).
* `GET /api/v1/accounts/transactions/:id` — `accounts:read` (Project Manager scoped to project transactions). Get transaction details.
* `PUT /api/v1/accounts/transactions/:id` — `accounts:manage`. Update manual transaction narration, category, links, and payee; amount and type strictly immutable.
* `POST /api/v1/accounts/transactions/:id/reverse` — `accounts:manage`. Reverse manual ledger entry; creates offsetting record with same type and category, positive amount, `isReversal: true`, and links copied.
* `GET /api/v1/accounts/summary` — `accounts:read`. Net totals: Total Income, Total Expenses, Net Balance, category breakdown, projectWise.
* `GET /api/v1/accounts/summary/project/:projectId` — `accounts:read` OR `project_expense_create`. Project-specific financial summary (income, expenses, net).
* `POST /api/v1/accounts/reconcile` — `accounts:manage`. Admin-only integrity check validating subscriptions against non-reversed payments.

### 7.7 Projects & Meetings (`/api/v1/projects`, `/api/v1/meetings`)
* `GET /api/v1/projects` — `projects:read`. List all projects (including drafts/unapproved).
* `POST /api/v1/projects` — `projects:create`. Create community project.
* `GET /api/v1/projects/:id` — `projects:read`. Get project details, budget, and expenses.
* `PUT /api/v1/projects/:id` — `projects:update`. Update project details / toggle `isApprovedForWebsite`.
* `DELETE /api/v1/projects/:id` — `projects:delete`. Soft delete project (`isDeleted = true`).
* `GET /api/v1/meetings` — `meetings:read`. List all meetings.
* `POST /api/v1/meetings` — `meetings:manage`. Create meeting record.
* `GET /api/v1/meetings/:id` — `meetings:read`. Get meeting details, attendance roster, and minutes.
* `PUT /api/v1/meetings/:id` — `meetings:manage`. Update meeting details / minutesOfMeeting / toggle `isApprovedForWebsite`.
* `POST /api/v1/meetings/:id/attendance` — `meetings:manage`. Record complete member attendance checklist (`{ attendance: [...] }`).
* `GET /api/v1/members/:id/attendance-summary` — `members:read` or `meetings:read`. Aggregate member attendance metrics across meetings.
* `DELETE /api/v1/meetings/:id` — `meetings:delete`. Soft delete meeting (`isDeleted = true`).

### 7.8 Dynamic Pages, News & Enquiries (`/api/v1/pages`, `/api/v1/news`, `/api/v1/enquiries`)
* `GET /api/v1/pages` — `pages:read`. List dynamic pages (filters: `status`, `search`; pagination: `page`, `limit`).
* `POST /api/v1/pages` — `pages:manage`. Create dynamic page (slug validated/generated; reserved slugs rejected; TipTap sanitized HTML).
* `GET /api/v1/pages/:id` — `pages:read`. Get dynamic page details by ID.
* `PUT /api/v1/pages/:id` — `pages:manage`. Update dynamic page content / status / metadata.
* `DELETE /api/v1/pages/:id` — `pages:manage`. Soft-delete dynamic page (sets `status = 'Archived'`).
* `GET /api/v1/news` — `news:read`. List news articles (filters: `status`, `category`, `tag`, `search`; pagination: `page`, `limit`).
* `POST /api/v1/news` — `news:manage`. Create news article (slug validated/generated; TipTap sanitized HTML; author attribution).
* `GET /api/v1/news/:id` — `news:read`. Get news article details by ID.
* `PUT /api/v1/news/:id` — `news:manage`. Update news article / status / metadata.
* `DELETE /api/v1/news/:id` — `news:manage`. Soft-delete news article (sets `status = 'Archived'`).
* `GET /api/v1/enquiries` — `enquiries:read`. List public inquiries (filters: `status`, `search`; pagination: `page`, `limit`).
* `GET /api/v1/enquiries/:id` — `enquiries:read`. Get single enquiry details with internal notes.
* `PATCH /api/v1/enquiries/:id/status` — `enquiries:manage`. Update enquiry workflow status and optionally append an internal note (author name resolved without email; notes are append-only).

### 7.9 File Uploads & Dashboard (`/api/v1/uploads`, `/api/v1/dashboard`)
* `POST /api/v1/uploads` — `uploads:create`. Multipart upload (5MB max; JPEG, PNG, WebP, PDF only; magic-number verification; saved under Cloudinary folder prefix).
* `GET /api/v1/dashboard/summary` — `dashboard:read`. Returns role-filtered metrics (financial figures omitted for Project Manager and Content Manager).

### 7.10 Public Website REST API (`/public`)
All public endpoints are unauthenticated, cached in-memory with instant invalidation on administrative writes, and strictly return whitelist projections:
* `GET /public/settings` — Public club contact details, branding, social links.
* `GET /public/members` — Approved member directory (`isApprovedForWebsite: true`, `status: 'Active'`).
* `GET /public/projects` — Approved projects (`isApprovedForWebsite: true`, `isDeleted: false`).
* `GET /public/projects/:id` — Approved project detail by ID (`isApprovedForWebsite: true`, `isDeleted: false`).
* `GET /public/meetings` — Approved meetings (`isApprovedForWebsite: true`, `isDeleted: false`).
* `GET /public/news` — Published news articles (`status: 'Published'`).
* `GET /public/news/:slug` — Single published news article by slug (`status: 'Published'`).
* `GET /public/pages/:slug` — Single published custom page by slug (`status: 'Published'`).
* `POST /public/enquiry` — Ingest public visitor contact inquiry (Rate limited: 5/15min per IP; honeypot protected).

---

## 8. Public Whitelist Projections

To guarantee zero private data leakage, the public API exposes only the whitelisted fields defined below. Fields outside these whitelists (including phone numbers, dates of birth, internal notes, bank accounts, and financial figures) are never returned.

1. **`GET /public/settings`**
   * Whitelist: `clubName`, `logoUrl`, `email`, `phone`, `address`, `contactPerson`, `officeInfo`, `websiteUrl`, `socialLinks`, `googleMapsUrl`.
2. **`GET /public/members`**
   * Filter: `{ isApprovedForWebsite: true, status: 'Active' }`.
   * Whitelist: `firstName`, `lastName`, `title`, `businessName`, `businessClassification`, `profilePhotoUrl`, `membershipType`, `joiningDate`, `customFields`.
3. **`GET /public/projects` & `GET /public/projects/:id`**
   * Filter: `{ isApprovedForWebsite: true, isDeleted: false }`.
   * Whitelist: `_id`, `title`, `category`, `description`, `startDate`, `endDate`, `startTime`, `endTime`, `venue`, `status`, `beneficiaryCount`, `manHours`, `sponsors`, `photos`, `documents`, `chairmanName`.
   * *Resolution Invariant:* `chairmanName` is resolved dynamically on the server from the `Member` record (`firstName` + ' ' + `lastName`). `chairmanId` is NEVER returned.
4. **`GET /public/meetings`**
   * Filter: `{ isApprovedForWebsite: true, isDeleted: false }`.
   * Whitelist: `_id`, `title`, `meetingType`, `meetingDate`, `startTime`, `endTime`, `venue`, `description`, `photos`, `documents`, `sponsors`, `specialGuests`.
   * *(Client confirmation pending on whether sponsors and specialGuests should be publicly displayed)*.
5. **`GET /public/news` & `GET /public/news/:slug`**
   * Filter: `{ status: 'Published' }`.
   * Whitelist: `title`, `slug`, `featuredImageUrl`, `body`, `authorName`, `publicationDate`, `category`, `tags`.
6. **`GET /public/pages/:slug`**
   * Filter: `{ status: 'Published' }`.
   * Whitelist: `title`, `slug`, `content`, `photos`, `buttons`, `metaTitle`, `metaDescription`.
7. **`POST /public/enquiry`**
   * Request Payload: `name`, `email`, `phone`, `subject`, `message`, `website_hp` (honeypot).
   * Response: `{ success: true, message: "Enquiry submitted successfully." }`.

---

## 9. Non-Functional Requirements (NFRs)

### 9.1 Performance
* Public API Read Latency: P95 < 250 ms for cached endpoints under 50 concurrent requests.
* Administrative Query Latency: P95 < 500 ms for filtered table searches under normal operational load.
* Receipt & Voucher Generation: ACID transaction round-trip < 1,000 ms.

### 9.2 Security & Compliance
* **OWASP Top 10 Protections:** Enforced via Helmet security headers, CORS origin verification with credentials, strict input validation via Zod, and NoSQL injection mitigation via `express-mongo-sanitize`.
* **HTML Sanitization:** Server-side sanitization using `sanitize-html` before saving and before delivering TipTap rich-text content. Strip all `<script>`, `<iframe>`, object, style, and inline event handlers (`onclick`, etc.). Restrict `img` sources to Cloudinary domains; restrict link protocols to `http`, `https`, `mailto`.
* **Upload Safety:** Verify MIME type and magic-number bytes using `file-type`. Strictly reject non-whitelisted binary streams.

### 9.3 Availability & Reliability
* **Database Resilience:** MongoDB Atlas M10+ replica set cluster providing automated failover and ACID multi-document transaction support.
* **Single API Instance Runtime:** Phase 1 operates as a single Node.js API instance, ensuring in-memory caches and atomic operations remain synchronized without multi-instance concurrency drift.

### 9.4 Maintainability
* **Architecture Boundary:** Strict separation of controllers, services, repositories, and models. Zero direct model imports in controllers, enforced by ESLint.

---

## 10. User Interface Screens

### 10.1 Admin Portal Screens (`/admin`)
1. **Login & Unlock (`/admin/login`):** Email and password inputs, progressive delay feedback, lockout warning, and Super Admin unlock workflow.
2. **Dashboard (`/admin/dashboard`):** Role-gated summary metrics. Total active members, overdue dues, upcoming projects/meetings. Financial summary cards (Total Income, Total Expenses, Net Balance) visible only to authorized roles.
3. **Member Management (`/admin/members`):** Searchable, filterable member roster. Detail drawer, add/edit member modal, photo uploader, custom fields editor, deactivation modal, and CSV export.
4. **Subscriptions & Dues (`/admin/subscriptions`):** Plan management, member assignment, dues tracking with dynamic status badges (`Active`, `Partial`, `Pending`, `Expired`, `Inactive`), and overdue indicators.
5. **Payment Recording & Receipts (`/admin/payments`):** Modal to record payment with real-time balance validation, printable receipt view (`REC-{yearLabel}-{00001}`), and full reversal trigger with mandatory reason.
6. **Financial Ledger (`/admin/accounts`):** General ledger view with transaction filters, income/expense creation modal, project expense linking, and reversal indicators.
7. **Projects Hub (`/admin/projects`):** Project list, create/edit modal with chairman selector, volunteer hour and beneficiary logging, expense breakdown, photo uploader, and website approval toggle.
8. **Meeting Records (`/admin/meetings`):** Meeting schedule list, attendance check-off table, TipTap minutes editor, and website approval toggle.
9. **Content Studio (`/admin/pages`, `/admin/news`):** TipTap rich-text authoring suite for dynamic CMS pages and news articles with status toggles (`Draft`, `Published`, `Archived`).
10. **Enquiries Inbox (`/admin/enquiries`):** Triage table for website inquiries with status updates and administrative notes.
11. **Club Settings (`/admin/settings`):** Form for club identity, branding logo, contact info, office info, and social links.
12. **User & Role Administration (`/admin/users`):** User account list, role assignment dropdown, manual password reset modal, and Super Admin account unlock button.

### 10.2 Public Website Screens (`/website`)
1. **Home (`/`):** Hero banner, club overview, key impact statistics (beneficiaries, projects), featured civic initiatives, and latest news.
2. **About Us (`/about`):** Club history, leadership board, office location, and Google Maps embed.
3. **Member Directory (`/members`):** Searchable grid of approved members showing name, classification, and photo.
4. **Projects Portfolio (`/projects`, `/projects/:id`):** Filterable showcase of ongoing and completed civic initiatives with resolved `chairmanName`, impact badges, and photo galleries.
5. **Meetings Schedule (`/meetings`):** Calendar of upcoming and past club meetings.
6. **News & Announcements (`/news`, `/news/:slug`):** Blog layout of published club articles.
7. **Custom Dynamic Pages (`/pages/:slug`):** Clean layout rendering sanitized TipTap content and media galleries.
8. **Contact Us (`/contact`):** Club contact information and public enquiry form with honeypot protection.

---

## 11. State Handling: Loading, Empty & Error States

| Interface Surface | Loading State | Empty State | Error State |
| :--- | :--- | :--- | :--- |
| **Admin Tables** | Skeleton row loaders with animated shimmer | "No records found matching your filters" with a "Clear Filters" or "Add New" button | Error banner with reload action and error code envelope |
| **Payment Modal** | Button spinner during transaction commit | N/A | Inline red alert: `OVERPAYMENT` with maximum allowable balance |
| **Public Directory** | Card grid skeletons | "No public members currently listed" | Friendly error message prompting visitor to refresh |
| **Public Projects** | Project card placeholders | "No civic projects currently scheduled" | "Unable to load projects at this time" |
| **Enquiry Form** | Submit button disabled with spinner | Form fields cleared upon successful submit | "Submission failed. Please check your inputs and try again" |

---

## 12. Acceptance Checklist

- [ ] **Zero Double-Entry Verification:** Setting `isApprovedForWebsite = true` on a project or meeting immediately exposes it on `/public/projects` or `/public/meetings` upon page refresh via write-invalidation.
- [ ] **Strict Atomic Overpayment Guard:** Attempting to record a payment exceeding `amountPayable - amountPaid` is atomically rejected with HTTP 422 `OVERPAYMENT`. Payments $\le 0$ are rejected.
- [ ] **Transaction Atomicity:** Simulating a database failure during payment recording results in zero ledger entries, zero receipt counter increments, and zero changes to `amountPaid`.
- [ ] **Immutable Accounting Invariant:** Existing `Payment` and auto-generated `AccountTransaction` records cannot be updated or deleted via any API route.
- [ ] **Reversal Integrity:** Payment reversal creates a `PaymentReversal` with voucher `REV-{yearLabel}-{00001}`, decrements `amountPaid`, posts an offsetting ledger entry (`isReversal: true`, positive paise), and correctly nets out in dashboard Total Income.
- [ ] **Subscription Status Precedence:** Inactive evaluated first, Expired evaluated second (when balance > 0), Active evaluated third (balance <= 0, even past endDate), Partial fourth, Pending fifth.
- [ ] **Public Data Leakage Audit:** Public endpoints return only whitelisted fields. Zero member phone numbers, dates of birth, internal notes, or financial amounts appear in public responses. `chairmanName` is resolved on the server.
- [ ] **Security & Lockout:** 5 consecutive failed logins lock an account for 15 minutes. Super Admin can unlock via `/api/v1/users/:id/unlock`. Mandatory password change enforced when `mustChangePassword = true`.
- [ ] **Last Super Admin Protection:** Deactivating or demoting the last active Super Admin returns HTTP 422 `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN`.
- [ ] **HTML Sanitization:** Submitting `<script>` or unsafe iframe/handler tags in TipTap content results in clean, sanitized HTML on the server.

---

## 13. Project Outcome & Assumptions

### 13.1 Outcome
A fully unified digital platform replacing disconnected spreadsheets, paper receipts, and unmaintained static sites. Centralizes club governance, ensures financial accountability, and keeps the public informed in real time.

### 13.2 Core Assumptions
1. Single service club deployment with dedicated database (no multi-tenancy or `clubId`).
2. Single API instance deployment in Phase 1 (in-memory caching and lockouts are valid).
3. Client uses calendar year (January 1) for receipt numbering until confirmation on Question 7.

---

## 14. Open Client Questions

### 14.1 Blocking Questions (Required Before Phase 1 Build Starts)
1. **Single vs. Multi-Club:** Confirm single-club deployment is acceptable for initial rollout (Assumption: Yes, single club).
2. **Payment Processing:** Confirm payments are recorded manually by administrators and no online payment gateway (e.g. Razorpay/Stripe) is required in Phase 1 (Assumption: Admin-recorded only).
3. **Public Website Delivery:** Confirm public website is built by us as a separate React SPA consuming the public REST API (Assumption: Yes).
4. **Hosting Topology & Domain [CONFIRMED]:** Frontends on Vercel (`admin` and `website`), Backend on Render (single web service instance), MongoDB Atlas, Cloudinary. Vercel rewrites `/api/*` to Render so refresh cookies stay same-origin (`SameSite=Strict`, no `Domain` attribute). Express sets `trust proxy` to 2. Render health check at `/api/v1/health`.
5. **Member Profile Fields:** Confirm whether custom fields should remain simple key-value pairs or require a dynamic form builder (Assumption: Simple key-value pairs).
6. **Requirements Document Sections 8–12:** The source PDF skips from Section 7 to Section 13. Confirm whether sections 8 through 12 contain additional specifications (NFRs, deployment requirements).
7. **Fiscal Year Definition:** Confirm whether the club's financial year begins on April 1 (standard Indian fiscal year), July 1 (Rotary international year), or January 1 (calendar year) for receipt numbering `REC-{yearLabel}-{00001}` (Assumption: January 1 calendar year).
8. **Member Email Mandate & Uniqueness:** Confirm whether member email is mandatory and unique, or optional to accommodate non-digital members (Assumption: Optional but unique when provided via sparse index).

### 14.2 Non-Blocking Questions (Required Before Phase 2)
1. **Email Service Provider:** Preferred transactional email provider (SendGrid, Mailgun, Amazon SES).
2. **Social Media Platforms:** Which specific platforms (Facebook, Instagram, LinkedIn) should be integrated for automated publishing.
3. **Public Display of Meeting Guests/Sponsors:** Confirm whether meeting sponsors and special guests should be displayed publicly on the website.
