# System Architecture & Technical Design

# Club Management Software

**On any conflict, PRD.md wins.**

---

## 1. Architectural Principles & System Design

The architecture of the **Club Management Software** is governed by five core principles:
1. **Single Source of Truth (Zero Double-Entry):** Operational data entered once in the Admin Portal automatically feeds the public website through a decoupled REST API with cache invalidation on write (see PRD section 1.2 and 4.13).
2. **Financial Immutability & Atomicity:** Monetary state transitions execute strictly within database-level multi-document ACID transactions using conditional updates, ensuring zero double-counting, zero sequence gaps, and impossible overpayments (see PRD section 4.2 and 4.6).
3. **Decoupled Future-Ready DAL:** Single-club simplicity today without a costly multi-club rewrite tomorrow. Enforced by isolating all data interactions behind a Data Access Layer (DAL) consisting of repositories and services, with zero Mongoose imports permitted in route controllers.
4. **Strict Security Boundaries:** Stateless short-lived JWTs paired with secure HttpOnly refresh cookies via Vercel reverse proxy rewrites ensuring true same-origin cookie delivery (`SameSite=Strict`, no `Domain` attribute); defense-in-depth via combined account/IP progressive lockout, rate limiting, and server-side TipTap HTML sanitization.
5. **High-Performance Read Surface:** Public read operations target P95 < 250 ms via aggressive in-memory caching and strict whitelist projections, ensuring no internal financial figures or private PII can leak (see PRD section 8 and 9.1).

---

## 2. Technology Stack & Versions

| Layer | Technology | Version | Architectural Rationale |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | `22.x LTS` | Native support for modern ECMAScript, native fetch, high-performance V8 engine, and long-term security maintenance. |
| **Web Server** | Express.js | `4.19+` | Battle-tested, minimalist HTTP pipeline with rich middleware ecosystem (Helmet, CORS, rate limiting). |
| **Database** | MongoDB Atlas | `7.0+` (M10+) | Hosted replica set providing distributed multi-document ACID transactions, flexible document structures, and PITR backups. |
| **ODM Layer** | Mongoose | `8.x` | Strongly typed ODM providing schema validation, query middleware, and connection pooling. |
| **Validation** | Zod | `3.23+` | Strict schema validation with static TypeScript-like inference for incoming request bodies, params, and queries. |
| **Frontend Framework** | React | `18.3+` | Component-driven declarative UI with concurrent rendering and broad library ecosystem. |
| **Build Tooling** | Vite | `5.x / 6.x` | Instant Hot Module Replacement (HMR) and optimized Rollup production builds for both SPAs. |
| **CSS Engine** | Tailwind CSS | `3.4+` | Utility-first styling enabling atomic, highly maintainable design systems across admin and public apps. |
| **Rich Text Engine** | TipTap | `2.x` | Headless, modern prose editor producing clean, predictable semantic HTML. |
| **HTML Sanitizer** | sanitize-html | `2.13+` | Strict server-side HTML whitelist filter stripping XSS vectors, scripts, and unsafe protocols. |
| **Media Storage** | Cloudinary SDK | `1.41+` | Cloud-hosted CDN media transformation and storage with prefix namespacing. |
| **Logging** | Pino & pino-http | `9.x` | High-performance asynchronous structured JSON logger with field-level PII redaction. |
| **Testing** | Vitest + Supertest | `1.5+` | Ultra-fast unit/integration runner paired with `mongodb-memory-server` for ACID transaction tests. |

---

## 3. Monorepo Structure & Two-SPA Rationale

The project is structured as an **npm workspaces monorepo** containing one backend API server and two completely decoupled client applications.

