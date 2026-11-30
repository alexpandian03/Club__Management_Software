# Club Management Software — Production Deployment Guide

**Document Status:** Production Baseline  
**Target Environment:** Vercel (Frontends) + Render (Backend API) + MongoDB Atlas (Replica Set Database) + Cloudinary (Media CDN)  
**Node.js Runtime:** Node.js 22 LTS  

---

## 1. Architectural Topology Overview

The application utilizes a distributed hosting architecture separating frontend static assets, an API application server, database, and media storage.

```mermaid
flowchart TD
    subgraph Users["End Users & Club Administrators"]
        BrowserAdmin["Administrator Browser<br/>(admin.ourclub.org)"]
        BrowserPublic["Public Visitor Browser<br/>(ourclub.org)"]
    end

    subgraph Vercel["Vercel Edge Network"]
        VercelAdmin["Vercel Project: admin<br/>Vite React SPA<br/>Root: client/admin"]
        VercelWebsite["Vercel Project: website<br/>Vite React SPA<br/>Root: client/website"]
    end

    subgraph Render["Render Cloud"]
        subgraph SingleInstance["Render Web Service (Single Instance)"]
            ExpressAPI["Express API Server (Node 22 LTS)<br/>Root: server | Port 5000<br/>Trust Proxy: 2"]
            InMemCache["In-Memory Caches & Guards<br/>- RBAC Cache (60s)<br/>- Public Cache (60s)<br/>- ClubSettings Cache (60s)<br/>- Progressive Lockout"]
        end
    end

    subgraph DataTier["Data & Media Infrastructure"]
        Atlas["MongoDB Atlas M10+<br/>3-Node Replica Set<br/>ACID Transactions<br/>Automated PITR Backups"]
        Cloudinary["Cloudinary CDN<br/>Prefix: club_prod/<br/>Member Photos, Receipts, Hero Images"]
    end

    BrowserAdmin -->|"HTTPS GET /"| VercelAdmin
    BrowserPublic -->|"HTTPS GET /"| VercelWebsite

    BrowserAdmin -->|"HTTPS /api/v1/* (Same-Origin Cookie)"| VercelAdmin
    BrowserPublic -->|"HTTPS /api/v1/*"| VercelWebsite

    VercelAdmin -->|"Reverse Proxy Rewrite (/api/:path*)"| ExpressAPI
    VercelWebsite -->|"Reverse Proxy Rewrite (/api/:path*)"| ExpressAPI

    ExpressAPI -->|"Mongoose 8 Connection Pool"| Atlas
    ExpressAPI -->|"Signed API Uploads & Delivery"| Cloudinary
```

### Core Invariants & Security Guarantees
1. **Strict Single-Instance API Constraint:**  
   The backend Express server MUST run as a **single web service instance** on Render. The application relies on in-memory caches (RBAC permissions, public data cache, `getClub()` singleton cache) and in-memory sequential concurrency guards without requiring Redis in Phase 1.
