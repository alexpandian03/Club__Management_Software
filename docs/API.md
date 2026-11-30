# REST API Specification

# Club Management Software

**Document Status:** Approved API Baseline  
**Version:** 1.0.0  
**Base URL:** `/api/v1` (Protected Admin API & Public Website Gateway)  
**Authority Reference:** `docs/PRD.md` is the functional source of truth.

---

## 1. Global API Standards & Protocols

### 1.1 Content Negotiation & Encoding
* All endpoints consume and emit `application/json; charset=utf-8` (except `/api/v1/uploads` which accepts `multipart/form-data`, and `/api/v1/members/export` which streams `text/csv`).
* Date strings are formatted as ISO 8601 UTC strings: `YYYY-MM-DDTHH:mm:ss.sssZ`.
* Currency amounts are **strictly integers in paise** (1 INR = 100 paise; e.g. ₹ 10,000 = `1000000`).

### 1.2 Unified Success & Error Envelopes

#### Standard Success Envelope
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 25,
    "total": 184,
    "totalPages": 8
  }
}
```

#### Standard Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "OVERPAYMENT",
    "message": "Payment amount exceeds outstanding subscription balance.",
    "details": {
      "balance": 400000,
      "attempted": 500000
    }
  }
}
```

### 1.3 Global Error Code Catalog
| HTTP Status | Error Code | Description |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Request payload, query, or path parameter failed Zod validation. |
| `401` | `UNAUTHORIZED` | Missing, expired, or cryptographically invalid access token. |
| `403` | `FORBIDDEN` | Authenticated user lacks required permission string. |
| `403` | `PASSWORD_CHANGE_REQUIRED` | User must execute `POST /api/v1/auth/change-password` before proceeding. |
| `404` | `NOT_FOUND` | Target entity or route does not exist. |
| `409` | `CONFLICT` | Unique key violation (e.g. duplicate slug or member subscription). |
| `422` | `OVERPAYMENT` | Attempted payment amount $> (\text{amountPayable} - \text{amountPaid})$. |
| `422` | `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN` | Action would leave system without an active Super Admin. |
| `422` | `PAYMENT_ALREADY_REVERSED` | Target payment document has already been reversed. |
| `423` | `ACCOUNT_LOCKED` | Account locked for 15 minutes due to 5 consecutive failed logins. |
| `429` | `TOO_MANY_REQUESTS` | Rate limit threshold exceeded. |
| `500` | `INTERNAL_ERROR` | Unhandled server exception. |

### 1.4 Rate Limiting & Throttling
* **Global API Limit:** 300 requests per 15 minutes per IP.
* **Authentication Rate Limit (`/api/v1/auth/login`):** Combined account + IP tracking; 5 consecutive failures trigger progressive delay and a 15-minute lockout.
* **Public Enquiry Rate Limit (`/api/v1/public/enquiry`):** Max 5 requests per 15 minutes per IP.

### 1.5 Pagination Standards
All administrative list endpoints accept query parameters:
* `page` (Integer, default: `1`, minimum: `1`).
* `limit` (Integer, default: `25`, maximum: `100`).
* `search` (String, optional search term).

### 1.6 System Health Check (`/api/v1/health`)
* **Method & Path:** `GET /api/v1/health`
* **Permission:** Public (Unauthenticated)
* **Purpose:** Render web service health check probe & monitoring.
* **Success Response (`200 OK`):**
```json
{
  "status": "healthy",
  "timestamp": "2026-11-17T10:00:00.000Z",
  "uptime": 1245.8
}
```

---

## 2. Authentication & Session Endpoints (`/api/v1/auth`)

### 2.1 Authenticate User (Login)
* **Method & Path:** `POST /api/v1/auth/login`
* **Permission:** Public (Rate limited)
* **Request Body:**
```json
{
  "email": "treasurer@ourclub.org",
  "password": "SecurePassword123!"
}
```
* **Success Response (`200 OK`):**
  * Sets cookie: `refreshToken=<token>; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth; Max-Age=604800`
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "_id": "6739f82d1a2b3c4d5e6f7a8b",
      "email": "treasurer@ourclub.org",
      "role": "Accounts Manager",
      "mustChangePassword": false
    }
  }
}
```

### 2.2 Rotate Refresh Token
* **Method & Path:** `POST /api/v1/auth/refresh`
* **Permission:** Public (Reads `refreshToken` cookie)
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 2.3 Logout User
* **Method & Path:** `POST /api/v1/auth/logout`
* **Permission:** Authenticated
* **Success Response (`200 OK`):** Clears `refreshToken` cookie.
```json
{
  "success": true,
  "message": "Logged out successfully."
}
```

### 2.4 Get Current User Profile
* **Method & Path:** `GET /api/v1/auth/me`
* **Permission:** Authenticated
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "user": {
      "_id": "6739f82d1a2b3c4d5e6f7a8b",
      "email": "treasurer@ourclub.org",
      "role": "Accounts Manager",
      "permissions": ["subscriptions:read", "payments:create", "accounts:read", "accounts:manage"],
      "mustChangePassword": false
    }
  }
}
```

### 2.5 Change Password (Voluntary & Mandatory)
* **Method & Path:** `POST /api/v1/auth/change-password`
* **Permission:** Authenticated (Accessible voluntarily at any time; required when `mustChangePassword: true`)
* **Request Body:**
```json
{
  "currentPassword": "CurrentPassword123!",
  "newPassword": "NewStrongPassword456!"
}
```
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Password changed successfully. All other active sessions revoked.",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 2.6 Super Admin Password Reset
* **Method & Path:** `POST /api/v1/auth/reset-password`
* **Permission:** `users:manage`
* **Request Body:**
```json
{
  "userId": "6739f82d1a2b3c4d5e6f7a8b",
  "password": "NewSecurePassword123!"
}
```
*(Note: `temporaryPassword` is also accepted for backward compatibility).*
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Password reset. User sessions revoked."
}
```
* **Behavior:** Revokes all active refresh tokens for the target user immediately. Does NOT force password change (`mustChangePassword` remains `false`).

### 2.7 Forgot Password (Self-Service Request)
* **Method & Path:** `POST /api/v1/auth/forgot-password`
* **Access:** Public (Rate-limited: 20/hour per IP and 3/hour per email)
* **Request Body:**
```json
{
  "email": "officer@ourclub.org"
}
```
* **Success Response (`200 OK`):** Always returns the exact same response whether or not the account exists or is active (no timing difference; email is queued asynchronously; deactivated accounts never receive a link):
```json
{
  "success": true,
  "message": "If an account with that email exists, a password reset link has been sent."
}
```

### 2.8 Reset Password With Token
* **Method & Path:** `POST /api/v1/auth/reset-password-with-token`
* **Access:** Public
* **Request Body:**
```json
{
  "token": "64_char_hex_reset_token",
  "newPassword": "NewStrongPassword123!"
}
```
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Password has been reset successfully. Please sign in with your new password."
}
```
* **Error Response (`400 Bad Request`):** Invalid, expired, or already-used tokens return `{ "success": false, "error": { "code": "INVALID_RESET_TOKEN", "message": "Reset link is invalid or has expired." } }`.
* **Behavior:** Marks the token used atomically, applies password strength rules, clears `failedLoginAttempts` and `lockoutUntil`, revokes all active `RefreshToken` sessions, and does NOT log the user in.