```
club-management-software/
├── package.json                    # Monorepo root scripts & workspace config
├── .eslintrc.json                  # Root linting rules (enforces DAL boundary)
├── .gitignore
├── docs/                           # Documentation & Specifications
│   ├── PRD.md                      # Single source of truth for business requirements
│   ├── ARCHITECTURE.md             # Component design, flows, and technical invariants
│   ├── DATABASE.md                 # Full database schemas, constraints, and indexes
│   ├── API.md                      # Complete REST API contracts
│   └── DESIGN.md                   # UI tokens, components, and layout specs
├── client/                         # FRONTEND APPLICATIONS
│   ├── admin/                      # Private Administrative Portal (Vite + React)
│   │   ├── package.json
│   │   ├── vite.config.js
│   │   ├── tailwind.config.js
│   │   └── src/
│   │       ├── components/         # Reusable UI (buttons, tables, modals, drawer)
│   │       ├── context/            # AuthContext, ToastContext
│   │       ├── pages/              # Admin portal views (Dashboard, Members, etc.)
│   │       └── services/           # Axios/Fetch client with token refresh interceptor
│   └── website/                    # Public Club Website (Vite + React)
│       ├── package.json
│       ├── vite.config.js
│       ├── tailwind.config.js
│       └── src/
│           ├── components/         # Public layout, navbar, footer, cards
│           ├── pages/              # Public views (Home, Projects, Directory, etc.)
│           └── services/           # Read-only public API client
└── server/                         # BACKEND REST API (Node.js + Express + Mongoose)
    ├── package.json
    ├── .env.example
    ├── server.js                   # Application entrypoint & graceful shutdown
    ├── src/
    │   ├── app.js                  # Express app initialization & middleware stack
    │   ├── config/                 # Environment variables, database, Cloudinary
    │   ├── controllers/            # Request handlers (invoke DAL services ONLY)
    │   ├── dal/
    │   │   ├── repositories/       # Direct Mongoose queries & atomic operations
    │   │   └── services/           # Business logic, transactions, status derivation
    │   ├── middleware/             # Auth, RBAC, lockout, error handler, sanitizer
    │   ├── models/                 # Mongoose schemas (DATABASE.md source)
    │   ├── routes/                 # Express route definitions
    │   ├── validators/             # Zod input validation schemas
    │   └── utils/                  # Logger, counter helper, sanitization config
    ├── scripts/
    │   ├── seed.js                 # Idempotent seed (roles, settings, Super Admin)
    │   ├── reset-admin.js          # CLI emergency admin lockout clearance
    │   └── dev-memory-server.js    # In-memory dev environment runner
    └── tests/                      # Integration & unit test suites
```

### Why Two Separate SPAs?
1. **Security Isolation:** The public website contains zero administrative code, bundle artifacts, or private API contract definitions. This eliminates the risk of sensitive internal logic leaking into public browser bundles.
2. **Distinct Lifecycle & Phasing:** The public website is slated for redesign, custom domain configuration, and styling polish in Phase 2. Separating it ensures frontend marketing iterations cannot destabilize critical administrative workflows.
3. **Independent Deployment:** The public website can be hosted on a global static CDN (e.g., Cloudflare Pages / Vercel) while the admin portal is hosted under a protected corporate subdomain or behind an administrative VPN.
4. **Performance & Bundle Size:** The public bundle remains lightweight (< 150 KB gzip) without the overhead of administrative table engines, TipTap authoring suites, or chart libraries.

---

## 4. Single-Club Future-Readiness & DAL Architecture

To honor the single-club project scope while preventing a rewrite when converting to multi-tenancy in a future project, five architectural rules are enforced:

### Rule 1: Data Access Layer (DAL) Boundary
Route controllers are forbidden from importing Mongoose models directly. All database access must pass through repositories and services:
```
[Route] --> [Zod Validator] --> [Controller] --> [DAL Service] --> [DAL Repository] --> [Mongoose Model]
```
Enforced via ESLint in `.eslintrc.json`:
```json
{
  "rules": {
    "no-restricted-imports": [
      "error",
      {
        "patterns": [
          {
            "group": ["**/models/*"],
            "message": "Direct model imports in controllers are forbidden. Access data via the DAL (services/repositories)."
          }
        ]
      }
    ]
  }
}
```

### Rule 2: Centralized Club Metadata (`getClub()`)
Club identity and configuration are retrieved exclusively through a single service function `getClub()` reading from `ClubSettings`. Club metadata must never be hardcoded in route handlers or business logic:
```javascript
// server/src/dal/services/clubService.js
let cachedClub = null;
let cacheExpiry = 0;

export const getClub = async () => {
  const now = Date.now();
  if (cachedClub && now < cacheExpiry) return cachedClub;
  cachedClub = await ClubSettingsRepository.findSingleton();
  cacheExpiry = now + 60000; // 60s TTL
  return cachedClub;
};

export const invalidateClubCache = () => {
  cachedClub = null;
  cacheExpiry = 0;
};
```

