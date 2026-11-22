import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { organizations } from "./organizations";
import { accounts, journals } from "./accounting";
import { timestamps } from "./shared-fields";
import {
  calculationTypes,
  employmentStatuses,
  employmentTypes,
  payFrequencies,
  payrollRunStatuses,
  payslipStatuses,
  salaryComponentTypes,
  salutations,
} from "#lib/validation-schemas/enums.ts";

export const departments = snakeCase.table(
  "departments",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    parentId: text().references((): AnySQLiteColumn => departments.id),

    code: text(),
    name: text().notNull(),
    description: text(),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("unique_department_name_per_org").on(
      table.organizationId,
      table.name,
    ),
    unique("unique_department_code_per_org").on(
      table.organizationId,
      table.code,
    ),
    index("idx_departments_org_active").on(
      table.organizationId,
      table.isActive,
    ),
  ],
);

export const employees = snakeCase.table(
  "employees",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    departmentId: text().references(() => departments.id),
    reportingManagerId: text().references((): AnySQLiteColumn => employees.id),

    employeeCode: text().notNull(),
    salutation: text({ enum: salutations }),
    firstName: text().notNull(),
    middleName: text(),
    lastName: text().notNull(),
    designation: text(),

    emailAddress: text(),
    contactNumber: text(),
    dateOfBirth: integer({ mode: "timestamp" }),
    dateOfJoining: integer({ mode: "timestamp" }).notNull(),
    dateOfLeaving: integer({ mode: "timestamp" }),

    employmentType: text({ enum: employmentTypes })
      .notNull()
      .default("FULL_TIME"),
    status: text({ enum: employmentStatuses }).notNull().default("ACTIVE"),

    // Optional Bank & Statutory Identifiers
    bankAccountName: text(),
    bankAccountNumber: text(),
    bankIfscCode: text(),
    panNumber: text(),
    uanNumber: text(), // EPF Universal Account Number if applicable
    esicNumber: text(),

    // Optional Employee-Specific Payable Ledger Override (falls back to payroll/org default)
    payableAccountId: text().references(() => accounts.id),

    notes: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_employees_employment_dates",
      sql`${table.dateOfLeaving} IS NULL OR ${table.dateOfJoining} <= ${table.dateOfLeaving}`,
    ),
    unique("unique_employee_code_per_org").on(
      table.organizationId,
      table.employeeCode,
    ),
    index("idx_employees_org_status").on(table.organizationId, table.status),
    index("idx_employees_org_department").on(
      table.organizationId,
      table.departmentId,
    ),
    index("idx_employees_org_name").on(
      table.organizationId,
      table.firstName,
      table.lastName,
    ),
  ],
);

export const salaryStructures = snakeCase.table(
  "salary_structures",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),

    name: text().notNull(), // e.g., "Standard Monthly CTC - Tier 1"
    code: text(),
    payFrequency: text({ enum: payFrequencies }).notNull().default("MONTHLY"),
    description: text(),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("unique_salary_structure_name_per_org").on(
      table.organizationId,
      table.name,
    ),
    unique("unique_salary_structure_code_per_org").on(
      table.organizationId,
      table.code,
    ),
    index("idx_salary_structures_org_active").on(
      table.organizationId,
      table.isActive,
    ),
  ],
);

export const salaryStructureComponents = snakeCase.table(
  "salary_structure_components",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    salaryStructureId: text()
      .notNull()
      .references(() => salaryStructures.id, { onDelete: "cascade" }),
    accountId: text()
      .notNull()
      .references(() => accounts.id),

    name: text().notNull(), // e.g., "Basic Salary", "HRA", "Employee PF", "Employer PF"
    code: text(),
    componentType: text({ enum: salaryComponentTypes }).notNull(),
    calculationType: text({ enum: calculationTypes })
      .notNull()
      .default("FIXED"),

    // Fixed amount in minor units (paise) when FIXED, or rate in bps (e.g., 4000 = 40.00%) when PERCENT_*
    value: integer().notNull().default(0),
    isTaxable: integer({ mode: "boolean" }).notNull().default(true),
    sortOrder: integer().notNull().default(1),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_salary_comp_non_negative",
      sql`${table.value} >= 0 AND ${table.sortOrder} > 0`,
    ),
    check(
      "chk_salary_comp_percent_bounds",
      sql`${table.calculationType} = 'FIXED' OR ${table.value} <= 10000`,
    ),
    index("idx_salary_comp_structure_id").on(table.salaryStructureId),
    index("idx_salary_comp_account_id").on(table.accountId),
  ],
);