### 2.9 Email Transport Status, Test Email & Reminders
* **Method & Path:** `GET /api/v1/settings/email` | `POST /api/v1/settings/email/test` | `POST /api/v1/settings/reminders/run`
* **Permission:** `settings:update` (Super Admin) for `/email` and `/email/test`; `Super Admin` or `Accounts Manager` for `/reminders/run`.
* **Behavior:** `GET /settings/email` returns SMTP status, `EmailLog` summary counts (`queued`, `sent`, `failed`, `total`), `byType` counts per type/status, and recent `EmailLog` metadata. `POST /settings/reminders/run` accepts `{ dryRun?: boolean }` and returns `{ dryRun, dateKey, counts, skipped }`.

### 2.10 Resend Payment Receipt Email & One-Click Unsubscribe
* **Resend Receipt:** `POST /api/v1/payments/:id/resend-receipt` (`payments:read` + `Super Admin` or `Accounts Manager`, rate-limited 5/15m). Returns `400 NO_EMAIL_ON_FILE` if the member has no email.
* **Unsubscribe:** `POST /api/v1/public/unsubscribe` (public, `{ token }`). Verifies HMAC-SHA256 signed token (`REFRESH_TOKEN_PEPPER`), sets `Member.emailOptOut = true`, or returns `400 INVALID_UNSUBSCRIBE_TOKEN`.

### 2.11 Annual Report Data & Streaming PDF (Phase 2 Task 15A)
* **Preview Data:** `GET /api/v1/reports/annual?from=&to=` (`reports:read`). Returns live JSON metrics for only the caller's permitted sections (`projects`, `accounts`, `membership`, `meetings`) in integer paise.
* **PDF Export:** `GET /api/v1/reports/annual/pdf?from=&to=` (`reports:generate`, rate-limited 5/min per user, 24s timeout guard, `422 REPORT_RANGE_TOO_LARGE` if oversized). Streams `application/pdf` with `Content-Disposition: attachment; filename="AnnualReport-<period>.pdf"`.

---

## 3. Administrative Users & Roles (`/api/v1/users`, `/api/v1/roles`)

### 3.1 List Administrative Users
* **Method & Path:** `GET /api/v1/users`
* **Permission:** `users:read`
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "6739f82d1a2b3c4d5e6f7a8b",
      "email": "treasurer@ourclub.org",
      "role": { "_id": "6739f82d1a2b3c4d5e6f7a01", "name": "Accounts Manager" },
      "isActive": true,
      "failedLoginAttempts": 0,
      "lockoutUntil": null
    }
  ]
}
```

### 3.2 Create Administrative User
* **Method & Path:** `POST /api/v1/users`
* **Permission:** `users:manage`
* **Request Body:**
```json
{
  "email": "secretary@ourclub.org",
  "password": "InitialSecurePassword123!",
  "roleId": "6739f82d1a2b3c4d5e6f7a02",
  "memberId": "6739f82d1a2b3c4d5e6f7b10"
}
```
* **Success Response (`201 Created`):**
```json
{
  "success": true,
  "data": { "_id": "6739f82d1a2b3c4d5e6f7a8c", "email": "secretary@ourclub.org", "mustChangePassword": false }
}
```
* **Behavior:** Admin-created users always have `mustChangePassword: false`. Passing `mustChangePassword` in the request body is strictly rejected with HTTP 400 `VALIDATION_ERROR`.

### 3.3 Get Single User Details
* **Method & Path:** `GET /api/v1/users/:id`
* **Permission:** `users:read`

### 3.4 Update User Role or Status
* **Method & Path:** `PUT /api/v1/users/:id`
* **Permission:** `users:manage`
* **Request Body:**
```json
{
  "roleId": "6739f82d1a2b3c4d5e6f7a02",
  "isActive": false
}
```
* **Guards:** Fails with `422 CANNOT_DEACTIVATE_LAST_SUPER_ADMIN` if target is the last active Super Admin.

### 3.5 Unlock Locked User Account
* **Method & Path:** `POST /api/v1/users/:id/unlock`
* **Permission:** `users:manage`
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Account unlocked successfully. Failed attempt counters cleared."
}
```

### 3.6 List Roles & Permissions
* **Method & Path:** `GET /api/v1/roles`
* **Permission:** `roles:read`

---

## 4. Club Settings (`/api/v1/settings`)

