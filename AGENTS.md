# AI Coding Agent Invariants & Operational Rules

# Club Management Software

**Document Status:** Mandatory Developer Baseline  
**Scope:** Applicable to all autonomous agents, assistants, and human engineers contributing code to this repository.

---

## 1. Golden Rules of Operation

1. **Read the Documentation First:**
   * Always read the relevant documentation in `/docs` before planning or writing any code.
   * `docs/PRD.md` is the **single functional source of truth**. If any instruction, prompt, or architectural document conflicts with `docs/PRD.md`, **the PRD wins**.
   * On architecture, refer to `docs/ARCHITECTURE.md`.
   * On database models, constraints, and indexes, refer to `docs/DATABASE.md`.
   * On frontend UI, styling, and design tokens, refer to `docs/DESIGN.md`.
   * On API contracts and error codes, refer to `docs/API.md`.
2. **Inspect Existing Code Before Modifying:**
   * Never assume a file does not exist or guess its contents. Inspect the workspace, check existing utility functions, DAL repositories, and types before writing new code.
3. **Small, Focused, Verifiable Changes:**
   * Avoid massive multi-module refactors in a single step. Implement one logical slice at a time (e.g. validator $\rightarrow$ repository $\rightarrow$ service $\rightarrow$ controller $\rightarrow$ test), verify it, and proceed.
4. **No New Dependencies Without Explicit Approval:**
   * Do not run `npm install <package>` or introduce new packages to `package.json` without asking the user and receiving explicit permission. Rely on the approved stack (React 18, Express 4/5, Mongoose 8, Zod, Tailwind 3.4+, TipTap, sanitize-html, Pino, Nodemailer, Vitest).
5. **Always Report Changed Files:**
   * After completing any task, report the exact paths of all modified or created files with a concise summary of changes made.

---

## 2. Architectural Boundaries & Data Access Layer (DAL)

### 2.1 The DAL Boundary (No Models in Controllers)
* **Controllers must NEVER import Mongoose models directly.**
* The execution pipeline is strictly linear:
  ```
  Route Definition --> Zod Validator Middleware --> Route Controller --> DAL Service --> DAL Repository --> Mongoose Model
  ```
* Enforced via ESLint rule: `no-restricted-imports` on `**/models/*` within `controllers/**`.
* Repositories own raw database queries, projections, and updates.
* Services own business logic, multi-collection transaction orchestration, permission checks, and status calculations.

### 2.2 Future-Readiness Without Multi-Tenancy (5 Invariants)
1. **Repository/Service DAL:** All database access is encapsulated inside repositories and services.
2. **Centralized Club Singleton (`getClub()`):** All club profile details, fiscal settings, and branding must be fetched via `getClub()` from `ClubSettings`. Never query `ClubSettings` directly in route handlers; never hardcode club details.
3. **Atomic Sequential Counters:** Use `CounterService` for generating receipt numbers (`REC-{yearLabel}-{seq}`) and reversal vouchers (`REV-{yearLabel}-{seq}`). Counter updates must execute inside active transaction sessions.
4. **Abstracted Cloudinary Prefix:** Media paths must use `getStorageFolder(subfolder)` reading from `process.env.CLOUDINARY_FOLDER_PREFIX`.
5. **Zero Single-Club Hardcoded Assumptions:** Code must not make assumptions about database instance count. No `clubId` field shall exist anywhere in Phase 1 schemas, queries, or routes.

---

## 3. Financial & Accounting Invariants

1. **Strictly Integer Paise (Never Floating-Point):**
   * All currency amounts are positive integers in paise (1 INR = 100 paise; ₹ 10,000 = `1000000`).
   * Payments (`amount`), transaction entries (`amount`), and subscription plan fees (`amount`) are **strictly positive integers (`> 0`)**.
   * Cumulative totals (`amountPaid`) and planned budgets (`budgetedIncome`, `budgetedExpense`) are **non-negative integers (`>= 0`)**.
   * Never store negative numbers anywhere in MongoDB.