export const employeeSalaryAssignments = snakeCase.table(
  "employee_salary_assignments",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    employeeId: text()
      .notNull()
      .references(() => employees.id),
    salaryStructureId: text()
      .notNull()
      .references(() => salaryStructures.id),

    // Base/CTC reference amount in minor currency units (paise) used for calculating components
    baseAmount: integer().notNull().default(0),
    effectiveFrom: integer({ mode: "timestamp" }).notNull(),
    effectiveTo: integer({ mode: "timestamp" }),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    remarks: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_emp_sal_assign_amounts_and_dates",
      sql`${table.baseAmount} >= 0 AND (${table.effectiveTo} IS NULL OR ${table.effectiveFrom} <= ${table.effectiveTo})`,
    ),
    index("idx_emp_sal_assign_org_employee").on(
      table.organizationId,
      table.employeeId,
      table.effectiveFrom,
    ),
    index("idx_emp_sal_assign_structure").on(table.salaryStructureId),
  ],
);

export const payrollRuns = snakeCase.table(
  "payroll_runs",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    journalId: text().references(() => journals.id),

    runNumber: text().notNull(), // e.g., "PAY-2026-11"
    periodStartDate: integer({ mode: "timestamp" }).notNull(),
    periodEndDate: integer({ mode: "timestamp" }).notNull(),
    postingDate: integer({ mode: "timestamp" }).notNull(),

    status: text({ enum: payrollRunStatuses }).notNull().default("DRAFT"),

    // Run Totals in Minor Currency Units (paise)
    grossEarningsAmount: integer().notNull().default(0),
    totalDeductionsAmount: integer().notNull().default(0),
    netPayableAmount: integer().notNull().default(0),
    employerContributionsAmount: integer().notNull().default(0),

    postedAt: integer({ mode: "timestamp" }),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_payroll_runs_dates_and_totals",
      sql`${table.periodStartDate} <= ${table.periodEndDate} AND ${table.grossEarningsAmount} >= 0 AND ${table.totalDeductionsAmount} >= 0 AND ${table.netPayableAmount} >= 0 AND ${table.employerContributionsAmount} >= 0`,
    ),
    check(
      "chk_payroll_runs_posted_link",
      sql`${table.status} != 'POSTED' OR (${table.postedAt} IS NOT NULL AND ${table.journalId} IS NOT NULL)`,
    ),
    unique("unique_payroll_run_number_per_org").on(
      table.organizationId,
      table.runNumber,
    ),
    index("idx_payroll_runs_org_period").on(
      table.organizationId,
      table.periodStartDate,
      table.periodEndDate,
    ),
    index("idx_payroll_runs_org_status").on(table.organizationId, table.status),
    index("idx_payroll_runs_journal").on(table.journalId),
  ],
);

export const payslips = snakeCase.table(
  "payslips",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    payrollRunId: text()
      .notNull()
      .references(() => payrollRuns.id, { onDelete: "cascade" }),
    employeeId: text()
      .notNull()
      .references(() => employees.id),
    salaryStructureId: text().references(() => salaryStructures.id),
    paymentJournalId: text().references(() => journals.id), // Optional settlement/payment voucher link

    status: text({ enum: payslipStatuses }).notNull().default("DRAFT"),

    // Attendance / Working Days Snapshot
    workingDays: integer().notNull().default(0),
    paidDays: integer().notNull().default(0),
    lopDays: integer().notNull().default(0), // Loss of pay days

    // Payslip Totals in Minor Currency Units (paise)
    grossEarnings: integer().notNull().default(0),
    totalDeductions: integer().notNull().default(0),
    netPay: integer().notNull().default(0),
    employerContributions: integer().notNull().default(0),

    paidAt: integer({ mode: "timestamp" }),
    paymentReference: text(),
    remarks: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_payslips_days_and_amounts",
      sql`${table.workingDays} >= 0 AND ${table.paidDays} >= 0 AND ${table.lopDays} >= 0 AND ${table.grossEarnings} >= 0 AND ${table.totalDeductions} >= 0 AND ${table.netPay} >= 0 AND ${table.employerContributions} >= 0`,
    ),
    unique("unique_payslip_per_run_employee").on(
      table.payrollRunId,
      table.employeeId,
    ),
    index("idx_payslips_org_employee").on(
      table.organizationId,
      table.employeeId,
    ),
    index("idx_payslips_run_status").on(table.payrollRunId, table.status),
  ],
);

export const payslipComponents = snakeCase.table(
  "payslip_components",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    payslipId: text()
      .notNull()
      .references(() => payslips.id, { onDelete: "cascade" }),
    accountId: text()
      .notNull()
      .references(() => accounts.id),

    name: text().notNull(),
    componentType: text({ enum: salaryComponentTypes }).notNull(),
    amount: integer().notNull(), // Computed minor-unit amount (paise) for this period
    sortOrder: integer().notNull().default(1),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_payslip_comp_positive",
      sql`${table.amount} >= 0 AND ${table.sortOrder} > 0`,
    ),
    index("idx_payslip_comp_payslip_id").on(table.payslipId),
    index("idx_payslip_comp_account_id").on(table.accountId),
  ],
);