### 4.1 Fetch Club Configuration
* **Method & Path:** `GET /api/v1/settings`
* **Permission:** `settings:read`
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "clubName": "Rotary Club of Greater Heritage",
    "logoUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1/logo.png",
    "email": "info@ourclub.org",
    "phone": "+91 98765 43210",
    "address": "123 Civic Center Road, Bangalore - 560001",
    "contactPerson": "Rtn. Arvind Swaminathan",
    "officeInfo": "Open Mon-Fri 10:00 to 17:00",
    "websiteUrl": "https://ourclub.org",
    "fiscalYearStartMonth": 1,
    "socialLinks": {
      "facebook": "https://facebook.com/ourclub",
      "instagram": "https://instagram.com/ourclub"
    }
  }
}
```

### 4.2 Update Club Configuration
* **Method & Path:** `PUT /api/v1/settings`
* **Permission:** `settings:update`
* **Request Body (Partial Update supported):**
```json
{
  "clubName": "Rotary Club of Greater Heritage",
  "logoUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1/logo.png",
  "email": "info@ourclub.org",
  "phone": "+91 98765 43210",
  "address": "123 Civic Center Road, Bangalore - 560001",
  "contactPerson": "Rtn. Arvind Swaminathan",
  "officeInfo": "Open Mon-Fri 10:00 to 17:00",
  "websiteUrl": "https://ourclub.org",
  "charterNumber": "CHARTER-12345",
  "bankDetails": {
    "accountName": "Rotary Club Main",
    "accountNumber": "987654321012",
    "bankName": "State Bank of India",
    "ifscCode": "SBIN0001234",
    "branch": "Indiranagar"
  },
  "fiscalYearStartMonth": 1
}
```
* **Guard:** Fails with `422 FISCAL_YEAR_LOCKED` if changing `fiscalYearStartMonth` after payments exist.

---

## 5. Member Management (`/api/v1/members`)

### 5.1 List Members (Paginated & Filterable)
* **Method & Path:** `GET /api/v1/members`
* **Permission:** `members:read`
* **Query Params:** `page`, `limit`, `search`, `status`, `membershipType`

### 5.2 Register New Member
* **Method & Path:** `POST /api/v1/members`
* **Permission:** `members:manage`
* **Request Body:**
```json
{
  "firstName": "Arvind",
  "lastName": "Swaminathan",
  "title": "Director - Youth Service",
  "phone": "+91 98765 43210",
  "email": "arvind@hospital.org",
  "membershipType": "Regular",
  "businessClassification": "Healthcare Administration",
  "businessName": "Heritage Super Specialty",
  "customFields": [{ "key": "blood_group", "label": "Blood Group", "value": "O+" }]
}
```

### 5.3 Export Member Roster
* **Method & Path:** `GET /api/v1/members/export`
* **Permission:** `members:export`
* **Response Header:** `Content-Type: text/csv; Content-Disposition: attachment; filename="members.csv"`

### 5.4 Get Member Profile
* **Method & Path:** `GET /api/v1/members/:id`
* **Permission:** `members:read`

### 5.5 Update Member Profile
* **Method & Path:** `PUT /api/v1/members/:id`
* **Permission:** `members:manage`

### 5.6 Deactivate Member (Soft Delete)
* **Method & Path:** `POST /api/v1/members/:id/deactivate`
* **Permission:** `members:manage`
* **Request Body:**
```json
{
  "deactivationReason": "Relocated out of jurisdiction."
}
```
* **Guards:** Fails with `422 MEMBER_ALREADY_DEACTIVATED` if already deactivated.

### 5.7 Reactivate Member
* **Method & Path:** `POST /api/v1/members/:id/reactivate`
* **Permission:** `members:manage`
* **Description:** Restores a previously deactivated member back to `status: "Active"`. Sets `reactivatedBy` and `reactivatedAt` audit timestamps while preserving past deactivation history (`deactivatedBy`, `deactivatedAt`, `deactivationReason`).
* **Guards:** Fails with `422 MEMBER_NOT_DEACTIVATED` if target member is already active.
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "_id": "6739f82d1a2b3c4d5e6f7b10",
    "firstName": "Rajesh",
    "lastName": "Sharma",
    "status": "Active",
    "reactivatedBy": "6739f82d1a2b3c4d5e6f7a8b",
    "reactivatedAt": "2026-11-19T10:00:00.000Z",
    "deactivatedBy": "6739f82d1a2b3c4d5e6f7a8b",
    "deactivatedAt": "2026-11-01T10:00:00.000Z",
    "deactivationReason": "Relocated out of jurisdiction."
  }
}
```

---

## 6. Subscriptions, Payments & Financial Ledger (`/api/v1/subscriptions`, `/api/v1/payments`, `/api/v1/accounts`)

### 6.1 List Subscription Plans
* **Method & Path:** `GET /api/v1/subscription-plans`
* **Permission:** `subscriptions:read`
* **Query Params:** `page`, `limit`, `fiscalYear`, `isActive`, `search`

### 6.2 Create Subscription Plan
* **Method & Path:** `POST /api/v1/subscription-plans`
* **Permission:** `subscriptions:manage`
* **Request Body:**
```json
{
  "title": "Annual Regular 2026-27",
  "fiscalYear": "2026-27",
  "amountPayable": 1000000,
  "startDate": "2026-04-01",
  "endDate": "2027-03-31",
  "cycle": "Annual",
  "description": "Full dues including district levy."
}
```

### 6.3 Update Subscription Plan
* **Method & Path:** `PUT /api/v1/subscription-plans/:id`
* **Permission:** `subscriptions:manage`
* **Note:** Updating a plan does not modify existing assigned subscriptions (they retain their snapshotted values). Retirement is achieved by updating `isActive: false` (no hard delete).

### 6.4 List Subscriptions (Dynamic Status Evaluation & Filtering)
* **Method & Path:** `GET /api/v1/subscriptions`
* **Permission:** `subscriptions:read`
* **Query Params:** `page`, `limit`, `memberId`, `planId`, `fiscalYear`, `status`, `overdue`
* **Response Format:** Returns dynamically derived `balance`, `status`, and `isOverdue` (evaluated via MongoDB aggregation pipeline matching the JS status function).
```json
{
  "success": true,
  "data": [
    {
      "_id": "6739f82d1a2b3c4d5e6f7c01",
      "member": {
        "_id": "6739f82d1a2b3c4d5e6f7b10",
        "firstName": "Arvind",
        "lastName": "Swaminathan",
        "phone": "+91 98450 12345",
        "status": "Active"
      },
      "title": "Annual Regular 2026-27",
      "fiscalYear": "2026-27",
      "amountPayable": 1000000,
      "amountPaid": 600000,
      "balance": 400000,
      "status": "Partial",
      "isOverdue": false
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 25, "totalPages": 1 }
}
```

### 6.5 Assign Member(s) to Subscription Plan
* **Method & Path:** `POST /api/v1/subscriptions`
* **Permission:** `subscriptions:manage`
* **Request Body:**
```json
{
  "planId": "6739f82d1a2b3c4d5e6f7d05",
  "memberIds": [
    "6739f82d1a2b3c4d5e6f7b10",
    "6739f82d1a2b3c4d5e6f7b11"
  ],
  "dueDate": "2026-05-31"
}
```
*(Accepts either `memberIds` array or single `memberId`).*
* **Behavior:** Snapshots plan parameters in a single ACID transaction. Skips already-assigned members and deactivated members.
* **Success Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "created": [
      {
        "_id": "6739f82d1a2b3c4d5e6f7c01",
        "memberId": "6739f82d1a2b3c4d5e6f7b10",
        "title": "Annual Regular 2026-27",
        "amountPayable": 1000000,
        "amountPaid": 0,
        "balance": 1000000,
        "status": "Pending",
        "isOverdue": false
      }
    ],
    "skipped": [
      {
        "memberId": "6739f82d1a2b3c4d5e6f7b11",
        "name": "Rohan Verma",
        "reason": "Member is already assigned to this subscription plan"
      }
    ]
  }
}
```

### 6.6 Get Subscription Details & History
* **Method & Path:** `GET /api/v1/subscriptions/:id`
* **Permission:** `subscriptions:read`
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "_id": "6739f82d1a2b3c4d5e6f7c01",
    "member": {
      "_id": "6739f82d1a2b3c4d5e6f7b10",
      "firstName": "Arvind",
      "lastName": "Swaminathan",
      "status": "Active"
    },
    "title": "Annual Regular 2026-27",
    "fiscalYear": "2026-27",
    "amountPayable": 1000000,
    "amountPaid": 0,
    "balance": 1000000,
    "status": "Pending",
    "isOverdue": false,
    "payments": []
  }
}
```

