# Design System & UI Specification

# Club Management Software

**Document Status:** Approved Design Baseline  
**Version:** 1.0.0  
**Target Applications:** Admin Portal (`/admin`) and Public Club Website (`/website`)  
**Front-End Stack:** React 18, Tailwind CSS 3.4+  
**Authority Reference:** `docs/PRD.md` is the functional source of truth.

---

## 1. Design Philosophy & Dual-Surface Identity

The platform balances two radically different visual contexts served by one unified backend:

```
+-----------------------------------------------------------------------------------------+
|                                    COMMON DESIGN TOKENS                                 |
|                (Heritage Palette, Type Scale, Elevation, Status Semantics)              |
+-----------------------------------------------------------------------------------------+
                    |                                                     |
                    v                                                     v
+---------------------------------------+             +-----------------------------------+
|             ADMIN PORTAL              |             |        PUBLIC CLUB WEBSITE        |
|  - High Data-Ink Ratio                |             |  - Warm Civic Editorial Feel      |
|  - Compact Layouts (36px Row Heights) |             |  - Generous Breathing Room        |
|  - Monospaced Financial Figures       |             |  - Impact Metric Showcase Cards   |
|  - Strict Audit Status Hierarchy      |             |  - Engaging Storytelling Imagery  |
|  - Zero Unnecessary Whitespace        |             |  - Accessible Community Directory |
+---------------------------------------+             +-----------------------------------+
```

### 1.1 The Anti-"Generic SaaS" Mandate
Modern B2B software often defaults to generic purple gradients, oversized empty cards, floating pills, and low-contrast grey text. This design system rejects those clichés in favor of:
* **Civic Heritage & Dignity:** A classic foundation grounded in deep Navy (`#0F1E36`), warm antique parchment (`#FBFBF9`), and burnished Gold/Brass (`#B48324`). It evokes the legacy, authority, and community service of historic fellowship organizations.
* **Information Density in Admin:** Officers handle high volumes of member dues, meeting attendances, and ledger balances. The admin interface prioritizes scanability, compact tables, monospaced tabular figures, and rapid keyboard entry.
* **Warmth and Openness on the Public Site:** The public face welcomes civic partners, volunteers, and potential donors with rich editorial typography, warm off-white canvas backgrounds, vibrant project photography, and clear community impact metrics.

---

## 2. Design Tokens & Foundations

### 2.1 Color Palette

#### Primary & Heritage Palette (The Civic Core)
* **Heritage Navy 950 (`#0A1220`):** Dominant dark surface for administrative sidebars, footers, and deep contrast text.
* **Heritage Navy 900 (`#0F1E36`):** Primary brand tone; admin top navigation, high-contrast headings, primary buttons.
* **Heritage Navy 800 (`#1B2E4E`):** Active nav items, table header surfaces, primary button hover states.
* **Heritage Navy 700 (`#28426C`):** Secondary borders and iconography.
* **Civic Gold 600 (`#966A18`):** Burnished accent tone for celebratory banners, donor recognition, and primary accents.
* **Civic Gold 500 (`#B48324`):** Primary interactive accent on dark surfaces; active tabs, highlight badges.
* **Civic Gold 100 (`#FDF5E6`):** Soft gold tint for highlighted table cells and donor badges.

#### Neutral & Background Surfaces
* **Admin Canvas (`#F4F6F8`):** Cool slate tint reducing screen glare during prolonged administrative data entry.
* **Admin Surface (`#FFFFFF`):** Crisp white cards, modal bodies, and table surfaces.
* **Admin Border (`#E2E8F0`):** Precise 1px hairline dividers separating high-density data.
* **Public Canvas (`#FDFCF7`):** Warm antique linen paper tone providing human warmth and editorial dignity.
* **Public Surface (`#FFFFFF`):** High-elevation article containers and project cards.
* **Text High-Emphasis (`#0F172A`):** Deep charcoal/ink for body copy and headings (WCAG AAA compliant).
* **Text Medium-Emphasis (`#475569`):** Neutral slate for metadata, captions, and secondary labels.
* **Text Low-Emphasis (`#94A3B8`):** Placeholder text and disabled controls.

#### Semantic Status & Financial Accounting Tokens
* **Success / Active / Credit (`#15803D`, surface `#F0FDF4`, border `#BBF7D0`):** Active members, fully paid subscriptions, ledger income entries, approved items.
* **Warning / Partial / Due (`#B45309`, surface `#FEFCE8`, border `#FEF08A`):** Partial payments, expiring subscriptions, pending review items.
* **Danger / Expired / Lockout (`#B91C1C`, surface `#FEF2F2`, border `#FECACA`):** Expired memberships, overpayment alerts, account lockout, ledger expense entries.
* **Reversal / Neutral Inactive (`#4338CA`, surface `#EEF2FF`, border `#C7D2FE`):** Reversal vouchers, ledger reversal entries, offsetting accounting adjustments.
* **Deactivated / Muted (`#475569`, surface `#F1F5F9`, border `#CBD5E1`):** Deactivated members, archived articles, cancelled meetings.

---

### 2.2 Typography System