### Rule 3: Atomic Counter Service
Receipts and reversal vouchers are sequenced using atomic `$inc` updates on the `Counter` collection inside active transaction sessions. The year label dynamically reflects `getClub().fiscalYearStartMonth`:
```javascript
// server/src/dal/services/counterService.js
export const generateReceiptNumber = async (session) => {
  const club = await getClub();
  const yearLabel = calculateFiscalYearLabel(new Date(), club.fiscalYearStartMonth);
  const counterId = `receipt_${yearLabel}`;
  const counter = await CounterRepository.increment(counterId, session);
  return `REC-${yearLabel}-${String(counter.seq).padStart(5, '0')}`;
};

export const generateReversalVoucherNumber = async (session) => {
  const club = await getClub();
  const yearLabel = calculateFiscalYearLabel(new Date(), club.fiscalYearStartMonth);
  const counterId = `voucher_${yearLabel}`;
  const counter = await CounterRepository.increment(counterId, session);
  return `REV-${yearLabel}-${String(counter.seq).padStart(5, '0')}`;
};
```

### Rule 4: Dynamic Cloudinary Storage Prefix
Cloudinary upload directories are obtained from an environment-configurable helper, isolating media assets without single-club path assumptions:
```javascript
// server/src/config/cloudinary.js
export const getStorageFolder = (subfolder) => {
  const prefix = process.env.CLOUDINARY_FOLDER_PREFIX || 'club_mgmt_dev';
  return `${prefix}/${subfolder}`;
};
```

### Rule 5: Zero Single-Club Assumptions
No hardcoded single-club IDs or assumptions exist in business logic. No `clubId` field is present in Phase 1 schemas.

---

## 5. ACID Transaction Flows & Sequence Diagrams

All multi-document financial mutations execute within a MongoDB replica set transaction managed by `session.withTransaction()`.

### 5.1 Subscription Payment Flow (With Conditional Overpayment Guard)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Accounts Manager
    participant Ctrl as PaymentController
    participant Service as SubscriptionService
    participant DAL as Mongoose DAL
    participant Mongo as MongoDB Atlas Replica Set

    Admin->>Ctrl: POST /api/v1/subscriptions/:id/payments { amount, paymentMode }
    Ctrl->>Service: recordPayment(subscriptionId, amount, paymentMode, userId)
    Service->>Mongo: session = client.startSession()
    Service->>Mongo: session.withTransaction()
    
    activate Mongo
    Note over Service,Mongo: 1. Conditional Atomic Balance Check & Lock
    Service->>DAL: SubscriptionModel.findOne({ _id: subscriptionId }).session(session)
    DAL-->>Service: Subscription Doc (amountPayable, amountPaid)
    
    Service->>Service: Overpayment Guard Check:<br/>Assert (amountPayable - amountPaid) >= amount<br/>If amount > balance, ABORT (HTTP 422 OVERPAYMENT)
    
    Note over Service,Mongo: 2. Atomic Counter Increment
    Service->>DAL: CounterService.generateReceiptNumber(session)
    DAL->>Mongo: Counter.findOneAndUpdate({ _id: 'receipt_2026' }, { $inc: { seq: 1 } }, { session, upsert: true, new: true })
    Mongo-->>DAL: Returns seq (e.g. 42 -> REC-2026-00042)
    
    Note over Service,Mongo: 3. Create Immutable Payment Record
    Service->>DAL: PaymentModel.create([{ subscriptionId, receiptNumber, amount, paymentMode, receivedBy: userId }], { session })
    DAL->>Mongo: Insert Payment Document
    
    Note over Service,Mongo: 4. Synchronize General Ledger (Income)
    Service->>DAL: AccountTransactionModel.create([{ type: 'Income', category: 'Subscription', amount, isReversal: false, relatedPaymentId }], { session })
    DAL->>Mongo: Insert AccountTransaction Document
    
    Note over Service,Mongo: 5. Conditional Increment on Subscription
    Service->>DAL: SubscriptionModel.findOneAndUpdate({ _id: subscriptionId, $expr: { $lte: ['$amountPaid', { $subtract: ['$amountPayable', amount] }] } }, { $inc: { amountPaid: amount } }, { session, new: true })
    DAL->>Mongo: Atomic $inc on amountPaid
    
    Mongo-->>Service: Transaction Committed
    deactivate Mongo
    
    Service->>Service: Invalidate Public Caches & Recompute Status
    Service-->>Ctrl: Payment Successful + Receipt Details
    Ctrl-->>Admin: HTTP 201 Created (REC-2026-00042)