### 6.7 Record Member Payment (ACID Multi-Document Transaction)
* **Method & Path:** `POST /api/v1/subscriptions/:id/payments`
* **Permission:** `payments:create`
* **Request Body:**
```json
{
  "amount": 400000,
  "paymentDate": "2026-11-17",
  "paymentMode": "Bank Transfer",
  "referenceNumber": "NEFT-889900",
  "notes": "NEFT Ref UTR89123891"
}
```
* **Guard:** If `amount > balance`, atomically rolls back and returns `422 OVERPAYMENT`.
* **Success Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "receiptNumber": "REC-2026-00042",
    "amount": 400000,
    "paymentDate": "2026-11-17T10:00:00.000Z",
    "subscriptionStatus": "Active"
  }
}
```

### 6.8 Fetch Printable Receipt Data
* **Method & Path:** `GET /api/v1/payments/:id/receipt`
* **Permission:** `payments:read`

### 6.9 Execute Full Payment Reversal (ACID Transaction)
* **Method & Path:** `POST /api/v1/payments/:id/reverse`
* **Permission:** `payments:reverse`
* **Request Body:**
```json
{
  "reason": "Cheque bounced due to signature mismatch."
}
```
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "reversalVoucherNumber": "REV-2026-00015",
    "reversalDate": "2026-11-17T10:30:00.000Z",
    "newSubscriptionStatus": "Partial"
  }
}
```

### 6.10 List General Ledger Transactions
* **Method & Path:** `GET /api/v1/accounts/transactions`
* **Permission:** `accounts:read` OR `project_expense_create` (Project Manager automatically scoped to own project-linked entries).
* **Query Params:** `page`, `limit`, `type` (`Income`|`Expense`), `category`, `paymentMode`, `from`, `to`, `startDate`, `endDate`, `relatedProjectId`, `relatedMeetingId`, `relatedMemberId`, `isReversal` (`true`|`false`), `search`.
* **Default Sort:** `{ transactionDate: -1, createdAt: -1 }`.
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "6739f82d1a2b3c4d5e6f7a8b",
      "type": "Income",
      "category": "Subscription",
      "amount": 1000000,
      "transactionDate": "2026-06-01T00:00:00.000Z",
      "paymentMode": "Bank Transfer",
      "description": "Annual regular subscription payment",
      "payerPayee": "Rtn. Rajesh Kumar",
      "receiptNumber": "REC-2026-00001",
      "isAutoGenerated": true,
      "isReversal": false,
      "isReversed": false
    }
  ],
  "meta": {
    "total": 45,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

### 6.11 Record General Ledger Transaction
* **Method & Path:** `POST /api/v1/accounts/transactions`
* **Permission:** `accounts:manage` OR `project_expense_create`
* **Enforced Service Rule:** Users possessing `project_expense_create` without `accounts:manage` (Project Managers) may ONLY post `type: "Expense"` with a mandatory valid `relatedProjectId` for a project they created or chair.
* **Canonical Category Invariants:**
  * **Income Categories:** `Subscription` (strictly reserved for auto-generated payment records; manual posting rejected with HTTP 400), `Project`, `Sponsorship`, `Donation`, `Other Income`.
  * **Expense Categories:** `Project`, `Meeting`, `Event & Administration`, `Travel & Marketing`, `Other Expense`.
  * Type-category mismatch is rejected with HTTP 400 `VALIDATION_ERROR`.
* **Request Body:**
```json
{
  "type": "Expense",
  "category": "Project",
  "amount": 250000,
  "transactionDate": "2026-06-05",
  "paymentMode": "Bank Transfer",
  "description": "Solar inverters purchase",
  "payerPayee": "SunPower Solutions",
  "receiptDocumentUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1234/receipt.pdf",
  "relatedProjectId": "6739f82d1a2b3c4d5e6f7c99"
}
```

### 6.12 Get Transaction Details
* **Method & Path:** `GET /api/v1/accounts/transactions/:id`
* **Permission:** `accounts:read` OR `project_expense_create` (Project Manager scoped to own project-linked transactions).

### 6.13 Update Manual Ledger Transaction
* **Method & Path:** `PUT /api/v1/accounts/transactions/:id`
* **Permission:** `accounts:manage`
* **Invariants:**
  * Auto-generated payment and reversal entries are strictly immutable (HTTP 422 `IMMUTABLE_RECORD`).
  * `amount` and `type` of manual transactions are strictly immutable (HTTP 422 `TRANSACTION_TYPE_AND_AMOUNT_IMMUTABLE`).
  * Manual entries cannot be deleted via any endpoint.
  * Category must be valid for the existing transaction's `type` (HTTP 422 `INVALID_TRANSACTION_CATEGORY`).
* **Request Body:**
```json
{
  "description": "Updated narration",
  "category": "Event & Administration",
  "paymentMode": "UPI",
  "payerPayee": "Apex Stationery",
  "receiptDocumentUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1234/receipt2.pdf"
}
```

### 6.14 Reverse Manual Ledger Transaction
* **Method & Path:** `POST /api/v1/accounts/transactions/:id/reverse`
* **Permission:** `accounts:manage`
* **Invariants:**
  * Only manual entries can be reversed. Auto-generated entries reject with HTTP 422 `CANNOT_REVERSE_AUTOGENERATED`.
  * Existing reversal entries cannot be reversed (HTTP 422 `CANNOT_REVERSE_REVERSAL`).
  * A transaction can only be reversed once (HTTP 422 `ALREADY_REVERSED`, enforced by unique partial index on `relatedTransactionId`).
  * Creates an offsetting record inside an ACID transaction with identical `type` and `category`, positive integer amount in paise, `isReversal: true`, `relatedTransactionId` pointing to the original transaction, and `transactionDate = now` (Asia/Kolkata). Links (`relatedProjectId`, `relatedMeetingId`, `relatedMemberId`, `payerPayee`, `paymentMode`) are automatically copied.
* **Request Body:**
```json
{
  "reason": "Invoice cancelled by vendor due to stock unavailability"
}
```
* **Success Response (`201 Created`):** Returns the created reversal `AccountTransaction` document.

### 6.15 Get Accounting Summary (Net Reversals Applied)
* **Method & Path:** `GET /api/v1/accounts/summary`
* **Permission:** `accounts:read` (Omitted for project-scoped users; HTTP 403 `FORBIDDEN`).
* **Query Params:** `from`, `to` (Asia/Kolkata date boundaries; defaults to current fiscal year from club settings).
* **Financial Netting Formulas:**
  * $\text{Total Income} = \sum(\text{Income with } isReversal: false) - \sum(\text{Income with } isReversal: true)$
  * $\text{Total Expenses} = \sum(\text{Expense with } isReversal: false) - \sum(\text{Expense with } isReversal: true)$
  * $\text{Net Balance} = \text{Total Income} - \text{Total Expenses}$
  * Stored amounts are strictly non-negative integer paise. Derived net figures (`netBalance` and project `net`) **may be negative** whenever expenses exceed income.
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "totalIncome": 125000000,
    "totalExpenses": 84000000,
    "netBalance": 41000000,
    "categoryBreakdown": {
      "Subscription": { "income": 50000000, "expense": 0, "net": 50000000 },
      "Donation": { "income": 75000000, "expense": 0, "net": 75000000 },
      "Project": { "income": 0, "expense": 60000000, "net": -60000000 },
      "Event & Administration": { "income": 0, "expense": 24000000, "net": -24000000 }
    },
    "incomeByCategory": {
      "Subscription": 50000000,
      "Donation": 75000000
    },
    "expensesByCategory": {
      "Project": 60000000,
      "Event & Administration": 24000000
    },
    "projectWise": [
      {
        "projectId": "6739f82d1a2b3c4d5e6f7c99",
        "projectTitle": "Rural Solar Initiative",
        "income": 0,
        "expense": 250000,
        "net": -250000
      }
    ]
  }
}
```

### 6.16 Get Project Financial Summary
* **Method & Path:** `GET /api/v1/accounts/summary/project/:projectId`
* **Permission:** `accounts:read` OR `project_expense_create` (Project Manager may only view summaries for projects they created or chair).
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "projectId": "6739f82d1a2b3c4d5e6f7c99",
    "projectTitle": "Rural Solar Initiative",
    "income": 0,
    "expenses": 250000,
    "net": -250000
  }
}
```