#### Typefaces
* **Interface & Body Font:** Inter or System Sans (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`). Clean, neutral, high x-height for exceptional legibility at 11px to 14px in administrative data tables.
* **Public Editorial Headings:** Playfair Display or Merriweather (`Georgia, serif`). Imparts tradition, civic dignity, and timeless elegance to the public website.
* **Tabular Numeric Font:** JetBrains Mono or System Monospace (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`). **Mandatory for all monetary figures, dates, receipt numbers, and voucher numbers** to guarantee vertical decimal alignment in tables and financial reports.

#### Type Scale & Hierarchy
| Token | Size | Line Height | Font Weight | Usage Surface |
| :--- | :--- | :--- | :--- | :--- |
| `display-1` | 44px (2.75rem) | 1.15 | Bold (700) Serif | Public Home Hero Title |
| `display-2` | 36px (2.25rem) | 1.20 | Bold (700) Serif | Public Section Headers |
| `h1` | 28px (1.75rem) | 1.25 | SemiBold (600) Sans | Admin Page Titles, Public Detail Titles |
| `h2` | 22px (1.375rem)| 1.30 | SemiBold (600) Sans | Card Group Titles, Modal Headers |
| `h3` | 18px (1.125rem)| 1.35 | Medium (500) Sans | Drawer Section Titles, Table Group Headers |
| `body-base` | 15px (0.9375rem)| 1.50| Regular (400) Sans | Public Body Text, Form Textarea |
| `body-compact`| 13px (0.8125rem)| 1.40| Regular (400) Sans | Admin Table Cells, Form Inputs, List Items |
| `caption` | 11px (0.6875rem)| 1.35| Medium (500) Sans | Table Column Headers, Form Helper, Badges |
| `mono-num` | 13px (0.8125rem)| 1.00| SemiBold (600) Mono | Currency Amounts, Receipt IDs, Quantities |

---

### 2.3 Spacing, Grid & Elevation

#### Spacing System
* **Admin Layout Rhythm (Dense 4px Base):**
  * Micro padding: 4px (`p-1`), 8px (`p-2`) for table cells, badges, and icon buttons.
  * Form field padding: 6px vertical $\times$ 10px horizontal for compact inputs.
  * Card padding: 16px (`p-4`) standard; 20px (`p-5`) max.
  * Section gap: 16px to 20px between dashboard panels.
* **Public Layout Rhythm (Generous 8px Base):**
  * Section vertical padding: 64px (`py-16`) on desktop; 40px (`py-10`) on mobile.
  * Container max width: 1200px (`max-w-6xl`) centered.
  * Card padding: 24px (`p-6`) to 32px (`p-8`).

#### Elevation & Borders
* **Admin Philosophy:** Border-first architecture. Rather than heavy drop shadows, admin elements use crisp 1px borders (`border border-slate-200`) with subtle micro-shadows (`shadow-xs` / `shadow-sm`) to delineate clickable cards.
* **Public Philosophy:** Layered depth. Warm ambient shadows (`shadow-md` with soft amber/slate tone) and rounded corners (`rounded-xl`) creating tactile surfaces.

---

## 3. Reusable UI Components Specification

### 3.1 Data Table (Admin Core)
The primary workhorse of the Admin Portal. Designed for high information density and rapid scanning.

* **Container:** 1px solid border (`border-slate-200`), rounded corners (`rounded-lg`), white background, overflow hidden.
* **Header Row (`thead`):**
  * Height: 34px.
  * Surface: Cool slate neutral (`bg-slate-50`).
  * Typography: 11px uppercase, bold (`font-semibold tracking-wider text-slate-600`).
  * Borders: Hairline bottom divider (`border-b border-slate-200`).
  * Sortable indicators: Subtle bidirectional arrow icon (`↕`), turning solid blue/gold when active.
* **Body Rows (`tbody tr`):**
  * Height: 40px compact (36px in ledger views).
  * Padding: 6px vertical, 12px horizontal per cell.
  * Row Divider: 1px bottom border (`border-b border-slate-100`).
  * Alternating Stripe (Ledger only): Odd rows white, even rows subtle tint (`bg-slate-50/50`).
  * Hover State: Smooth transition to soft highlight (`hover:bg-slate-50`).
  * Selected State: Soft navy tint (`bg-blue-50/60`) with a 2px left border accent.
* **Cell Types:**
  * Text Primary: 13px dark charcoal (`text-slate-900 font-medium`).
  * Text Secondary: 12px neutral slate (`text-slate-500`).
  * Numeric / Monetary: Right-aligned, tabular monospace font (`font-mono text-slate-800`).
  * Status Badge: Centered or left-aligned pill.
  * Action Cell: Fixed right-aligned column containing icon action buttons (View, Edit, More menu).
* **Table Pagination & Footer:**
  * Height: 44px.
  * Surface: `bg-slate-50/80 border-t border-slate-200`.
  * Controls: Showing "1 to 25 of 184 records", page size dropdown (25, 50, 100), Prev/Next buttons.

---

### 3.2 Modal Dialogs
Used for focused, blocking interactions (e.g., Recording a Payment, Assigning a Subscription, Manual Password Reset).