```

### 5.2 Payment Reversal Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Accounts Manager
    participant Ctrl as PaymentController
    participant Service as ReversalService
    participant DAL as Mongoose DAL
    participant Mongo as MongoDB Atlas Replica Set

    Admin->>Ctrl: POST /api/v1/payments/:id/reverse { reason }
    Ctrl->>Service: reversePayment(paymentId, reason, userId)
    Service->>Mongo: session = client.startSession()
    Service->>Mongo: session.withTransaction()
    
    activate Mongo
    Note over Service,Mongo: 1. Verify Payment & Uniqueness
    Service->>DAL: PaymentModel.findById(paymentId).session(session)
    DAL-->>Service: Payment Doc (Original Payment is NEVER modified or deleted)
    
    Service->>DAL: PaymentReversalModel.findOne({ originalPaymentId: paymentId }).session(session)
    DAL-->>Service: null (Assert no prior reversal exists)
    
    Note over Service,Mongo: 2. Atomic Reversal Voucher Counter
    Service->>DAL: CounterService.generateReversalVoucherNumber(session)
    DAL->>Mongo: Counter.findOneAndUpdate({ _id: 'voucher_2026' }, { $inc: { seq: 1 } }, { session, upsert: true, new: true })
    Mongo-->>DAL: Returns seq (e.g. 15 -> REV-2026-00015)
    
    Note over Service,Mongo: 3. Create Reversal Record
    Service->>DAL: PaymentReversalModel.create([{ originalPaymentId: paymentId, reversalVoucherNumber: 'REV-2026-00015', amount: payment.amount, reason, authorizedBy: userId }], { session })
    DAL->>Mongo: Insert PaymentReversal Document
    
    Note over Service,Mongo: 4. Post Offsetting Ledger Entry
    Service->>DAL: AccountTransactionModel.create([{ type: 'Income', category: 'Subscription', amount: payment.amount, isReversal: true, relatedPaymentId: paymentId, transactionDate: new Date() }], { session })
    DAL->>Mongo: Insert Offsetting Ledger Record (Same Type, Same Category, Positive Paise, isReversal: true)
    
    Note over Service,Mongo: 5. Decrement Subscription Paid Amount
    Service->>DAL: SubscriptionModel.findByIdAndUpdate(payment.subscriptionId, { $inc: { amountPaid: -payment.amount } }, { session })
    DAL->>Mongo: Atomic $inc { amountPaid: -payment.amount }
    
    Mongo-->>Service: Transaction Committed
    deactivate Mongo
    
    Service-->>Ctrl: Reversal Successful
    Ctrl-->>Admin: HTTP 200 OK (REV-2026-00015 Issued)
```

### 5.3 Manual Ledger Transaction Reversal Flow & Net Financial Formulas
* **Reversal Accounting Rules:**
  - Manual entries can be reversed via `POST /api/v1/accounts/transactions/:id/reverse` (`accounts:manage`).
  - Executed inside a MongoDB session transaction.
  - Inserts an offsetting record with the identical `type` and `category`, positive integer amount in paise, `isReversal: true`, and `relatedTransactionId` referencing the original transaction.
  - A unique partial index (`{ relatedTransactionId: 1 }` where `{ isReversal: true, relatedTransactionId: { $type: 'objectId' } }`) guarantees an entry can only be reversed once.
* **Accounting & Dashboard Formulas:**
  $$\text{Total Income} = \sum(\text{Income with } isReversal: false) - \sum(\text{Income with } isReversal: true)$$
  $$\text{Total Expenses} = \sum(\text{Expense with } isReversal: false) - \sum(\text{Expense with } isReversal: true)$$
  $$\text{Net Balance} = \text{Total Income} - \text{Total Expenses}$$
