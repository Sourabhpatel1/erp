import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import {
  calculationTypes,
  employmentStatuses,
  employmentTypes,
  payFrequencies,
  payrollRunStatuses,
  payslipStatuses,
  salaryComponentTypes,
} from "#lib/enums/human-resources.ts";
import { salutations } from "#lib/enums/shared.ts";
import { accounts, journals } from "./accounting";
import { organizations } from "./organizations";
import { timestamps, uuidText } from "./shared-fields";

export const departments = snakeCase.table(
  "departments",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    parentId: text().references((): AnySQLiteColumn => departments.id),

    code: text(),
    name: text().notNull(),
    description: text(),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("uq_department_name_per_org").on(table.organizationId, table.name),
    unique("uq_department_code_per_org").on(table.organizationId, table.code),
    index("idx_departments_org_active").on(
      table.organizationId,
      table.isActive,
    ),
  ],
);

export const employees = snakeCase.table(
  "employees",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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

    bankAccountName: text(),
    bankAccountNumber: text(),
    bankIfscCode: text(),
    panNumber: text(),
    uanNumber: text(),
    esicNumber: text(),

    payableAccountId: text().references(() => accounts.id),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_employees_employment_dates",
      sql`${table.dateOfLeaving} IS NULL OR ${table.dateOfJoining} <= ${table.dateOfLeaving}`,
    ),
    unique("uq_employee_code_per_org").on(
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
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),

    name: text().notNull(),
    code: text(),
    payFrequency: text({ enum: payFrequencies }).notNull().default("MONTHLY"),
    description: text(),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("uq_salary_structure_name_per_org").on(
      table.organizationId,
      table.name,
    ),
    unique("uq_salary_structure_code_per_org").on(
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
    id: uuidText(),
    salaryStructureId: text()
      .notNull()
      .references(() => salaryStructures.id, { onDelete: "cascade" }),
    accountId: text()
      .notNull()
      .references(() => accounts.id),

    name: text().notNull(),
    code: text(),
    componentType: text({ enum: salaryComponentTypes }).notNull(),
    calculationType: text({ enum: calculationTypes })
      .notNull()
      .default("FIXED"),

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
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    employeeId: text()
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    salaryStructureId: text()
      .notNull()
      .references(() => salaryStructures.id),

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
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    journalId: text().references(() => journals.id),

    runNumber: text().notNull(),
    periodStartDate: integer({ mode: "timestamp" }).notNull(),
    periodEndDate: integer({ mode: "timestamp" }).notNull(),
    postingDate: integer({ mode: "timestamp" }).notNull(),

    status: text({ enum: payrollRunStatuses }).notNull().default("DRAFT"),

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
    unique("uq_payroll_run_number_per_org").on(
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
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    payrollRunId: text()
      .notNull()
      .references(() => payrollRuns.id, { onDelete: "cascade" }),
    employeeId: text()
      .notNull()
      .references(() => employees.id),
    salaryStructureId: text().references(() => salaryStructures.id),
    paymentJournalId: text().references(() => journals.id),

    status: text({ enum: payslipStatuses }).notNull().default("DRAFT"),

    workingDays: integer().notNull().default(0),
    paidDays: integer().notNull().default(0),
    lopDays: integer().notNull().default(0),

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
    unique("uq_payslip_per_run_employee").on(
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
    id: uuidText(),
    payslipId: text()
      .notNull()
      .references(() => payslips.id, { onDelete: "cascade" }),
    accountId: text()
      .notNull()
      .references(() => accounts.id),

    name: text().notNull(),
    componentType: text({ enum: salaryComponentTypes }).notNull(),
    amount: integer().notNull(),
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

export type Department = typeof departments.$inferSelect;
export type NewDepartment = typeof departments.$inferInsert;
export type Employee = typeof employees.$inferSelect;
export type NewEmployee = typeof employees.$inferInsert;
export type SalaryStructure = typeof salaryStructures.$inferSelect;
export type NewSalaryStructure = typeof salaryStructures.$inferInsert;
export type SalaryStructureComponent = typeof salaryStructureComponents.$inferSelect;
export type NewSalaryStructureComponent = typeof salaryStructureComponents.$inferInsert;
export type EmployeeSalaryAssignment = typeof employeeSalaryAssignments.$inferSelect;
export type NewEmployeeSalaryAssignment = typeof employeeSalaryAssignments.$inferInsert;
export type PayrollRun = typeof payrollRuns.$inferSelect;
export type NewPayrollRun = typeof payrollRuns.$inferInsert;
export type Payslip = typeof payslips.$inferSelect;
export type NewPayslip = typeof payslips.$inferInsert;
export type PayslipComponent = typeof payslipComponents.$inferSelect;
export type NewPayslipComponent = typeof payslipComponents.$inferInsert;