2. **Same-Origin Refresh Cookie Delivery:**  
   Vercel reverse proxies `/api/*` upstream to Render. Because the browser communicates exclusively with the frontend domain, the refresh token cookie (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/v1/auth`, and **no `Domain` attribute**) is delivered strictly as a first-party, same-origin cookie. It is completely immune to third-party cookie restrictions (Safari ITP and Chrome Privacy Sandbox).
3. **Double Reverse Proxy Trust (`trust proxy 2`):**  
   HTTP requests traverse two reverse proxies before reaching Express: Vercel Edge Proxy $\rightarrow$ Render Ingress Proxy $\rightarrow$ Node.js process. Setting `app.set('trust proxy', 2)` enables Express to extract the true client IP address for progressive rate limiting and lockout enforcement.
4. **Zero Client-Side Token Storage:**  
   Access JWT tokens are stored solely in frontend React memory (JavaScript closure). No tokens are ever written to `localStorage`, `sessionStorage`, or unhashed storage.
5. **Fail-Fast Security Validation:**  
   The server runs `validateEnvSecurity` at startup (`server/src/config/envValidator.js`). If `NODE_ENV === 'production'` and any secret is missing, shorter than 32 characters, or using development placeholder strings, the server aborts execution immediately.

---

## 2. Step 1: MongoDB Atlas Production Cluster Setup

MongoDB Atlas provides the managed database replica set required for multi-document ACID transactions.

### 2.1 Cluster Creation
1. Log in to [MongoDB Atlas Console](https://cloud.mongodb.com/).
2. Select your Organization and Project (or create a new project: `Club-Management-Production`).
3. Click **Create Cluster** / **Deploy Cluster**:
   - **Cluster Type:** Dedicated **M10** or higher is recommended for production (supports automated Point-in-Time Recovery and guaranteed IOPs). For staging/pre-production, an **M0** (Free) or **M2/M5** shared tier can be used, provided it is configured as a replica set.
   - **Cloud Provider & Region:** Choose the region geographically closest to your Render service (e.g., AWS `ap-south-1` Mumbai or `ap-southeast-1` Singapore).
   - **Cluster Name:** `club-management-cluster`.
4. Click **Create Deployment**.

### 2.2 Database User Configuration
1. In the Atlas sidebar under **Security**, click **Database Access**.
2. Click **Add New Database User**:
   - **Authentication Method:** Password.
   - **Username:** `club_prod_user`.
   - **Password:** Generate a high-entropy password (minimum 32 characters).
   > [!IMPORTANT]
   > **URL-Encoding Special Characters in Passwords:**  
   > If your generated password contains characters such as `@`, `:`, `/`, `?`, `#`, `[`, `]`, or `%`, you **MUST URL-encode** the password (e.g. `@` becomes `%40`, `/` becomes `%2F`) before placing it in the connection string. Failing to do so will cause Mongoose connection parsing failures (`URI malformed`).
   - **Database User Privileges:** Select **Read and write to any database** (or assign custom role restricting access to `club_prod`).
   - Click **Add User**.

### 2.3 Network Access Configuration
1. In the Atlas sidebar under **Security**, click **Network Access**.
2. Click **Add IP Address**:
   - Render dynamically provisions outgoing IP addresses. To allow Render services to connect, select **Allow Access from Anywhere** (`0.0.0.0/0`).
   - **Comment:** `Render API Web Service Egress`.
   - Click **Confirm**.

### 2.4 Connection String Retrieval
1. Under **Deployment**, click **Database**.
2. On your cluster, click **Connect** $\rightarrow$ **Drivers**:
   - **Driver:** Node.js, Version: `6.7 or later`.
   - Copy the SRV connection URI:
     ```text
     mongodb+srv://club_prod_user:<PASSWORD>@club-management-cluster.xxxx.mongodb.net/club_prod?retryWrites=true&w=majority
     ```
   - Replace `<PASSWORD>` with your URL-encoded user password. Replace database name with `club_prod`.

---

## 3. Step 2: Cloudinary Media Storage Setup

Cloudinary hosts member avatars, project media, and Rich Text TipTap images.

1. Log in to [Cloudinary Console](https://cloudinary.com/console).
2. From the **Dashboard**, record:
   - **Cloud Name** (e.g. `dxyxxxxxx`)
   - **API Key** (e.g. `123456789012345`)
   - **API Secret** (e.g. `abcdefghijklmnopqrstuvwxyz_123`)
3. Determine your isolated production folder prefix:
   ```text
   CLOUDINARY_FOLDER_PREFIX=club_prod
   ```
   > [!WARNING]
   > Do NOT share the folder prefix between staging and production. Isolating production media under `club_prod/` prevents staging tests from overwriting real club assets.
4. Verify Settings $\rightarrow$ **Security**:
   - Ensure "PDF and ZIP files delivery" is allowed if PDF receipts are uploaded.

---

## 4. Step 3: Render Deployment (Backend API)

The backend Express application runs on Render as a managed Node.js Web Service.

### 4.1 Create Web Service
1. Log in to [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** $\rightarrow$ **Web Service**.
3. Connect your Git repository: `Club_Management_Software`.
4. Configure Service Settings:
   - **Name:** `club-management-api`
   - **Region:** Same as or closest to your MongoDB Atlas cluster (e.g., Singapore or Frankfurt).
   - **Branch:** `main` (or `master`).
   - **Root Directory:** `server` *(CRITICAL: Must be `server`, not the repository root)*.
   - **Runtime:** `Node`.
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance Type:** **Starter** or **Standard** (Paid instance recommended).
     > [!TIP]
     > **Render Free Tier Warning:** Free tier instances spin down after 15 minutes of inactivity, resulting in a 30–50 second cold start delay on subsequent requests. For a production club portal where real-time payments and attendance check-ins occur, the paid Starter tier ($7/month) keeps the service continuously online with zero cold starts.
   - **Health Check Path:** `/api/v1/health`  
     Render will ping this path and only route production traffic when the server responds with HTTP 200.

### 4.2 Configure Environment Variables in Render
In the **Environment** tab of your Render Web Service, add the following variables:

| Key | Example Value / Description | Sensitive? |
| :--- | :--- | :---: |
| `NODE_ENV` | `production` | No |
| `PORT` | `5000` | No |
| `MONGODB_URI` | `mongodb+srv://club_prod_user:...@cluster.mongodb.net/club_prod?retryWrites=true&w=majority` | **YES** |
| `JWT_ACCESS_SECRET` | *(64-character random hex string)* | **YES** |
| `REFRESH_TOKEN_PEPPER` | *(64-character random hex string)* | **YES** |
| `REFRESH_TOKEN_TTL_DAYS` | `30` *(Session inactivity lifetime in days, 1–90; default `30`)* | No |
| `REFRESH_ROTATION_GRACE_SECONDS` | `10` *(Grace window 0–30s for concurrent same-UA refresh; 0 disables)* | No |
| `ACCESS_TOKEN_TTL_SECONDS` | *(Dev/test only; refused below `900` in production)* | No |
| `ADMIN_URL` | `https://admin.ourclub.org` (or `https://<admin-app>.vercel.app`) | No |
| `WEBSITE_URL` | `https://ourclub.org` (or `https://<website-app>.vercel.app`) | No |
| `CLOUDINARY_CLOUD_NAME` | *(Your Cloudinary Cloud Name)* | No |
| `CLOUDINARY_API_KEY` | *(Your Cloudinary API Key)* | **YES** |
| `CLOUDINARY_API_SECRET` | *(Your Cloudinary API Secret)* | **YES** |
| `CLOUDINARY_FOLDER_PREFIX` | `club_prod` | No |
| `SUPER_ADMIN_EMAIL` | `admin@ourclub.org` | No |
| `SUPER_ADMIN_PASSWORD` | *(Generated one-time initial password)* | **YES** |
| `MAIL_HOST` | `smtp.example.com` | No |
| `MAIL_PORT` | `587` | No |
| `MAIL_USER` | *(Your SMTP username)* | **YES** (if SMTP enabled) |
| `MAIL_PASS` | *(Your SMTP password)* | **YES** (if SMTP enabled) |
| `MAIL_FROM` | `"Club Management <noreply@ourclub.org>"` | No |
| `MAIL_MODE` | `live` (default in production) or `test` (default in non-prod) | No |
| `MAIL_TEST_REDIRECT` | `dev-sink@ourclub.org` (redirect target when `MAIL_MODE=test`) | No |
| `ENABLE_SCHEDULER` | `true` on **single instance only** to enable 09:00 IST reminders | No |

5. Click **Create Web Service**. Wait for the initial deployment build to succeed.
6. Note the deployed backend URL: `https://club-management-api.onrender.com`.

---

## 5. Step 4: Vercel Deployments (Admin Portal & Public Website)

The two frontends are deployed as separate projects on Vercel to guarantee isolation and independent scaling.

### 5.1 Project 1: Admin Portal (`client/admin`)
1. Log in to [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **Add New...** $\rightarrow$ **Project**.
3. Import the `Club_Management_Software` repository.
4. Configure Project:
   - **Project Name:** `club-admin-portal`
   - **Framework Preset:** `Vite`
   - **Root Directory:** Click **Edit** $\rightarrow$ select `client/admin` $\rightarrow$ click **Continue**.
   - **Build and Output Settings:**
     - Build Command: `npm run build`
     - Output Directory: `dist`
     - Install Command: `npm install`
   - **Environment Variables:**
     - Key: `VITE_API_BASE`
     - Value: `/api/v1`
5. **Verify `client/admin/vercel.json` Destination:**  
   Ensure that the rewrite destination in `client/admin/vercel.json` matches your Render URL:
   ```json
   {
     "rewrites": [
       {
         "source": "/api/:path*",
         "destination": "https://club-management-api.onrender.com/api/:path*"
       },
       {
         "source": "/(.*)",
         "destination": "/index.html"
       }
     ]
   }
   ```
6. Click **Deploy**.
7. In project settings, assign your custom domain (e.g. `admin.ourclub.org`). Note this URL.

### 5.2 Project 2: Public Website (`client/website`)
1. In Vercel Dashboard, click **Add New...** $\rightarrow$ **Project**.
2. Import the same `Club_Management_Software` repository.
3. Configure Project:
   - **Project Name:** `club-public-website`
   - **Framework Preset:** `Vite`
   - **Root Directory:** Click **Edit** $\rightarrow$ select `client/website` $\rightarrow$ click **Continue**.
   - **Build and Output Settings:**
     - Build Command: `npm run build`
     - Output Directory: `dist`
     - Install Command: `npm install`
   - **Environment Variables:**
     - Key: `VITE_API_BASE`
     - Value: `/api/v1`
5. **Verify `client/website/vercel.json` Destination:**  
   Ensure that the rewrite destination in `client/website/vercel.json` matches your Render URL:
   ```json
   {
     "rewrites": [
       {
         "source": "/api/:path*",
         "destination": "https://club-management-api.onrender.com/api/:path*"
       },
       {
         "source": "/(.*)",
         "destination": "/index.html"
       }
     ]
   }
   ```
6. Click **Deploy**.
7. In project settings, assign your custom domain (e.g. `ourclub.org`). Note this URL.

### 5.3 Synchronize CORS URLs in Render
Now that the Vercel domains are established:
1. Return to **Render Dashboard** $\rightarrow$ `club-management-api` $\rightarrow$ **Environment**.
2. Verify or update:
   - `ADMIN_URL`: `https://admin.ourclub.org` (or `https://club-admin-portal.vercel.app`)
   - `WEBSITE_URL`: `https://ourclub.org` (or `https://club-public-website.vercel.app`)
3. Click **Save Changes**. Render will redeploy with the exact CORS whitelist.

---

## 6. Step 5: Database Seeding & First Super Admin Initialization

Before normal operations commence, system roles and the initial Super Admin account must be seeded into MongoDB.

### 6.1 Execute the Production Seed Script
1. In the **Render Dashboard**, open your `club-management-api` Web Service.
2. Click the **Shell** tab (opens a secure SSH console to the running container).
3. Execute the database seed command:
   ```bash
   npm run seed
   ```
4. Confirm the logged output:
   ```text
   {"level":30,"msg":"--- Commencing Database Seeding ---"}
   {"level":30,"msg":"Seeded Role: Super Admin"}
   {"level":30,"msg":"Seeded Role: Club Admin"}
   {"level":30,"msg":"Seeded Role: Accounts Manager"}
   {"level":30,"msg":"Seeded Role: Project Manager"}
   {"level":30,"msg":"Seeded Role: Content Manager"}
   {"level":30,"msg":"Seeded default ClubSettings singleton document."}
   {"level":30,"msg":"Seeded initial Super Admin account (mustChangePassword = true)."}
   {"level":30,"msg":"--- Database Seeding Complete ---"}
   ```
   > [!NOTE]
   > The seed script is completely **idempotent**. If roles or the Super Admin already exist, it will not overwrite or duplicate them.

### 6.2 First Super Admin Login & Mandatory Password Change
1. Open your browser and navigate to the Admin Portal URL: `https://admin.ourclub.org/login`.
2. Enter the seed credentials:
   - **Email:** The value configured in `SUPER_ADMIN_EMAIL`.
   - **Password:** The value configured in `SUPER_ADMIN_PASSWORD`.
3. Click **Sign In**.
4. **Mandatory Security Intercept:**  
   The server returns `mustChangePassword: true`. All protected APIs will reject requests with HTTP 403 `PASSWORD_CHANGE_REQUIRED` until changed. The UI immediately displays the **Change Password Modal**.
5. Enter a new, permanent password satisfying the security policy:
   - Minimum 8 characters.
   - At least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol.
6. Click **Update Password**.
7. The account status updates (`mustChangePassword: false`), and you are redirected to the Admin Dashboard.
8. Navigate to **Settings** $\rightarrow$ **Club Profile**:
   - Update the real Club Name, Registration Number, Contact Email, Phone, Address, and Fiscal Year Start Month.

---

## 7. Environment Variables & Secrets Reference

### 7.1 Dashboard Variables Checklist (Names-Only)
Ensure every one of these variables is set in your Render service environment:
- `NODE_ENV`
- `PORT`
- `MONGODB_URI`
- `JWT_ACCESS_SECRET`
- `REFRESH_TOKEN_PEPPER`
- `ADMIN_URL`
- `WEBSITE_URL`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_FOLDER_PREFIX`
- `SUPER_ADMIN_EMAIL`
- `SUPER_ADMIN_PASSWORD`

Ensure these variables are set in your Vercel projects:
- `VITE_API_BASE` (Both Admin and Website projects)

### 7.2 Cryptographic Secrets Generation
Never reuse development keys or passwords. Generate high-entropy strings locally before adding them to Render:

```bash
# 1. Generate JWT_ACCESS_SECRET (256-bit / 64 hex characters)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Generate REFRESH_TOKEN_PEPPER (256-bit / 64 hex characters)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Generate initial SUPER_ADMIN_PASSWORD (random base64url string)
node -e "console.log(require('crypto').randomBytes(16).toString('base64url'))"
```

> [!CAUTION]
> **Zero Fallback in Production:**  
> If `JWT_ACCESS_SECRET` or `REFRESH_TOKEN_PEPPER` is shorter than 32 characters or uses known placeholder words (`secret`, `dev`, `test`, `pepper`), `validateEnvSecurity` will deliberately crash the server process on startup to prevent running with weak credentials.

---

## 8. Post-Deploy Smoke Test Checklist

Execute these click-by-click checks in order immediately following deployment.

| # | Test Scenario | Steps to Execute | Expected Pass Criteria |
| :---: | :--- | :--- | :--- |
| **1** | **Health Check** | Open `https://<render-url>/api/v1/health` in browser | HTTP 200 `{ status: "ok", timestamp: "..." }` returned. |
| **2** | **Initial Super Admin Login** | Navigate to `https://admin.ourclub.org/login`, enter seeded credentials | System prompts for forced password change immediately. |
| **3** | **Forced Password Change** | Submit new valid password meeting complexity rules | Success notification, password updated, dashboard loads. |
| **4** | **Refresh Cookie Inspection** | Open DevTools $\rightarrow$ Application $\rightarrow$ Cookies | Refresh cookie `refreshToken` exists under frontend origin with flags: `HttpOnly=true`, `Secure=true`, `SameSite=Strict`, `Path=/api/v1/auth`. Zero domain attribute. |
| **5** | **Zero Storage Tokens** | DevTools $\rightarrow$ Application $\rightarrow$ LocalStorage & SessionStorage | LocalStorage and SessionStorage contain **zero** auth tokens or user passwords. |
| **6** | **Silent Refresh on Reload** | Refresh browser tab (`Ctrl+F5` or `Cmd+Shift+R`) | App initializes silently via `/api/v1/auth/refresh`; user remains logged in without flickering to login screen. |
| **7** | **Role & User Creation** | Users $\rightarrow$ Create User with role `Accounts Manager` | User created; password must be changed on their first login. |
| **8** | **Member & Subscription** | Members $\rightarrow$ Create Member $\rightarrow$ Add Subscription Plan | Member created with code `MEM-0001`; subscription status is `Pending`. |
| **9** | **Atomic Payment Recording** | Subscriptions $\rightarrow$ Record Payment (₹1,000) | Payment recorded; receipt number generated as `REC-2026-00001`; status transitions dynamically to `Partial` or `Active`. |
| **10** | **Printable Receipt** | Payments $\rightarrow$ View Receipt `REC-2026-00001` $\rightarrow$ Print | Print preview renders clean receipt layout with club branding and zero extraneous UI elements. |
| **11** | **Ledger Income Sync** | Accounts $\rightarrow$ Ledger Entries | Entry exists with type `Income`, category `Subscription`, linked receipt number `REC-2026-00001`. |
| **12** | **Manual Transaction & Reversal** | Accounts $\rightarrow$ Add Transaction (Expense, Misc, ₹500) $\rightarrow$ Reverse | Reverse voucher created (`REV-2026-00001`); ledger shows offsetting reversal entry; net balance restored. |
| **13** | **Project Website Approval** | Projects $\rightarrow$ Create Project $\rightarrow$ Toggle `showOnWebsite: true` | Project is saved and approved for website display. |
| **14** | **Public Projects Verification** | Navigate to Public Website: `https://ourclub.org/projects` | Approved project appears with title and description; financial budgets and internal notes are absent. |
| **15** | **Public Enquiry Submission** | Navigate to `https://ourclub.org/contact` $\rightarrow$ Submit message | Form submits successfully; admin receives entry under Admin Portal $\rightarrow$ **Enquiries**. |
| **16** | **Honeypot Protection** | Submit contact form with hidden honeypot field filled | Submission is silently dropped; returns HTTP 200 without creating database record. |
| **17** | **CORS & Console Integrity** | Open DevTools Console on both Admin and Public sites | Zero CORS policy errors; zero 404/500 console errors; zero mixed-content warnings. |

---

## 9. Backup, Disaster Recovery & Reliability

### 9.1 MongoDB Atlas Automated Backups
1. **Continuous Cloud Backups (PITR):**
   - In Atlas Console $\rightarrow$ **Backup** tab, verify **Cloud Backup** is enabled.
   - Point-in-Time Recovery (PITR) allows restoring the database to any exact minute within the past 7 days.
2. **Snapshot Schedules:**
   - Daily snapshots retained for 7 days.
   - Weekly snapshots retained for 4 weeks.
   - Monthly snapshots retained for 12 months.

### 9.2 Restore Drill Procedure
To test backup integrity without disrupting live data:
1. In Atlas Console $\rightarrow$ **Backup** $\rightarrow$ Click **Restore**.
2. Select **Point in Time** or latest **Snapshot**.
3. Choose **Restore to a new cluster** (e.g. `club-management-restore-test`).
4. Click **Restore**.
5. Once provisioned, connect via MongoDB Compass to verify data consistency and table counts.
6. Terminate the test cluster after validation to avoid unnecessary hosting fees.

### 9.3 Server Recovery & Reliability Considerations
* **Auto-Restart on Crash:** Render automatically restarts the Node.js process upon uncaught exceptions or fatal crashes.
* **Graceful Shutdown:** The server traps `SIGTERM` and `SIGINT` signals, closes active HTTP listeners, terminates open database connections gracefully within 10 seconds, and exits cleanly.
* **Cold Starts:** If deployed on Render's Free tier, services hibernate after 15 minutes of zero traffic. When using the paid Starter tier ($7/month), the instance is kept hot 24/7/365 with automated health pings.