* **Backdrop:** Semi-transparent dark slate overlay (`bg-slate-950/60 backdrop-blur-xs`), smooth fade-in.
* **Modal Shell:** Centered, white surface (`bg-white`), 1px border (`border-slate-200`), elevation (`shadow-2xl`), rounded corners (`rounded-xl`).
* **Width Variants:**
  * Small (Confirmations, Alerts): `max-w-md` (448px).
  * Medium (Standard forms, Payment entry): `max-w-lg` (512px) to `max-w-xl` (576px).
  * Large (Rich text editor, multi-step workflows): `max-w-3xl` (768px).
* **Header:** 52px height, 16px padding, title in 18px SemiBold, close "X" icon button at top right.
* **Body:** Scrollable (`max-h-[75vh] overflow-y-auto`), 20px padding.
* **Footer:** Sticky bottom bar, 56px height, right-aligned action buttons (Secondary "Cancel" neutral button + Primary filled button), hairline top border.

---

### 3.3 Slide-Over Drawer
Used for non-blocking contextual inspection (e.g., Member Profile Detail Drawer, Project Expense Breakdown).

* **Placement:** Slides in from the right viewport edge.
* **Width:** Standard 480px (`max-w-md` on tablet, `w-full max-w-lg` on desktop).
* **Header:** Sticky top bar with record title, status chip, and close button.
* **Content:** Tabbed navigation below header (e.g., "Overview", "Payment History", "Attendance") for multi-faceted record viewing without leaving the parent table.
* **Footer:** Quick action triggers (e.g., "Edit Record", "Deactivate Member").

---

### 3.4 Form Fields & Form Controls
High-density inputs optimized for keyboard navigation (`Tab` through inputs without mouse intervention).

* **Label:** 12px SemiBold (`text-slate-700 mb-1 block`), with mandatory asterisk (`*`) in red (`text-red-500`).
* **Text Input & Select Dropdowns:**
  * Height: 34px compact (`h-[34px] px-3 py-1.5 text-xs`).
  * Surface: White with 1px border (`border-slate-300 rounded-md`).
  * Focus State: Zero fuzzy outline; crisp 2px focus ring (`ring-2 ring-navy-900 border-navy-900`).
  * Disabled State: Muted grey background (`bg-slate-100 text-slate-400 cursor-not-allowed`).
  * Currency Inputs: Prefix span containing `₹` fixed on left, right-aligned tabular monospace input.
* **Validation Error State:** Red border (`border-red-500 text-red-900`), soft red focus ring, and 11px inline error message below field (`text-red-600 mt-1 font-medium`).
* **Toggle Switches:** Compact 36px $\times$ 20px track, smooth sliding white thumb, distinct on/off color.
* **File Upload Dropzone:** Dashed 1px border (`border-dashed border-slate-300 bg-slate-50/50 hover:bg-slate-100/50 rounded-lg p-6 text-center cursor-pointer`). Clear file size limits and MIME badges displayed.

---

### 3.5 Status Badges & Chips
Clear semantic tags using strict color pairings. High contrast text on soft background tints.

| Status String | Text Color | Background | Border Color | Visual Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **`Active`** | `#166534` (Green 800) | `#F0FDF4` (Green 50) | `#BBF7D0` (Green 200) | Member in good standing; fully paid dues. |
| **`Partial`** | `#854D0E` (Yellow 800) | `#FEFCE8` (Yellow 50) | `#FEF08A` (Yellow 200) | Balance remaining > 0; partial payment made. |
| **`Pending`** | `#C2410C` (Orange 800) | `#FFF7ED` (Orange 50) | `#FED7AA` (Orange 200) | Zero dues paid; awaiting initial collection. |
| **`Expired`** | `#991B1B` (Red 800) | `#FEF2F2` (Red 50) | `#FECACA` (Red 200) | Past validity end date with unpaid balance. |
| **`Inactive`** | `#475569` (Slate 600) | `#F1F5F9` (Slate 100) | `#CBD5E1` (Slate 300) | Deactivated member; suspended dues. |
| **`Reversal`** | `#3730A3` (Indigo 800) | `#EEF2FF` (Indigo 50) | `#C7D2FE` (Indigo 200) | Accounting reversal entry / voucher. |
| **`Published`** | `#166534` (Green 800) | `#F0FDF4` (Green 50) | `#BBF7D0` (Green 200) | Publicly visible on website. |
| **`Draft`** | `#64748B` (Slate 500) | `#F8FAFC` (Slate 50) | `#E2E8F0` (Slate 200) | Internal working copy; unapproved. |
| **`Archived`** | `#71717A` (Zinc 500) | `#F4F4F5` (Zinc 100) | `#E4E4E7` (Zinc 200) | Deprecated or historic content. |

---

### 3.6 Toasts & Notification Banners
* **Toast Placement:** Fixed bottom-right (`bottom-5 right-5`), stacked vertically, z-index 9999.
* **Toast Dimensions:** 340px width, 14px padding, 1px border with soft shadow (`shadow-lg rounded-lg`).
* **Toast Variants:**
  * Success: Dark green accent bar on left edge, checkmark icon, auto-dismiss in 4 seconds.
  * Error / Validation: Dark red accent bar, alert triangle icon, sticky until dismissed manually.
  * System Warning: Amber bar, info circle icon.
* **Global Lockout / Alert Banner:** Full-width top banner (`bg-red-600 text-white py-2 px-4 text-center font-medium text-xs`) for mandatory password changes or account lockout alerts.

---

