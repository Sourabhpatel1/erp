# Enterprise ERP

A full-stack, multi-organization Enterprise Resource Planning (ERP) web application built with **SvelteKit**, **Svelte 5**, **Drizzle ORM**, **SQLite / libSQL**, and **Tailwind CSS**.

---

## Features & Modules

- **Multi-Organization & Auth**: Role-based access control, session authentication, system admin setup (`/auth/setup-admin`), user management (`/admin/users`), and organization switching (`/org`).
- **Sales (`/sales`)**: Quotations, Sales Orders, Tax Invoices, Credit Notes/Returns, and printable GST-compliant invoices with Bill To / Ship To addresses and tax component breakdowns (CGST, SGST, IGST).
- **Purchase (`/purchase`)**: Purchase Orders, Purchase Bills/Invoices, Debit Notes/Returns, vendor billing/shipping details, and printable procurement vouchers.
- **Accounting & Financial Reports (`/accounting`)**:
  - Chart of Accounts with hierarchical group rollups and running balances
  - Double-entry Journal Vouchers (Receipt, Payment, Contra, Journal)
  - General Ledger, Trial Balance, Profit & Loss, Balance Sheet, Cash Flow Statement, and GST / GSTR-3B Reports
- **Inventory (`/inventory`)**: Products, Services, Units, Warehouses, Stock Balances & Batches, and Stock Movements ledger.
- **Parties (`/parties`)**: Customers and Vendors with GSTIN, multiple addresses, contacts, and linked ledger accounts.
- **Fixed Assets (`/assets`)**: Asset register, depreciation rules, and schedules.
- **HR & Payroll (`/hr`)**: Departments, employees, and payroll runs.
- **Tax Settings (`/settings/taxes`)**: Configurable GST/tax rules and components (CGST, SGST, IGST).
- **WYSIWYG Print / PDF**: Built-in print preview supporting A4, A5, B4, B5, Voucher Slip, and 80mm POS formats across all documents and financial reports.

---

## Tech Stack

- **Framework**: SvelteKit 3 + Svelte 5
- **Runtime / Package Manager**: [Bun](https://bun.sh)
- **Database & ORM**: SQLite (`@libsql/client`) + Drizzle ORM (`drizzle-kit`)
- **Styling & UI**: Tailwind CSS v4, `shadcn-svelte`, `bits-ui`, `@lucide/svelte`

---

## Prerequisites

- **Bun** (v1.x or later) — [Install Bun](https://bun.sh/docs/installation)

---

## Installation & Setup

1. **Clone the repository and install dependencies**
   ```sh
   git clone https://github.com/Sourabhpatel1/erp.git
   cd erp
   bun install
   ```

2. **Configure environment variables (optional)**
   By default, the app uses a local SQLite database at `src/data/app.sqlite`. To use a custom path or libSQL URL, create a `.env` file in the project root:
   ```env
   DATABASE_URL="file:src/data/app.sqlite"
   ```

3. **Run database migrations**
   ```sh
   bun x drizzle-kit migrate
   ```
   *(If you modify schemas in `src/lib/server/db/schemas/`, you can generate migrations with `bun x drizzle-kit generate` or push directly with `bun x drizzle-kit push`.)*

4. **Initialize data (choose one option)**

   - **Option A — Populate sample data for testing/review:**
     ```sh
     bun run src/lib/server/seed/sample-data.ts
     ```
     This creates sample organizations, Chart of Accounts, GST taxes, products, parties, invoices, journals, and two demo accounts:
     - **System Admin**: `admin@acme.in` / `Admin@123`
     - **Finance User**: `finance@acme.in` / `User@123`

   - **Option B — Fresh installation:**
     Start the app and open `/auth/setup-admin` in your browser to create the initial system administrator account, then create your first organization under `/org/new`.

---

## Running the App

### Development Server
```sh
bun run dev
```
Open the URL printed in the terminal (default `http://localhost:5173`).

### Typecheck & Diagnostics
```sh
bun run check
```

### Production Build & Preview
```sh
bun run build
bun run preview
```

---

## Using the App

1. **Sign In & Select Organization**: Log in at `/auth/login`. If you have multiple organizations, switch between them from the top navigation bar or `/org`.
2. **Configure Masters**:
   - Review or add tax rules under **Settings → Taxes** (`/settings/taxes`).
   - Add customers/vendors under **Parties** (`/parties`) and products/warehouses under **Inventory** (`/inventory`).
3. **Record Transactions**:
   - Create Sales Quotes/Orders/Invoices under **Sales** (`/sales/new`) and Purchase Orders/Bills under **Purchase** (`/purchase/new`).
   - Confirming/posting documents automatically updates inventory stock movements and double-entry accounting journals.
   - Record manual receipts, payments, or adjustments under **Accounting → Journals** (`/accounting/journals/new`).
4. **View Reports & Print Documents**:
   - Access **Trial Balance**, **Profit & Loss**, **Balance Sheet**, **Cash Flow**, **General Ledger**, and **GST Reports** under **Accounting → Reports** (`/accounting/reports`).
   - Click **Print** on any invoice, purchase bill, journal voucher, or financial report to open the WYSIWYG print preview, select paper size/orientation, and print or save as PDF.