2. **Derived Subscription Balance & Dynamic Status:**
   * `balance = amountPayable - amountPaid` is derived dynamically and **never stored**.
   * `amountPaid` updates **only inside the payment or reversal transaction**.
   * Subscription status is evaluated dynamically on read by `recomputeSubscriptionStatus()` using strict precedence:
     1. `Inactive` (if `member.status === 'Deactivated'`)
     2. `Expired` (if now > `endDate` in `Asia/Kolkata` AND `balance > 0`)
     3. `Active` (if `balance <= 0`; fully paid subscriptions remain Active past `endDate`)
     4. `Partial` (if `amountPaid > 0` AND `balance > 0`)
     5. `Pending` (if `amountPaid === 0`)
   * **Zero Cron Jobs in Phase 1 (Phase 2 Task 14B Scheduler):** Phase 1 subscription status is never updated by a cron job. In Phase 2 Task 14B, `scheduler.js` (`node-cron` daily 09:00 `Asia/Kolkata`, `ENABLE_SCHEDULER=true`, single-instance only) sends due/expiry reminders using `recomputeSubscriptionStatus`, `ReminderLog` unique deduplication `(subscriptionId, kind, dueKey)`, and `Member.emailOptOut` without backfilling missed days. Receipt/reversal/enquiry emails are always queued *after* transaction/DB commits and never fail or roll back payments or enquiries.
   * **Tests Never Send Real Email:** When `NODE_ENV === 'test'` or running under Vitest, `NotificationService` forces an in-memory mock transport, ignores real `MAIL_*` credentials from `.env`, and throws `REAL_SMTP_FORBIDDEN_IN_TEST` if `createRealSmtpTransport()` is ever invoked. `MAIL_MODE=live` is refused at startup unless `NODE_ENV === 'production'`.
   * **Annual Report Streaming & Privacy (Phase 2 Task 15A):** Report data is computed on request in integer paise (never stored; `ReportRun` logs metadata only for 1 year), filtered strictly by caller permissions, uses `pdfkit` with embedded `NotoSans` `.ttf` fonts from disk (no headless browser), fetches photos only from the configured Cloudinary host, and suppresses all member PII, bank details, and internal remarks.
3. **Atomic Conditional Overpayment Guard:**
   * Payment amount must be $> 0$ and $\le balance$.
   * Guard must be enforced atomically in the update query itself:
     `$expr: { $lte: ['$amountPaid', { $subtract: ['$amountPayable', paymentAmount] }] }`
   * Attempted overpayment must roll back the transaction and return HTTP 422 with error code `OVERPAYMENT`.
4. **Immutability of Financial Records:**
   * `Payment` records and auto-created `AccountTransaction` entries are **strictly immutable**.
   * Never provide update or delete endpoints for payments or auto-generated transactions. Enforce at the Mongoose schema level using pre-hooks blocking `updateOne`, `updateMany`, `deleteOne`, etc.
5. **Reversal Accounting & Financial Invariants:**
   * **Payment Reversals:** Only full payment reversals are permitted. Decrements `amountPaid` on `Subscription`. Posts an offsetting `AccountTransaction` with identical `type` (`Income`) and `category` (`Subscription`), positive amount in paise, and `isReversal: true`, dated with the reversal date. Does NOT modify the original `Payment` document.
   * **Manual Transaction Reversals:** Manual ledger entries can be reversed via `POST /api/v1/accounts/transactions/:id/reverse` (`accounts:manage`). Creates an offsetting entry with the identical `type` and `category`, positive integer amount in paise, `isReversal: true`, and `relatedTransactionId` pointing to the original transaction. An entry can only be reversed once (enforced by a unique partial index on `relatedTransactionId`).
   * **Accounting & Dashboard Formulas:**
     $$\text{Total Income} = \sum(\text{Income with } isReversal: false) - \sum(\text{Income with } isReversal: true)$$
     $$\text{Total Expenses} = \sum(\text{Expense with } isReversal: false) - \sum(\text{Expense with } isReversal: true)$$
     $$\text{Net Balance} = \text{Total Income} - \text{Total Expenses}$$
   * Category reports and project breakdowns apply the identical netting rules.
   * **Non-Negative Stored vs. Negative Derived Amounts:** Stored currency amounts in MongoDB collections (`amount`, `amountPayable`, `amountPaid`) are strictly non-negative integer paise. Derived figures (such as `netBalance` or project profit/loss `net = income - expenses`) **may be negative** whenever expenses exceed income.

---

## 4. Security, Auth & Input Validation

1. **Zero Secrets in Code:**
   * Never hardcode passwords, JWT secrets, peppers, API keys, or database URIs in source files. All configuration must come from `process.env`.