### 3.7 Skeleton Loaders & Empty States
* **Skeleton Shimmer:** Clean slate pulse (`bg-slate-200 animate-pulse rounded`).
  * Table rows: 5 rows with variable width bars simulating text and chips.
  * Form views: Rectangular input placeholders.
* **Empty State Component:**
  * Clean vector outline icon (48px slate-300).
  * Headline: 15px SemiBold (`text-slate-800`).
  * Subtext: 13px neutral slate (`text-slate-500 max-w-sm mx-auto mt-1`).
  * Action: Primary button centered below copy (e.g., "Add First Member", "Clear Search Filters").

---

## 4. Navigation Architecture & Role-Based Menus

### 4.1 Admin Portal Layout Frame

```
+-----------------------------------------------------------------------------------------+
| [LOGO] Rotary Club of Heritage     [Branch Search / Cmd+K]       (Bell)  [Admin Profile v] |
+----------------------+------------------------------------------------------------------+
|                      | Breadcrumbs: Members > Active Directory                          |
|  * Dashboard         +------------------------------------------------------------------+
|  * Members           | PAGE HEADER                                                      |
|  * Subscriptions     | Title: Member Directory                     [+ Register Member]  |
|  * Payments & Dues   +------------------------------------------------------------------+
|  * Accounts Ledger   | FILTER BAR: [Search Name...] [Status: All v] [Export CSV]       |
|  * Projects Hub      +------------------------------------------------------------------+
|  * Meetings          |                                                                  |
|  * Dynamic Pages     | HIGH DENSITY DATA TABLE                                          |
|  * News & Blog       |                                                                  |
|  * Enquiries (3)     |                                                                  |
|  ------------------- |                                                                  |
|  * Settings          |                                                                  |
|  * Users & Roles     |                                                                  |
+----------------------+------------------------------------------------------------------+
```

* **Sidebar Dimensions:** Fixed 240px width (`w-60 shrink-0`), deep navy background (`bg-navy-950 text-slate-300`).
* **Sidebar Item:** 36px height, icon (18px) + label (13px font-medium), hover state (`hover:bg-navy-800 hover:text-white`), active state (`bg-navy-900 text-gold-400 font-semibold border-l-3 border-gold-500`).
* **Header Bar:** 52px height, white surface (`bg-white border-b border-slate-200 px-6`), breadcrumbs, global quick-search, unread enquiry notification bell, and user avatar dropdown.

### 4.2 Role-Based Menu Filtering Matrix
The sidebar menu items render dynamically based on the logged-in user's verified permissions (see PRD Section 5.1):

| Sidebar Menu Item | Required Permission Key | Visible Roles |
| :--- | :--- | :--- |
| **Dashboard** | `dashboard:read` | All authenticated roles |
| **Members** | `members:read` | Super Admin, Club Admin, Accounts Manager, Project Manager |
| **Subscriptions** | `subscriptions:read` | Super Admin, Club Admin, Accounts Manager |
| **Payments & Receipts** | `payments:read` | Super Admin, Club Admin, Accounts Manager |
| **Financial Ledger** | `accounts:read` | Super Admin, Club Admin, Accounts Manager, Project Manager (Scoped) |
| **Projects Hub** | `projects:read` | Super Admin, Club Admin, Accounts Manager, Project Manager |
| **Meeting Records** | `meetings:read` | Super Admin, Club Admin, Accounts Manager, Project Manager |
| **Content: Pages** | `pages:read` | Super Admin, Club Admin, Content Manager |
| **Content: News** | `news:read` | Super Admin, Club Admin, Content Manager |
| **Enquiries Inbox** | `enquiries:read` | Super Admin, Club Admin, Content Manager |
| **Club Settings** | `settings:read` | Super Admin, Club Admin (Read-only) |
| **Users & Roles** | `users:read` | Super Admin, Club Admin (Read-only) |

---

### 4.3 Public Website Navigation Hierarchy
* **Top Header:** Fixed sticky bar (`h-20 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-8`).
  * Left: Official Club Logo + Club Name in Serif typography.
  * Center: Main Navigation links (`Home`, `About`, `Projects`, `Meetings`, `News`, `Directory`, `Contact`).
  * Right: Prominent "Get In Touch" / "Inquire" button.
* **Footer:** Comprehensive civic footer (`bg-navy-950 text-slate-400 py-16 px-8`):
  * Column 1: Club mission, emblem, registered office address.
  * Column 2: Quick links to public projects, meetings, and annual reports.
  * Column 3: Contact information, meeting venue, phone, email.
  * Column 4: Verified social media links and copyright notice.

---

## 5. Official Receipt & Voucher Print Specification

Official receipts (`REC-{yearLabel}-{00001}`) and reversal vouchers (`REV-{yearLabel}-{00001}`) must print flawlessly on standard A4 or Letter paper.