### 6.17 Reconcile Financial Balances Integrity Check
* **Method & Path:** `POST /api/v1/accounts/reconcile`
* **Permission:** `accounts:manage`
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "subscriptionsChecked": 142,
    "discrepanciesFound": 0,
    "status": "HEALTHY"
  }
}
```

---

## 7. Projects & Meetings (`/api/v1/projects`, `/api/v1/meetings`)

### 7.1 List All Projects
* **Method & Path:** `GET /api/v1/projects`
* **Permission:** `projects:read`
* **Query Parameters:** `page`, `limit`, `status` (`Upcoming`, `Ongoing`, `Completed`), `isApprovedForWebsite` (`true`/`false`), `search` (text search on `title`).
* **Response:** Array of project documents. Each document includes server-computed booleans `canEdit` and `canDelete` derived from the caller's role, permissions, ownership/chairmanship, and website approval lock status. If the caller has `accounts:read`, includes derived `actualIncome` and `actualExpense` net of reversals.

### 7.2 Create Project
* **Method & Path:** `POST /api/v1/projects`
* **Permission:** `projects:create`
* **Request Body:**
```json
{
  "title": "Rural Drinking Water Initiative",
  "category": "Community Health",
  "description": "<p>Installation of 5 solar filtration plants.</p>",
  "chairmanId": "6739f82d1a2b3c4d5e6f7b10",
  "startDate": "2026-12-01T00:00:00.000Z",
  "endDate": "2026-12-15T00:00:00.000Z",
  "startTime": "10:00",
  "endTime": "16:00",
  "venue": "Kolar Rural District",
  "beneficiaryCount": 1200,
  "manHours": 180.5,
  "sponsors": [
    {
      "name": "Rotary Global Grant",
      "logoUrl": "https://res.cloudinary.com/club/image/upload/v1/sponsor1.png",
      "description": "Clean water initiative matching grant"
    }
  ],
  "budgetedIncome": 50000000,
  "budgetedExpense": 35000000,
  "photos": ["https://res.cloudinary.com/club/image/upload/v1/water1.jpg"],
  "documents": ["https://res.cloudinary.com/club/image/upload/v1/proposal.pdf"],
  "isApprovedForWebsite": false
}
```

### 7.3 Get Project Details
* **Method & Path:** `GET /api/v1/projects/:id`
* **Permission:** `projects:read`
* **Response:** Project document including server-computed booleans `canEdit` and `canDelete`. If the caller has `accounts:read`, includes derived `actualIncome` and `actualExpense` net of reversals.

### 7.4 Update Project Details & Public Toggle
* **Method & Path:** `PUT /api/v1/projects/:id`
* **Permission:** `projects:update`
* **Scope Rules:** Project Manager may edit only projects they created or chair, and only while unapproved (`isApprovedForWebsite: false`). If approved, returns 403 `PROJECT_LOCKED_APPROVED`.

### 7.5 Delete Project (Soft Delete)
* **Method & Path:** `DELETE /api/v1/projects/:id`
* **Permission:** `projects:delete`
* **Scope Rules:** Project Manager may soft-delete only unapproved projects they created or chair. Soft delete sets `isDeleted: true`; ledger transactions remain intact.

### 7.6 List All Meetings
* **Method & Path:** `GET /api/v1/meetings`
* **Permission:** `meetings:read`
* **Query Parameters:** `page`, `limit`, `meetingType` (`Regular`, `Board`, `AGM`, `Fellowship`, `Committee`), `startDate`, `endDate`, `isApprovedForWebsite`, `search` (text search on `title` or `minutesOfMeeting`).

### 7.7 Create Meeting Record
* **Method & Path:** `POST /api/v1/meetings`
* **Permission:** `meetings:manage`
* **Request Body:**
```json
{
  "title": "Weekly Fellowship Meeting #15",
  "meetingType": "Regular",
  "meetingDate": "2026-11-25T00:00:00.000Z",
  "startTime": "19:00",
  "endTime": "21:00",
  "venue": "Club House Emerald Hall",
  "description": "Discussion on annual gala",
  "minutesOfMeeting": "<p>Meeting commenced with invocation.</p>",
  "guests": [
    {
      "name": "John Doe",
      "designation": "Past District Secretary",
      "organization": "Rotary District 3190",
      "invitedBy": "Rtn. Arvind Swaminathan"
    }
  ],
  "specialGuests": [
    {
      "name": "Hon. Mayor Jane Smith",
      "designation": "City Mayor",
      "organization": "Municipal Corporation",
      "invitedBy": "Club President"
    }
  ],
  "sponsors": [
    {
      "name": "Apex Fellowship Foundation",
      "logoUrl": "https://res.cloudinary.com/club/image/upload/v1/fellowship.png",
      "description": "Meeting dinner fellowship host"
    }
  ],
  "photos": ["https://res.cloudinary.com/club/image/upload/v1/m1.jpg"],
  "documents": ["https://res.cloudinary.com/club/image/upload/v1/agenda.pdf"],
  "isApprovedForWebsite": false
}
```

### 7.8 Get Meeting Record & Minutes
* **Method & Path:** `GET /api/v1/meetings/:id`
* **Permission:** `meetings:read`
* **Response:** Meeting record including `minutesOfMeeting` and derived `attendanceCounts: { total, present, excused, absent }`.

### 7.9 Update Meeting Record & Minutes
* **Method & Path:** `PUT /api/v1/meetings/:id`
* **Permission:** `meetings:manage`
* **Request Body:**
```json
{
  "minutesOfMeeting": "<p>Meeting adjourned at 21:00 with vote of thanks.</p>",
  "isApprovedForWebsite": true
}
```

### 7.10 Submit Meeting Attendance Checklist
* **Method & Path:** `POST /api/v1/meetings/:id/attendance`
* **Permission:** `meetings:manage`
* **Request Body:**
```json
{
  "attendance": [
    {
      "memberId": "6739f82d1a2b3c4d5e6f7b10",
      "status": "Present",
      "notes": "Arrived on time"
    },
    {
      "memberId": "6739f82d1a2b3c4d5e6f7b11",
      "status": "Excused",
      "notes": "Prior travel"
    }
  ]
}
```
* **Validation:** Rejects duplicates with 422 `DUPLICATE_ATTENDANCE_MEMBER`. Rejects unknown members with 422 `MEMBER_NOT_FOUND`. Rejects deactivated members with 422 `MEMBER_DEACTIVATED`.

### 7.11 Member Attendance Summary Aggregation
* **Method & Path:** `GET /api/v1/members/:id/attendance-summary`
* **Permission:** `members:read`
* **Response:** `{ memberId, firstName, lastName, status, meetingsCounted, present, excused, absent, percentage }`.

### 7.12 Delete Meeting (Soft Delete)
* **Method & Path:** `DELETE /api/v1/meetings/:id`
* **Permission:** `meetings:delete`

---

## 8. Dynamic Pages, News & Enquiries (`/api/v1/pages`, `/api/v1/news`, `/api/v1/enquiries`)

### 8.1 List Dynamic CMS Pages
* **Method & Path:** `GET /api/v1/pages`
* **Permission:** `pages:read`
* **Query Parameters:** `page` (int, default 1), `limit` (int, default 20), `status` (`Draft`, `Published`, `Archived`), `search` (string).
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "6739f82d1a2b3c4d5e6f7b10",
      "title": "Scholarship Fund",
      "slug": "scholarship-fund",
      "contentHtml": "<p>Empowering local students through education scholarships.</p>",
      "heroImageUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1/pages/scholarship.jpg",
      "gallery": [],
      "buttons": [{ "label": "Apply Now", "url": "https://example.com/apply" }],
      "seo": { "metaTitle": "Scholarship Fund", "metaDescription": "Apply for annual youth scholarships." },
      "status": "Published",
      "publishedAt": "2026-11-19T10:00:00.000Z",
      "createdBy": "6739f82d1a2b3c4d5e6f7a01",
      "createdAt": "2026-11-19T09:00:00.000Z"
    }
  ],
  "pagination": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
}
```