* **Non-Negative Stored vs. Negative Derived Figures:** Stored transaction amounts in MongoDB collections are strictly positive integer paise. Derived net balances or project profit/loss (`net = income - expenses`) **may be negative** whenever expenses exceed income.

---

## 6. Authentication, Session Security & Dynamic RBAC

### 6.1 Token Lifecycle & Cookie Security
* **Access Token:** Short-lived JWT (15-minute expiration) signed with `JWT_ACCESS_SECRET`. Payload contains only `{ userId: string }`. Roles and permissions are intentionally excluded to eliminate stale permission tokens.
* **Refresh Token:** High-entropy 64-byte random hex string. Hashed using **SHA-256 with a server-side secret pepper (`REFRESH_TOKEN_PEPPER`)** before saving to the `RefreshToken` collection. Stored in an `HttpOnly`, `Secure` (HTTPS-only), `SameSite=Strict` cookie (`path=/api/v1/auth`). Rotated on every use; 7-day TTL.
* **Same-Origin Cookie Delivery via Vercel Rewrites:**
  - Frontends call relative `/api/v1` and Vercel rewrites `/api/*` to the Render backend API (`BACKEND_API_URL`).
  - Because requests to `/api/v1` are made to the exact same origin as the frontend SPA, refresh cookies are treated as first-party same-origin cookies (`SameSite=Strict` with **no `Domain` attribute** needed).
  - This eliminates cross-site third-party cookie blocking across browsers (Safari ITP, Chrome Privacy Sandbox) while avoiding CORS preflight on rewritten routes.
* **Proxy Trust Configuration:**
  - The Express API configures `app.set('trust proxy', 2)` to correctly identify client IP addresses across both the Vercel edge reverse proxy and the Render ingress proxy. This ensures rate limiters and brute-force lockouts accurately identify client IPs.

### 6.2 Brute-Force Defense & Account Lockout
* Failed login attempts are tracked by **account email and client IP address combined**.
* Progressive rate-limiting delays are introduced after failures (1s, 2s, 4s).
* After 5 consecutive failed attempts, the account is locked for 15 minutes (`lockoutUntil`).
* A looser IP-level rate limiter acts as a secondary flood gate.
* Super Admin can manually unlock a locked account via `POST /api/v1/users/:id/unlock` (see PRD section 5.2). Emergency lockout clearance is provided via `npm run reset-admin`.

### 6.3 Forced Password Change Workflow (`mustChangePassword`)
* When a Super Admin resets a user's password, or upon initial login of the seeded Super Admin:
  1. All active refresh tokens for the user are deleted from MongoDB.
  2. `mustChangePassword` is set to `true`.
  3. Every protected route returns HTTP 403 `PASSWORD_CHANGE_REQUIRED` until `POST /api/v1/auth/change-password` is executed.
  4. Completing `change-password` revokes all other active sessions and sets `mustChangePassword = false`.

### 6.4 Dynamic RBAC Permission Cache
Permissions are loaded from the `Role` collection on each authenticated request and cached in a fast in-memory map with a **60-second TTL**:
```javascript
// server/src/middleware/rbac.js
const roleCache = new Map();

export const getCachedRolePermissions = async (roleId) => {
  const cached = roleCache.get(String(roleId));
  if (cached && Date.now() < cached.expiresAt) {
    return cached.permissions;
  }
  const role = await RoleRepository.findById(roleId);
  const permissions = role ? role.permissions : [];
  roleCache.set(String(roleId), { permissions, expiresAt: Date.now() + 60000 });
  return permissions;
};

export const invalidateRoleCache = (roleId = null) => {
  if (roleId) roleCache.delete(String(roleId));
  else roleCache.clear();
};
```

---

## 7. Middleware Execution Order & Error Handling

### 7.1 Express Middleware Pipeline
Incoming requests pass through a strictly ordered pipeline before reaching route controllers:
```
1. Request Logger (pino-http with PII redaction & X-Request-ID)
2. Security Headers (helmet with HSTS, CSP, and Frameguard)
3. CORS Filter (cors with credentials; origin: ADMIN_URL, WEBSITE_URL)
4. Rate Limiter (express-rate-limit; IP and endpoint-specific thresholds)
5. Body Parser (express.json({ limit: '10mb' }))
6. NoSQL Sanitize (express-mongo-sanitize; strips $ and dot keys)
7. Request Validation (Zod validator middleware on body, query, params)
8. Authentication (verifyAccessToken; attaches req.user)
9. Password Change Guard (asserts !req.user.mustChangePassword)
10. RBAC Authorization (requirePermission(permissionString))
11. HTML Sanitization (sanitize-html middleware on rich-text input)
12. Controller Execution
```