```
+-----------------------------------------------------------------------------------------+
|                                    PRINTABLE RECEIPT                                    |
|                                                                                         |
|  [CLUB EMBLEM / LOGO]           ROTARY CLUB OF GREATER HERITAGE                         |
|                                 Charter No: 12345 | District: 3190                       |
|                                 123 Civic Center Road, Bangalore - 560001               |
|                                 Email: info@ourclub.org | Phone: +91 98765 43210        |
|                                                                                         |
|  =====================================================================================  |
|                               OFFICIAL PAYMENT RECEIPT                                  |
|  =====================================================================================  |
|                                                                                         |
|  Receipt No : REC-2026-00042                            Date : 17 Nov 2026              |
|  Payment ID : 6739f82d1a2b3c4d5e6f7a8b                  Mode : Bank Transfer (NEFT)     |
|                                                                                         |
|  Received with thanks from:                                                             |
|  Member Name   : Dr. Arvind Swaminathan (ID: MEM-0084)                                  |
|  Classification: Healthcare Services                                                    |
|                                                                                         |
|  -------------------------------------------------------------------------------------  |
|  SR.  DESCRIPTION / SUBSCRIPTION PLAN                      PERIOD               AMOUNT  |
|  -------------------------------------------------------------------------------------  |
|  1.   Annual Membership Dues (Plan: Charter 2026-27)       2026 - 2027       ₹ 10,000  |
|                                                                                         |
|  -------------------------------------------------------------------------------------  |
|                                                     TOTAL AMOUNT PAID :       ₹ 10,000  |
|  Amount in words: Rupees Ten Thousand Only.                                             |
|  -------------------------------------------------------------------------------------  |
|                                                                                         |
|  Subscription Balance Summary:                                                          |
|  Total Payable : ₹ 10,000 | Cumulative Paid : ₹ 10,000 | Outstanding Balance : ₹ 0     |
|  Subscription Status: ACTIVE (Fully Paid)                                               |
|                                                                                         |
|                                                                                         |
|  Recorded By: Accounts Officer                     Authorized Signatory:                |
|  System-generated timestamp: 17-11-2026 15:30 IST                                       |
|                                                    [_________________________________]  |
|                                                    Treasurer / Secretary                |
+-----------------------------------------------------------------------------------------+
```

### 5.1 Print CSS Rules (`@media print`)
* **Page Setup:** `@page { size: A4 portrait; margin: 15mm 20mm; }`.
* **Visibility Toggles:**
  * Hide: Admin sidebar, top navigation, search bars, action buttons, modals, toasts (`display: none !important`).
  * Show: Only the dedicated `#printable-receipt-card` container.
* **Typography:** Pure black text on solid white background (`color: #000 !important; background: #FFF !important;`).
* **Borders & Dividers:** High-contrast solid black lines (`border: 1px solid #000;`).
* **Currency Figures:** Formatted strictly in monospaced font with commas for Indian lakh/crore formatting (`₹ 10,000`).
* **Anti-Drift Header:** Exact club details fetched directly via `getClub()` rendered at top with high-resolution logo.

---

## 6. Responsive Layout Rules & Breakpoints

Tailwind standard breakpoints are extended to handle data density:
* `sm` (640px): Mobile phone landscape.
* `md` (768px): Tablet portrait.
* `lg` (1024px): Tablet landscape / compact laptop.
* `xl` (1280px): Standard desktop display.
* `2xl` (1536px): Large widescreen monitors.

### 6.1 Admin Responsiveness Rules
* **Sidebar Transition:**
  * `< 1024px`: Collapses completely off-canvas into a hidden drawer toggled via top-left hamburger menu.
  * $\ge 1024px$: Fixed static 240px left column.
* **Data Table Stacking:**
  * Desktop ($\ge 1024px$): Standard multi-column tabular view.
  * Tablet / Mobile ($< 1024px$): Table horizontal scroll with fixed left column (Member Name / Receipt ID) and fixed right action cell; or transforms into structured card list on small mobile screens.
* **Form Grids:** 2-column or 3-column layouts on desktop collapse gracefully to single-column on screens $< 768px$.

### 6.2 Public Website Responsiveness Rules
* **Fluid Hero Section:** Headings scale from 28px on mobile to 44px on desktop using fluid clamp typography.
* **Card Grids:** 3-column project/news grids collapse to 2 columns on tablet (`md`) and 1 column on mobile (`sm`).
* **Mobile Drawer:** Clean sliding navigation menu with accessible touch targets ($\ge 44px \times 44px$).

---

## 7. Accessibility (a11y) & Usability Standards

1. **Contrast Standards (WCAG 2.1 AA Compliance):**
   * Normal text ($\ge 4.5:1$ contrast ratio against surface).
   * Large headings and bold labels ($\ge 3.0:1$ contrast ratio).
   * Form input borders ($\ge 3.0:1$ against canvas background).
2. **Keyboard Navigation & Focus Management:**
   * Visible, high-contrast focus rings (`outline: 2px solid #0F1E36; outline-offset: 2px`) on all interactive buttons, links, and form inputs. Zero mouse-only dependencies.
   * Modals trap keyboard focus inside the container while open; pressing `Escape` closes the modal.
3. **Screen Reader Semantics:**
   * Data tables include explicit `<caption>`, `scope="col"`, and `scope="row"` attributes.
   * Status badges carry screen-reader friendly text (e.g. `<span class="sr-only">Status: </span>Active`).
   * Decorative icons are flagged with `aria-hidden="true"`.
4. **Form Labels & Error Associations:**
   * Every input has an explicit `<label for="...">`.
   * Form validation errors are bound to inputs using `aria-invalid="true"` and `aria-describedby="[field]-error"`.