### 8.2 Create Dynamic Page
* **Method & Path:** `POST /api/v1/pages`
* **Permission:** `pages:manage`
* **Request Body:**
```json
{
  "title": "About Our Heritage",
  "slug": "about-our-heritage",
  "contentHtml": "<p>Established in 1965, serving the community for decades.</p>",
  "heroImageUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1/pages/heritage.jpg",
  "gallery": [],
  "buttons": [{ "label": "Contact Us", "url": "mailto:info@rotaryclub.org" }],
  "seo": {
    "metaTitle": "Our Heritage",
    "metaDescription": "Decades of community service and leadership."
  },
  "status": "Draft"
}
```
* **Validation & Errors:**
  * Auto-generates slug from title if missing.
  * Rejects reserved slugs (`admin`, `api`, `login`, `news`, `projects`, `members`, `meetings`, `contact`, `about`, `pages`) with 400 `RESERVED_SLUG`.
  * Rejects duplicate slugs with 409 `SLUG_EXISTS`.
  * Rich-text `contentHtml` is server-sanitized before persistence.

### 8.3 Get Dynamic Page Details
* **Method & Path:** `GET /api/v1/pages/:id`
* **Permission:** `pages:read`
* **Errors:** 404 `PAGE_NOT_FOUND` if ID does not exist.

### 8.4 Update Dynamic Page
* **Method & Path:** `PUT /api/v1/pages/:id`
* **Permission:** `pages:manage`
* **Validation & Errors:** 404 `PAGE_NOT_FOUND`, 400 `RESERVED_SLUG`, 409 `SLUG_EXISTS`. Stamped `publishedAt = now()` if transitioning to `Published` for the first time.

### 8.5 Delete Dynamic Page (Soft Delete)
* **Method & Path:** `DELETE /api/v1/pages/:id`
* **Permission:** `pages:manage`
* **Behavior:** Sets `status = 'Archived'`. Never removes document from MongoDB. Returns HTTP 200 with archived document.

### 8.6 List News Articles
* **Method & Path:** `GET /api/v1/news`
* **Permission:** `news:read`
* **Query Parameters:** `page` (int, default 1), `limit` (int, default 20), `status`, `category`, `tag`, `search`.

### 8.7 Create News Article
* **Method & Path:** `POST /api/v1/news`
* **Permission:** `news:manage`
* **Request Body:**
```json
{
  "title": "Annual Charity Gala 2026",
  "slug": "annual-charity-gala-2026",
  "featuredImageUrl": "https://res.cloudinary.com/club_cloud/image/upload/v1/news/gala.jpg",
  "contentHtml": "<p>Join us for an unforgettable evening celebrating our fellowship.</p>",
  "category": "Events",
  "tags": ["gala", "fundraiser", "rotary"],
  "status": "Draft"
}
```
* **Validation & Errors:**
  * `authorId` defaults to calling `req.user._id` if omitted.
  * Tags are automatically normalized (lowercase, trimmed, deduplicated, max 10).
  * Auto-generates slug from title if omitted; reserved slugs rejected with 400 `RESERVED_SLUG`; duplicate slugs return 409 `SLUG_EXISTS`.

### 8.8 Get News Article Details
* **Method & Path:** `GET /api/v1/news/:id`
* **Permission:** `news:read`
* **Errors:** 404 `ARTICLE_NOT_FOUND`.

### 8.9 Update News Article
* **Method & Path:** `PUT /api/v1/news/:id`
* **Permission:** `news:manage`
* **Validation & Errors:** 404 `ARTICLE_NOT_FOUND`, 400 `RESERVED_SLUG`, 409 `SLUG_EXISTS`. Stamped `publishedAt` on first publish.

### 8.10 Delete News Article (Soft Delete)
* **Method & Path:** `DELETE /api/v1/news/:id`
* **Permission:** `news:manage`
* **Behavior:** Sets `status = 'Archived'`. Never removes document from MongoDB. Returns HTTP 200 with archived document.

### 8.11 List Public Inquiries
* **Method & Path:** `GET /api/v1/enquiries`
* **Permission:** `enquiries:read`
* **RBAC:** Super Admin, Club Admin, Content Manager. (Accounts Manager and Project Manager receive 403 `FORBIDDEN`).
* **Query Parameters:** `page`, `limit`, `status`, `search`.