### 7.2 Unified Error Envelope & Standardized Error Codes
All API errors return a standard JSON envelope:
```json
{
  "success": false,
  "error": {
    "code": "OVERPAYMENT",
    "message": "Payment amount exceeds outstanding subscription balance.",
    "details": { "balance": 400000, "attempted": 500000 }
  }
}
```

Standardized Error Codes:
* `OVERPAYMENT` (422) — Payment exceeds outstanding balance.
* `PASSWORD_CHANGE_REQUIRED` (403) — User must change password before accessing routes.
* `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN` (422) — Deactivating or demoting the last Super Admin is forbidden.
* `FORBIDDEN` (403) — User lacks required permission.
* `UNAUTHORIZED` (401) — Missing or expired access token.
* `ACCOUNT_LOCKED` (423) — Account temporarily locked due to repeated failed logins.
* `VALIDATION_ERROR` (400) — Zod input schema validation failure.
* `NOT_FOUND` (404) — Target resource does not exist.
* `CONFLICT` (409) — Resource uniqueness constraint violation.
* `INTERNAL_ERROR` (500) — Unhandled server error.

---

## 8. Logging, PII Redaction & Upload Security

### 8.1 Pino Logging & PII Redaction
Logs are generated as structured JSON with correlation IDs (`X-Request-ID`). Sensitive fields are automatically redacted:
```javascript
// server/src/utils/logger.js
import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'password',
      'passwordHash',
      'token',
      'email',
      'phone',
      '*.password',
      '*.email',
      '*.phone'
    ],
    censor: '[REDACTED]'
  }
});
```

### 8.2 File Upload Architecture & Magic-Number Verification
* Upload route `POST /api/v1/uploads` requires `uploads:create` permission.
* Max file size: **5 MB**.
* Allowed extensions: `.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`.
* Validation: Inspects first bytes using `file-type` to verify true binary magic numbers, rejecting disguised scripts or executables.
* Uploads are streamed directly to Cloudinary using `getStorageFolder()`.

---

## 9. Rich Text Configuration & Server-Side Sanitization

To eliminate Stored XSS, all rich-text content authored in TipTap is sanitized on the server before database insertion and before public delivery:
```javascript
// server/src/utils/sanitizer.js
import sanitizeHtml from 'sanitize-html';

export const sanitizeTipTapHtml = (rawHtml) => {
  return sanitizeHtml(rawHtml, {
    allowedTags: [
      'p', 'br', 'b', 'i', 'strong', 'em', 'strike', 'u',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
      'hr', 'img', 'a'
    ],
    allowedAttributes: {
      'a': ['href', 'target', 'rel'],
      'img': ['src', 'alt', 'title', 'width', 'height']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['https']
    },
    transformTags: {
      'a': sanitizeHtml.simpleTransform('a', {
        target: '_blank',
        rel: 'noopener noreferrer'
      })
    },
    exclusiveFilter: (frame) => {
      // Disallow external image sources not hosted on Cloudinary
      if (frame.tag === 'img' && frame.attribs.src) {
        return !frame.attribs.src.startsWith('https://res.cloudinary.com/');
      }
      return false;
    }
  });
};
```

---

## 10. Automated Testing Strategy

The system enforces rigorous automated testing using **Vitest**, **Supertest**, and **`mongodb-memory-server`** (configured as a Replica Set to support transactions).

```
server/tests/
├── auth.test.js          # Login, lockout, refresh rotation, mustChangePassword
├── rbac.test.js          # Role permission matrix & cache invalidation
├── payment.test.js       # ACID transaction, atomic $inc, rollback & overpayment checks
├── reversal.test.js      # Reversal vouchers, ledger offsetting, balance restoration
├── public_leak.test.js   # Asserts zero PII/finances leaked on public endpoints
├── counter.test.js       # Concurrent atomic counter sequence integrity
└── subscription.test.js  # Subscription status state machine precedence table
```