---

## 8. Detailed Page Layout Specifications (Every Screen in PRD)

### 8.1 Admin Portal Screens

#### Screen 1: Login & Account Recovery (`/admin/login`)
* **Layout Structure:** Split layout. Left 45% is a deep heritage navy brand panel featuring the club crest, name, and mission statement. Right 55% is a centered, clean white login card.
* **Form Elements:** Email field, password field with show/hide toggle, "Sign In" primary button.
* **Security & Lockout Feedback:**
  * When failed attempts occur, displays an inline warning banner indicating remaining attempts before lockout.
  * If locked (`lockoutUntil`), field disables with a prominent red lockout card: *"Account locked due to 5 failed attempts. Please wait 15 minutes or contact a Super Admin to unlock."*
* **Mandatory Password Change Modal:** If user has `mustChangePassword: true`, intercepts login and presents a non-dismissible modal with "Current Password", "New Password", and "Confirm New Password".

#### Screen 2: Dashboard Overview (`/admin/dashboard`)
* **Layout Structure:** Top metric cards row, followed by a 2-column operational grid (60% operational charts/tables, 40% quick action/activity feeds).
* **Role-Filtered Widgets (Enforced by Permissions):**
  * **Super Admin / Club Admin / Accounts Manager:**
    * Metric Cards (4 cards): Total Active Members, Dues Collection Rate (%), Total Income vs Expenses (Net Balance), Upcoming Meetings.
    * Financial Card: Income / Expense bar graph comparing monthly figures.
  * **Project Manager:**
    * Metric Cards (4 cards): Total Projects, Ongoing Projects, Cumulative Beneficiaries, Volunteer Man-Hours. (Financial summary cards are completely suppressed).
    * Recent Projects Table with volunteer hours log shortcut.
  * **Content Manager:**
    * Metric Cards (3 cards): Published Pages, Published Articles, Unresolved Public Enquiries. (Financial cards suppressed).
    * Recent Enquiries Table with one-click status update.

#### Screen 3: Member Management (`/admin/members`)
* **Layout Structure:** Full-width high-density table view with a sticky filter toolbar.
* **Toolbar:** Search bar (Name, Phone, Email, Classification), Status Filter dropdown (`All`, `Active`, `Inactive`, `Deactivated`), Membership Type dropdown, "Export CSV" button (requires `members:export`), and "+ Register Member" primary button.
* **Table Columns:** Avatar + Name, Member ID, Classification/Title, Phone, Email, Joining Date, Website Approval Toggle (`isApprovedForWebsite`), Status Badge, Action Menu (`View Profile`, `Edit`, `Deactivate`).
* **Profile Drawer:** Clicking any row opens the 480px Right Drawer displaying:
  * Profile header with photo, name, and consent status for public listing.
  * Personal info: Date of birth, wedding anniversary, family details (spouse/children notes).
  * Business classification, residential address, custom fields list.
  * Subscription history tab and meeting attendance record tab.
* **Deactivation Modal:** Triggered via action menu; requires entering a mandatory `deactivationReason` before setting `status = 'Deactivated'`.

#### Screen 4: Subscriptions & Dues (`/admin/subscriptions`)
* **Layout Structure:** Header with plan configuration summary, followed by member dues tracking table.
* **Header Actions:** "Manage Plans" button (opens modal to create/update annual plans with amounts in rupees/paise).
* **Filter Bar:** Cycle selector (e.g. `2026-2027`), Status Filter (`All`, `Active`, `Partial`, `Pending`, `Expired`, `Inactive`), Overdue only toggle.
* **Table Columns:** Member Name, Assigned Plan, Due Date, Amount Payable (₹), Amount Paid (₹), Outstanding Balance (₹), Status Badge (dynamically computed), Actions.
* **Row Actions:** "Record Payment" button (highlighted if balance > 0), "View Statement".

#### Screen 5: Payment Recording & Receipts (`/admin/payments`)
* **Layout Structure:** Ledger of recent payments with instant receipt search.
* **Record Payment Modal:**
  * Member & Subscription Selector (displays plan name, payable, paid, and outstanding balance).
  * Payment Amount input (Prefilled with outstanding balance; strictly validates that amount > 0 and $\le$ balance. Displays red inline alert `OVERPAYMENT` if user attempts to exceed balance).
  * Payment Mode dropdown (`Cash`, `Bank Transfer`, `Cheque`, `UPI`).
  * Notes / Reference Number input (Cheque number, UTR).
  * Transaction Submit Button: Disables with spinner on click to prevent double-submit.
* **Receipt View & Print:** Clicking "Print Receipt" renders the official receipt view with a dedicated "Print / Download PDF" button invoking `@media print`.
* **Reversal Trigger Modal:** For reversed payments, authorized officer enters mandatory reversal `reason` and confirms. Reversal voucher `REV-{yearLabel}-{00001}` is generated and displayed.

#### Screen 6: Financial Ledger (`/admin/accounts`)
* **Layout Structure:** Executive accounting dashboard with net summary banner and transaction ledger.
* **Net Summary Cards:**
  * **Total Income:** Bold green monospace currency ($\sum \text{Income} - \sum \text{Reversals}$).
  * **Total Expenses:** Bold red monospace currency.
  * **Net Balance:** Highlighted card showing operational surplus/deficit.