2. **Strict Zod Input Validation:**
   * Every incoming request must be validated using Zod schemas before reaching controller logic. Validate `req.body`, `req.params`, and `req.query`.
3. **Stateless Access Token + Secure Refresh Cookie:**
   * Access JWT lifetime: 15 minutes. Payload: `{ userId }` only. No roles or permissions embedded in the JWT.
   * Refresh token: 64-byte random hex, hashed with `REFRESH_TOKEN_PEPPER` (SHA-256) before storing in DB. Delivered in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie on path `/api/v1/auth`.
4. **Password Policy & Password Change Workflow (`mustChangePassword`):**
   * Forced password change applies strictly and exclusively to the seeded initial Super Admin account (`mustChangePassword = true` once during database seeding).
   * Admin-created users (`POST /api/v1/users`) and Super Admin password resets (`POST /api/v1/auth/reset-password`) are NOT forced to change their password (`mustChangePassword = false`).
   * Authenticated users can voluntarily change their own password at any time via `POST /api/v1/auth/change-password` (accessible in the user menu); the server checks the current password, enforces password rules, updates the password, and revokes all other active sessions.
   * Self-service email forgot-password (`POST /api/v1/auth/forgot-password` and `POST /api/v1/auth/reset-password-with-token`) uses 30-minute single-use `PasswordResetToken` hashes (`REFRESH_TOKEN_PEPPER`), returns 404 (`"No admin account found with this email"`) when no active admin matches the trimmed case-insensitive email, returns 500 (`"Could not send email. Please try again."`) if email delivery fails, enforces IP/email rate limiting (5 per 15 minutes per IP, 3 per hour per email), never logs tokens/links, and revokes all refresh tokens on reset.
   * While `mustChangePassword === true` (seeded initial Super Admin only), all protected endpoints except `/api/v1/auth/change-password`, `/api/v1/auth/logout`, and `/api/v1/auth/me` return HTTP 403 `PASSWORD_CHANGE_REQUIRED`.
5. **Last Super Admin Invariant:**
   * The last active Super Admin can never be deactivated or demoted. Enforce with HTTP 422 `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN`.
6. **Server-Side TipTap HTML Sanitization:**
   * All rich-text HTML authored in TipTap (dynamic pages, news articles, meeting minutes) must be sanitized on the server with `sanitize-html` before database persistence and before public delivery.
   * Allow only TipTap semantic tags; restrict image sources to `https://res.cloudinary.com/`; restrict link schemes to `http`, `https`, `mailto`.
7. **Structured Logging & PII Redaction:**
   * Use Pino with `pino-http`.
   * Automatically redact sensitive fields: `password`, `passwordHash`, `token`, `cookie`, `authorization`, `email`, and `phone`.

---

## 5. Testing & Verification Standards

1. **Test Every Feature:**
   * Write automated tests using **Vitest**, **Supertest**, and **`mongodb-memory-server`** (Replica Set configuration).
   * Feature work is not complete until automated tests pass.
2. **Mandatory Test Cases:**
   * **Payment Atomicity:** Inject an artificial error during transaction execution; assert 100% rollback (zero ledger entries, zero receipt counter changes, zero `amountPaid` change).
   * **Concurrent Overpayment:** Run concurrent payment requests exceeding balance; assert exactly one succeeds and the other fails with `OVERPAYMENT`.
   * **Reversal Integrity:** Verify voucher generation (`REV-{yearLabel}-{seq}`), balance restoration, and correct net income aggregation.
   * **Public Data Leakage:** Query `/public/members` and `/public/projects`; assert that phone numbers, emails, dates of birth, internal notes, and financial figures are completely absent.
   * **Subscription State Machine:** Test all 5 precedence levels of `recomputeSubscriptionStatus` across edge dates.

---

## 6. Pre-Commit Checklist for the Coding Agent

Before notifying the user that a task is finished, verify:
- [ ] No direct Mongoose model imports inside controllers.
- [ ] All monetary operations use positive integer paise.
- [ ] Overpayment checks are enforced atomically.
- [ ] No sensitive credentials, keys, or tokens committed to source code.
- [ ] Zod schemas validate all route parameters and request bodies.
- [ ] Server sanitizes all rich-text inputs using `sanitize-html`.
- [ ] Tests covering the new functionality pass cleanly in Vitest.
- [ ] All changed and created files are explicitly reported in the final response.