### Critical Test Requirements
1. **Payment ACID Atomicity:** Test that a forced error during `Payment` or `AccountTransaction` insertion triggers a full rollback, leaving `amountPaid` and `Counter` untouched.
2. **Atomic Overpayment Rejection:** Test that concurrent payment attempts exceeding `balance` result in exactly one successful payment and one HTTP 422 `OVERPAYMENT`.
3. **Public Data Leak Prevention:** Verify that `GET /public/projects` and `GET /public/members` strip private fields (phone, email, dates of birth, internal notes, financial amounts).
4. **Subscription Status Precedence:** Validate all 5 precedence levels of `recomputeSubscriptionStatus` across boundary dates and payment states.

---

## 11. Deployment, Environment Variables & Graceful Shutdown

### 11.1 Deployment Topology (Vercel + Render + Atlas)
* **Single Instance Constraint:** The Express API runs on Render as a **single web service instance** on Node 22 LTS. This guarantees that in-memory caches (RBAC, public cache, `getClub()`), sequential operations, and progressive login lockouts operate reliably without requiring Redis.
* **Frontend Hosting (Vercel):**
  - Two dedicated Vercel projects: `admin` and `website`.
  - Both projects contain a `vercel.json` file configuring:
    1. Reverse proxy rewrite for `/api/:path*` to the Render backend service URL.
    2. SPA fallback rule rewriting all remaining routes (`/(.*)`) to `/index.html`.
  - The client SPAs make requests to relative paths (`/api/v1/...`). Vercel proxies these upstream to Render, ensuring that refresh cookies remain strictly same-origin (`SameSite=Strict`, no `Domain` attribute required).
* **Render Service Configuration:**
  - Health check path set to `/api/v1/health` (returns `200 OK`).
  - `app.set('trust proxy', 2)` configured to correctly resolve the original client IP past the Vercel edge proxy and Render ingress.
* **Database & Media:**
  - Database: MongoDB Atlas M10+ replica set cluster.
  - Storage: Cloudinary with configured folder prefix (`CLOUDINARY_FOLDER_PREFIX`).
* **Superseded Topologies:** This Vercel + Render configuration completely supersedes any VPS or standalone Nginx deployment topologies.

### 11.2 Environment Variables (`.env`)
```bash
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/club_db?retryWrites=true&w=majority
JWT_ACCESS_SECRET=super_secret_high_entropy_access_key
REFRESH_TOKEN_PEPPER=super_secret_pepper_for_sha256_hash
ADMIN_URL=https://admin.ourclub.org
WEBSITE_URL=https://ourclub.org
CLOUDINARY_CLOUD_NAME=club_cloud
CLOUDINARY_API_KEY=1234567890
CLOUDINARY_API_SECRET=abcdefghijklmnopqrstuvwxyz
CLOUDINARY_FOLDER_PREFIX=ourclub_prod
SUPER_ADMIN_EMAIL=admin@ourclub.org
SUPER_ADMIN_PASSWORD=change_me_strong_password
```

### 11.3 Database Backups
* Atlas Continuous Cloud Backups with Point-in-Time Recovery (PITR) configured with 7-day retention.

### 11.4 Graceful Shutdown
```javascript
// server/server.js
const shutdown = async (signal) => {
  logger.info(`Received ${signal}. Starting graceful shutdown.`);
  server.close(async () => {
    logger.info('HTTP server closed.');
    await mongoose.connection.close(false);
    logger.info('MongoDB connection closed.');
    process.exit(0);
  });
  setTimeout(() => {
    logger.error('Forced shutdown due to timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
```

---

## 12. Phase 2 Adapter Interfaces

To ensure Phase 1 code seamlessly supports Phase 2 automations without refactoring core services, clean adapter interfaces are defined:

### 12.1 NotificationService & Email Outbox (Phase 2 Task 14A)
* `server/src/services/notificationService.js`:
  * Real SMTP transport via `nodemailer` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM`) and injectable mock transport for automated tests.
  * Development fallback when `MAIL_HOST` is unset logs that an email would be sent without ever logging reset links, tokens, or secrets.
  * Shared HTML + plain-text templates in `server/src/services/emailTemplates.js` branded via `getClub()`.
  * **Single-Instance Outbox Queue:** `enqueueEmail()` writes a metadata-only `EmailLog` record (90-day TTL, no message bodies, no tokens) and processes small batches asynchronously with exponential-backoff retries. Designed for single-instance deployment only.
  * **Test-Mode Safety & Daily Scheduler (Phase 2 Task 14B):** **Tests never send real email** — when `NODE_ENV === 'test'` or under Vitest, `notificationService.js` forces an in-memory mock transport, ignores `MAIL_HOST`/`MAIL_USER`/`MAIL_PASS`, and `createRealSmtpTransport()` throws `REAL_SMTP_FORBIDDEN_IN_TEST`. Outside tests, `MAIL_MODE=live` is refused at startup unless `NODE_ENV=production`, and `MAIL_MODE=test` redirects all emails to `MAIL_TEST_REDIRECT` with `[TEST for <recipient>]` subject prefix. `server/src/services/scheduler.js` uses `node-cron` (`0 9 * * *` in `Asia/Kolkata`) only when `ENABLE_SCHEDULER=true` (single-instance only); `reminderService.js` inserts `ReminderLog` before queuing to prevent duplicates and never backfills missed days. Receipt/reversal/enquiry emails are always queued *after* DB commits.

### 12.2 Annual Report Data & Streaming PDF (Phase 2 Task 15A)
* `server/src/dal/services/annualReportService.js`: Computes live fiscal-year or custom-range report data (`Asia/Kolkata` boundaries) in integer paise, filtered strictly by the caller's permissions (`projects:read`, `accounts:read`, `members:read` + `subscriptions:read`, `meetings:read`). Never stored; logs metadata-only `ReportRun` (1-year TTL).
* `server/src/services/annualReportPdfService.js`: Streams A4 PDF directly to the Express response using `pdfkit` and embedded `NotoSans` (SIL OFL) TTF fonts from `server/assets/fonts/` (no headless browser). Validates and resizes project/logo photos strictly from the configured Cloudinary account (`w_800,q_auto`) with short timeout, 2 MB cap, and concurrency limit of 3.

### 12.2 Annual Report Generator Adapter Interface
```javascript
// server/src/adapters/reportAdapter.js
export class ReportAdapter {
  async generateAnnualReport(fiscalYear, templateConfig) {
    // Phase 1: Throws NOT_IMPLEMENTED
    throw new Error('Annual report generation is scheduled for Phase 2.');
    // Phase 2: PDFKit / pptxgenjs compilation engine
  }
}
```

---

## 13. Architecture Verification Checklist

- [ ] **Authority Statement:** Starts with "On any conflict, PRD.md wins."
- [ ] **No Redefinition:** Does NOT redefine scope, roles, permissions, endpoints, whitelists, or business rules; references PRD sections.
- [ ] **DAL Boundary:** Repositories and services isolate Mongoose models; enforced via ESLint `no-restricted-imports`.
- [ ] **ACID Payment Sequence:** Documents `session.withTransaction()`, atomic overpayment guard, and sequential receipt numbers.
- [ ] **ACID Reversal Sequence:** Documents full reversal, voucher numbering, offsetting ledger entry, and decremented `amountPaid`.
- [ ] **Cookie Security:** Refresh token uses SHA-256 + pepper, HttpOnly, Secure, `SameSite=Strict` via Vercel rewrites (no Domain attribute needed).
- [ ] **Deployment Topology:** Frontends on Vercel (`admin`, `website` with `vercel.json`), Render single instance API with `trust proxy: 2`, `/api/v1/health` check.
- [ ] **Lockout & Password Change:** 5 failed logins lock account for 15 min; Super Admin unlock endpoint and `npm run reset-admin` documented.
- [ ] **Single Instance Constraint:** Clear constraint ensuring in-memory caches and lockouts operate reliably in Phase 1.
- [ ] **Logging & Redaction:** Pino configured with request IDs and PII redaction for email, phone, passwords, and tokens.
- [ ] **TipTap Sanitization:** Restricts HTML tags, forces safe protocols (`http`, `https`, `mailto`), and restricts images to Cloudinary.
- [ ] **Testing Architecture:** Vitest + Supertest + `mongodb-memory-server` replica set covering transactions, concurrency, and leak prevention.