* **Transaction Table Columns:** Date, Voucher / Receipt No, Type (`Income` / `Expense`), Category, Description, Linked Entity (Project / Meeting / Member), Amount (₹), Reversal Indicator (`isReversal` badge), Receipt link.
* **Create Transaction Modal:** Allows Accounts Manager to log expenses or miscellaneous income; allows Project Manager to log project-linked expenses only.

#### Screen 7: Projects Hub (`/admin/projects`)
* **Layout Structure:** Card/Grid toggle with quick stats bar (Total Beneficiaries, Hours Contributed).
* **Project Form (Create / Edit):**
  * Title, Description, Responsible Chairman dropdown (populated from Active Members).
  * Start Date, End Date, Start Time, End Time, Venue.
  * Recurring Schedule label dropdown (`None`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`).
  * Budget inputs: `budgetedIncome` and `budgetedExpense` (₹).
  * Beneficiaries count and Volunteer Man-Hours contribution.
  * Sponsor / Partner text input, internal remarks textarea.
  * Photo uploader (Cloudinary drag-and-drop).
  * Public Website Approval Switch (`isApprovedForWebsite`: toggle on/off).

#### Screen 8: Meeting Records (`/admin/meetings`)
* **Layout Structure:** Chronological meeting list with upcoming and past tabs.
* **Meeting Detail & Attendance Screen:**
  * Header: Meeting Name, Type (`Regular`, `Board`, `General Body`), Date, Time, Venue.
  * Public Approval Toggle (`isApprovedForWebsite`).
  * Tab 1: Attendance Roster. Interactive checklist of all active club members with toggle switches (`Present` / `Absent`) and attendance notes. Summary counts update in real time.
  * Tab 2: Guests & Sponsors. Text inputs for invited guests, special guests, and meeting sponsors.
  * Tab 3: Meeting Minutes. TipTap rich text editor with formatting toolbar (Bold, Italic, Headings, Lists, Blockquotes). Sanitized on save.
  * Tab 4: Meeting Photographs gallery uploader.

#### Screen 9: Content Studio (`/admin/pages`, `/admin/news`)
* **Layout Structure:** Split master-detail view or table with slide-out editor.
* **TipTap Editor Workspace:**
  * Clean distraction-free canvas with floating or sticky formatting toolbar.
  * Metadata Sidebar: Title, URL Slug (auto-generated from title, editable), Featured Image dropzone, Category, Tags, Meta Title, Meta Description.
  * Status Control: Radio buttons for `Draft`, `Published`, `Archived`.
  * Public Preview Button: Launches preview modal showing exactly how the sanitized content will render on the public website.

#### Screen 10: Enquiries Inbox (`/admin/enquiries`)
* **Layout Structure:** Email client style split-pane (list on left 40%, full message reader on right 60%).
* **Message Reader:**
  * Visitor Name, Email, Phone, Timestamp, IP Address.
  * Subject and full Message text.
  * Status Selector dropdown (`New`, `In Progress`, `Resolved`).
  * Internal Administrative Notes timeline (allows staff to record follow-up phone calls or meeting notes).

#### Screen 11: Club Settings (`/admin/settings`)
* **Layout Structure:** Multi-tab settings panel (`Club Profile`, `Contact & Office`, `Financial Year & Numbering`, `Social Media Links`).
* **Settings Fields:**
  * Club Name, Registration/Charter Number, Official Club Logo uploader.
  * Primary Email, Primary Phone, Office Address, Contact Person.
  * Google Maps Embed URL (with live preview).
  * `fiscalYearStartMonth` selector (1 = January, 4 = April, 7 = July) with clear explanation of receipt numbering impact (`REC-{yearLabel}-{00001}`).
  * Social links (Facebook, Instagram, LinkedIn, YouTube, Twitter/X).

#### Screen 12: User & Role Administration (`/admin/users`)
* **Layout Structure:** Staff account directory and security governance table.
* **Table Columns:** User Email, Linked Member Profile, Assigned Role, Account Status (`Active` / `Inactive`), Failed Logins, Lockout Status, Actions.
* **Action Menu Items:**
  * "Reset Password" (Triggers modal, revokes active sessions, sets `mustChangePassword = true`).
  * "Unlock Account" (Active only when user is locked; resets failed attempts and clears `lockoutUntil`).
  * "Change Role" (Dropdown of seeded roles; guards against demoting the last active Super Admin).
  * "Deactivate User" (Guarded by `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN`).

---

### 8.2 Public Website Screens

#### Screen 1: Home (`/`)
* **Hero Banner:** Full-width warm civic banner with high-resolution community photography, club emblem, bold serif headline (*"Service Above Self in Greater Bangalore"*), supportive mission statement, and dual CTAs: *"Explore Our Projects"* (scrolls to portfolio) and *"Become a Member"* (links to `/contact`).
* **Impact Metric Strip:** 4 prominent counters displaying real-time metrics: Cumulative Beneficiaries, Community Projects Completed, Active Fellowship Members, Years of Service.
* **Featured Civic Initiatives:** Grid of 3 approved projects with photo thumbnails, impact badges, and "Read More" links.
* **Recent Club News:** Editorial 3-column article cards showing featured image, title, date, and excerpt.
* **President's Welcome Note:** Dignified letter from the current Club President with portrait photograph and signature.

#### Screen 2: About Us (`/about`)
* **Club Heritage & Story:** Rich narrative describing the founding, charter history, and civic vision of the club.
* **Board of Directors / Leadership Roster:** Grid of leadership officers (President, Secretary, Treasurer, Directors) with portraits and official positions.
* **Office & Meeting Venue:** Physical address, venue photography, weekly meeting schedule, and interactive Google Maps embed.

#### Screen 3: Member Directory (`/members`)
* **Directory Controls:** Live name/classification search bar and industry filter dropdown. Only members with `isApprovedForWebsite = true` and `status = 'Active'` are rendered.
* **Member Cards (Civic Roster Grid):**
  * High-resolution member portrait.
  * Member Full Name (`firstName` + `lastName`).
  * Title / Leadership Position (e.g. *"Past President"*).
  * Business Classification (e.g. *"Civil Engineering"*, *"Pediatric Medicine"*).
  * Business Name (e.g. *"Apex Structural Consultants"*).
  * Joining Year badge.
  * *(Zero personal phone numbers, emails, home addresses, or DOBs are displayed)*.

#### Screen 4: Projects Portfolio (`/projects`, `/projects/:id`)
* **Listing Page (`/projects`):**
  * Filter tabs: `All Projects`, `Ongoing Initiatives`, `Completed Projects`.
  * Project Cards: Photo thumbnail, title, venue, date range, resolved Project Chairman name (*"Led by Rtn. Suresh Kumar"*), beneficiary count badge, and man-hours badge.
* **Detail Page (`/projects/:id`):**
  * Hero image header with project title, dates, and venue.
  * Impact Badge Bar: Beneficiaries count and Volunteer hours.
  * Project Story: Sanitized rich text description of civic outcomes.
  * Photo Gallery: High-resolution masonry grid of project photos with lightbox zoom.
  * Sponsor / Partner recognition section.

#### Screen 5: Meetings Schedule (`/meetings`)
* **Calendar & Timeline:** Clean list of upcoming and past meetings.
* **Meeting Cards:** Meeting Type badge (`Regular Meeting`, `Fellowship`, `Speaker Session`), Date and Time, Venue location.
* **Agenda Description:** Overview of guest speakers, discussion topics, and event photo gallery. (Attendance checklists and financial figures are strictly excluded).

#### Screen 6: News & Announcements (`/news`, `/news/:slug`)
* **Listing Page (`/news`):** Magazine-style layout. Featured hero article at top, followed by a 2-column grid of published articles with category tags and publication dates.
* **Article Reader (`/news/:slug`):**
  * Elegant serif article headline.
  * Author byline, publication date, category badge.
  * High-resolution featured image.
  * Sanitized editorial body text with embedded Cloudinary imagery, blockquotes, and lists.
  * Social sharing buttons (Twitter/X, Facebook, WhatsApp, LinkedIn).

#### Screen 7: Custom Dynamic Pages (`/pages/:slug`)
* **Dynamic CMS Layout:** Renders approved administrative custom pages (e.g., `/pages/scholarship-fund`, `/pages/hall-booking`).
* **Components:** Custom hero banner, sanitized TipTap prose content, embedded photo galleries, and styled call-to-action buttons linking to external forms or internal pages.

#### Screen 8: Contact Us & Public Enquiry (`/contact`)
* **Contact Information Column:** Club office address, primary contact phone, official email, meeting venue directions, and interactive Google Map.
* **Public Enquiry Form:**
  * Clean, accessible card container.
  * Form Fields: Full Name, Email Address, Phone Number, Subject Dropdown (`Membership Inquiry`, `Project Sponsorship`, `General Question`), Message textarea.
  * Hidden honeypot field (`website_hp`) for spam prevention.
  * Primary "Send Message" button with submit spinner.
  * On-Screen Confirmation: Successful submission displays a warm green thank-you banner confirming receipt.

---

## 9. Design System Verification Checklist

- [ ] **Dual-Surface Distinction:** Admin portal is compact and information-dense (34-40px rows, border-first, monospace financials); public site is warm, spacious, and editorial (serif headlines, linen canvas, impact badges).
- [ ] **No Generic SaaS Look:** Uses Heritage Navy, Civic Gold, and Linen canvas; zero purple gradients, oversized cards, or low-contrast grey text.
- [ ] **Typography Invariants:** Tabular monospace font applied to all monetary amounts, dates, receipt numbers, and voucher numbers.
- [ ] **Status Badges Completeness:** Complete color tokens defined for Active, Partial, Pending, Expired, Inactive, Reversal, Published, Draft, and Archived.
- [ ] **Print Layout Specification:** Printable receipt layout specified with exact `@media print` rules, A4 margins, black/white high-contrast typography, and signature lines.
- [ ] **Role-Based Menu Alignment:** Sidebar navigation items strictly mapped to PRD permissions and verified against the 5 roles.
- [ ] **Screen Coverage Completeness:** Layout specifications defined for all 12 Admin screens and all 8 Public screens from PRD Section 10.
- [ ] **Public Whitelist Enforcement in UI:** Public screens explicitly omit private member fields (phone, email, DOB), internal notes, and financial ledger figures.