### 8.12 Get Inquiry Details
* **Method & Path:** `GET /api/v1/enquiries/:id`
* **Permission:** `enquiries:read`
* **Errors:** 404 `ENQUIRY_NOT_FOUND`.

### 8.13 Update Inquiry Status & Append Note
* **Method & Path:** `PATCH /api/v1/enquiries/:id/status`
* **Permission:** `enquiries:manage`
* **RBAC:** Super Admin and Club Admin only. (Content Manager, Accounts Manager, and Project Manager receive 403 `FORBIDDEN`).
* **Request Body:**
```json
{
  "status": "In Progress",
  "note": "Spoke with prospect on phone. Invited to upcoming regular meeting."
}
```
* **Audit & Attribution Invariant:**
  * Appends `{ authorId, authorName, note, createdAt }` to `notes` array.
  * `authorName` is strictly resolved from member display name or role name; staff email address is **NEVER** stored.
  * Zero delete or admin create routes exist.

---

## 9. File Uploads & Dashboard (`/api/v1/uploads`, `/api/v1/dashboard`)

### 9.1 Upload Media Asset
* **Method & Path:** `POST /api/v1/uploads`
* **Permission:** `uploads:create`
* **Content-Type:** `multipart/form-data`
* **Payload:**
  * `file`: Single binary stream $\le 5$ MB.
  * `folder`: Target folder string (`members`, `projects`, `meetings`, `news`, `pages`, `receipts`, `club`).
* **Format Restrictions:**
  * PDF files are permitted **ONLY** in folders: `receipts`, `projects`, `meetings`.
  * All other folders accept images only (`image/jpeg`, `image/png`, `image/webp`).
* **Execution & Verification Pipeline (Strict Order):**
  1. `authenticate` (JWT bearer verification).
  2. `mustChangePasswordGate` (Mandatory password change enforcement).
  3. `requirePermission('uploads:create')` (RBAC gate).
  4. `uploadLimiter` (Per-user rate limit).
  5. Multer size limiter (5MB max; rejects $>5$MB with 413 `FILE_TOO_LARGE`).
  6. Folder allowlist verification (Rejects invalid folder with 400 `INVALID_FOLDER`).
  7. Magic-byte inspection via `file-type` (Rejects spoofed extensions with 415 `UNSUPPORTED_MEDIA_TYPE`).
  8. Storage adapter execution (Generates server-side random UUID public ID; uploads to Cloudinary without writing to disk).
* **Success Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "url": "https://res.cloudinary.com/club_cloud/image/upload/v1/club_mgmt_dev/members/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.webp",
    "publicId": "club_mgmt_dev/members/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "format": "webp",
    "bytes": 284100
  }
}
```

### 9.2 Get Dashboard Summary Metrics
* **Method & Path:** `GET /api/v1/dashboard/summary`
* **Permission:** `dashboard:read`
* **Behavior:** Returns sections filtered strictly by caller's verified permissions:
  * `fiscalYear`: current fiscal year label (e.g. `"2026-27"`).
  * `members`: `total`, `active`, `newThisFiscalYear` (requires `members:read`).
  * `dues`: `totalPayable`, `collected`, `outstandingBalance`, `overdueCount`, `outstandingMembersCount` (requires `subscriptions:read`; excludes subscriptions of Deactivated members).
  * `attentionDues`: top 5 subscriptions needing attention by Expired -> Overdue -> Partial (requires `subscriptions:read`).
  * `recentPayments`: latest 5 payments recorded (requires `payments:read`).
  * `finance`: `totalIncome`, `totalExpenses`, `netBalance` for current fiscal year (requires `accounts:read`; omitted for project-scoped users).
  * `activity`: `upcomingProjects` (next 5, requires `projects:read`), `upcomingMeetings` (next 5, requires `meetings:read`).
  * **Omitted Sections:** Sections where permissions are absent are completely omitted (absent keys), never `null`.
* **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "fiscalYear": "2026-27",
    "members": {
      "total": 45,
      "active": 42,
      "newThisFiscalYear": 6
    },
    "dues": {
      "totalPayable": 42000000,
      "collected": 35000000,
      "outstandingBalance": 7000000,
      "overdueCount": 3,
      "outstandingMembersCount": 5
    },
    "recentPayments": [
      {
        "_id": "6739f82d1a2b3c4d5e6f7a11",
        "receiptNumber": "REC-2026-27-0001",
        "amount": 1000000,
        "paymentMode": "UPI",
        "paymentDate": "2026-04-10T00:00:00.000Z",
        "isReversed": false,
        "member": {
          "_id": "6739f82d1a2b3c4d5e6f7b12",
          "firstName": "Rajesh",
          "lastName": "Kumar"
        }
      }
    ],
    "attentionDues": [
      {
        "_id": "6739f82d1a2b3c4d5e6f7d22",
        "title": "Annual Membership Dues",
        "fiscalYear": "2026-27",
        "amountPayable": 1000000,
        "amountPaid": 400000,
        "balance": 600000,
        "status": "Partial",
        "isOverdue": true,
        "dueDate": "2026-04-30T18:29:59.999Z",
        "member": {
          "_id": "6739f82d1a2b3c4d5e6f7b13",
          "firstName": "Eswer",
          "lastName": "D"
        }
      }
    ],
    "finance": {
      "totalIncome": 85000000,
      "totalExpenses": 42000000,
      "netBalance": 43000000
    },
    "activity": {
      "upcomingProjects": [
        {
          "_id": "6739f82d1a2b3c4d5e6f7c99",
          "title": "Rural Solar Initiative",
          "category": "Community Service",
          "startDate": "2026-06-01T00:00:00.000Z",
          "status": "Upcoming",
          "venue": "Village High School"
        }
      ],
      "upcomingMeetings": [
        {
          "_id": "6739f82d1a2b3c4d5e6f7e10",
          "title": "June Regular Meeting",
          "meetingType": "Regular",
          "meetingDate": "2026-06-20T00:00:00.000Z",
          "startTime": "18:30",
          "endTime": "20:00",
          "venue": "Rotary Center"
        }
      ]
    }
  }
}
```

---

## 10. Public Website REST Endpoints (`/api/v1/public`)

All public endpoints are unauthenticated, cached in-memory with a 500-entry LRU cap, invalidated on administrative writes, and strictly return the whitelist projections specified in PRD Section 8. Mounted at `/api/v1/public`.

### 10.1 Get Public Club Profile
* **Method & Path:** `GET /api/v1/public/settings`
* **Response Shape:**
```json
{
  "success": true,
  "data": {
    "clubName": "Apex Lions Club",
    "motto": "Service Above Self • We Serve",
    "logoUrl": "https://res.cloudinary.com/...",
    "email": "contact@apexlions.org",
    "phone": "+91 98765 43210",
    "address": "Community Hall, Main Road, Pune, Maharashtra 411001",
    "contactPerson": "Ramesh Kulkarni",
    "officeInfo": "Open Mon-Fri 10:00 AM - 5:00 PM",
    "websiteUrl": "https://apexlions.org",
    "socialLinks": {},
    "googleMapsUrl": "https://maps.google.com/..."
  }
}
```

### 10.2 Get Approved Member Directory
* **Method & Path:** `GET /api/v1/public/members`
* **Query Parameters (Whitelist):** `page` (int, default: 1), `limit` (int, default: 20, max: 50), `search` (string)
* **Filter:** `{ isApprovedForWebsite: true, status: "Active" }`
* **Guaranteed Sanitization:** Zero internal `_id`, phone numbers, emails, dates of birth, wedding anniversaries, addresses, custom fields, or notes are returned.
* **Response Item Shape:**
```json
{
  "firstName": "Deepak",
  "lastName": "Sharma",
  "title": "Dr.",
  "clubRole": "Past President",
  "businessName": "Sharma Health Diagnostics",
  "businessClassification": "Healthcare & Pathology",
  "profilePhotoUrl": "https://res.cloudinary.com/..."
}
```

### 10.3 Get Public Projects Showcase
* **Method & Path:** `GET /api/v1/public/projects`
* **Query Parameters (Whitelist):** `page` (int, default: 1), `limit` (int, default: 20, max: 50), `status` (enum: `Upcoming`, `Ongoing`, `Completed`)
* **Filter:** `{ isApprovedForWebsite: true, isDeleted: false }`
* **Chairman Resolution:** Resolves `chairmanName` on server from member record; never returns `chairmanId`.
* **Field Shapes:**
  * `sponsors`: Array of objects `[{ name: String, logoUrl: String, description: String }]`; defaults to empty array `[]`.
* **Guaranteed Sanitization:** Zero budgets (`budgetedIncome`, `budgetedExpense`), actuals, remarks, internal documents, or creator references.

### 10.4 Get Public Project Detail
* **Method & Path:** `GET /api/v1/public/projects/:id`
* **Response Item Shape:**
```json
{
  "success": true,
  "data": {
    "_id": "673b64f33190d23fb5cb4022",
    "title": "Clean Water For All Initiative",
    "category": "Community Service",
    "description": "<p>Installing 10 community water filtration plants in rural schools.</p>",
    "venue": "Taluka Primary Schools",
    "startDate": "2026-08-01T00:00:00.000Z",
    "endDate": "2026-09-30T00:00:00.000Z",
    "startTime": "09:00",
    "endTime": "17:00",
    "status": "Ongoing",
    "photos": ["https://res.cloudinary.com/..."],
    "beneficiaryCount": 5000,
    "manHours": 120.5,
    "sponsors": [
      {
        "name": "Rotary Global Grant",
        "logoUrl": "https://res.cloudinary.com/...",
        "description": "Matching grant"
      }
    ],
    "chairmanName": "Sunil Joshi"
  }
}
```

### 10.5 Get Public Meetings Calendar
* **Method & Path:** `GET /api/v1/public/meetings`
* **Query Parameters (Whitelist):** `page` (int, default: 1), `limit` (int, default: 20, max: 50)
* **Filter:** `{ isApprovedForWebsite: true, isDeleted: false }`
* **Field Shapes:**
  * `sponsors`: Array of objects `[{ name: String, logoUrl: String, description: String }]`; defaults to empty array `[]`.
  * `specialGuests`: Array of objects `[{ name: String, designation: String, organization: String, invitedBy: String }]`; defaults to empty array `[]`.
* **Guaranteed Sanitization:** Zero member attendance records, minutes of meeting, internal guests (`guests`), expenses, or internal documents.

### 10.6 List Published News Articles
* **Method & Path:** `GET /api/v1/public/news`
* **Query Parameters (Whitelist):** `page` (int, default: 1), `limit` (int, default: 20, max: 50), `category` (string), `search` (string)
* **Filter:** `{ status: "Published" }`

### 10.7 Get Published News Article by Slug
* **Method & Path:** `GET /api/v1/public/news/:slug`
* **Guaranteed Sanitization:** Re-sanitizes TipTap HTML body copy before delivery; resolves `authorName` safely without revealing author email or user ID.

### 10.8 Get Custom Dynamic Page by Slug
* **Method & Path:** `GET /api/v1/public/pages/:slug`
* **Filter:** `{ status: "Published" }`
* **Guaranteed Sanitization:** Re-sanitizes TipTap HTML body copy before delivery; strips internal creator IDs.

### 10.9 Ingest Public Contact Inquiry
* **Method & Path:** `POST /api/v1/public/enquiry`
* **Rate Limit:** 5 requests per 15 minutes per IP.
* **Fields:** `name` (required, max 60 chars), `email` (required, valid email), `phone` (optional), `subject` (required, max 100 chars), `message` (required, max 1000 chars), `website_hp` (optional honeypot).
* **Request Body:**
```json
{
  "name": "Deepak Sharma",
  "email": "deepak@gmail.com",
  "phone": "+91 99887 76655",
  "subject": "Membership Application",
  "message": "Interested in joining the community service committee.",
  "website_hp": ""
}
```
* **Honeypot Invariant:** If `website_hp` contains any text, submission is silently dropped with `200 OK`.
* **Response Envelope:** Returns only `{ "success": true, "message": "Enquiry submitted successfully." }` with zero echoed fields and no database `_id`.

---

## 11. Environment Configuration

| Variable Key | Type | Example / Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `String` | `production` \| `development` \| `test` |
| `PORT` | `Number` | `5000` |
| `MONGODB_URI` | `String` | `mongodb+srv://user:pass@cluster.mongodb.net/club_db` |
| `JWT_ACCESS_SECRET` | `String` | High-entropy 64-character secret for signing access tokens |
| `REFRESH_TOKEN_PEPPER`| `String` | Secret pepper for SHA-256 refresh token hashing |
| `ADMIN_URL` | `String` | `https://admin.ourclub.org` (CORS authorized origin) |
| `WEBSITE_URL` | `String` | `https://ourclub.org` (CORS authorized origin) |
| `CLOUDINARY_CLOUD_NAME`| `String`| Cloudinary cloud identification name |
| `CLOUDINARY_API_KEY` | `String` | Cloudinary API Key |
| `CLOUDINARY_API_SECRET`| `String`| Cloudinary API Secret |
| `CLOUDINARY_FOLDER_PREFIX`|`String`| `ourclub_prod` (Dynamic storage root) |
| `SUPER_ADMIN_EMAIL` | `String` | `admin@ourclub.org` (Idempotent seed account) |
| `SUPER_ADMIN_PASSWORD` | `String` | `change_me_strong_password` |
