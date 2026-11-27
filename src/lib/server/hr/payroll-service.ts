import { eq, and, desc, sql, asc } from "drizzle-orm";
import { db } from "../db";
import {
  departments,
  employees,
  salaryStructures,
  salaryStructureComponents,
  employeeSalaryAssignments,
  payrollRuns,
  payslips,
  payslipComponents,
  type Department,
  type Employee,
  type SalaryStructure,
  type PayrollRun,
  type Payslip,
} from "../db/schemas/human-resources";
import { accounts } from "../db/schemas/accounting";
import { createJournalVoucher, voidJournalVoucher } from "../accounting/journal-service";
import type {
  EmploymentType,
  EmploymentStatus,
  SalaryComponentType,
  CalculationType,
} from "$lib/enums/human-resources";
import type { Salutation } from "$lib/enums/shared";

export async function getNextEmployeeCode(organizationId: string): Promise<string> {
  const prefix = "EMP";
  const searchPattern = `${prefix}-%`;

  const lastEmployees = await db
    .select({ employeeCode: employees.employeeCode })
    .from(employees)
    .where(
      and(
        eq(employees.organizationId, organizationId),
        sql`${employees.employeeCode} LIKE ${searchPattern}`,
      ),
    )
    .orderBy(desc(employees.employeeCode))
    .limit(1);

  let nextSeq = 1;
  if (lastEmployees.length > 0) {
    const parts = lastEmployees[0].employeeCode.split("-");
    const num = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(num)) nextSeq = num + 1;
  }

  return `${prefix}-${String(nextSeq).padStart(4, "0")}`;
}

export interface CreateEmployeeInput {
  organizationId: string;
  employeeCode?: string;
  salutation?: Salutation | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  designation?: string | null;
  departmentId?: string | null;
  emailAddress?: string | null;
  contactNumber?: string | null;
  dateOfJoining: Date;
  dateOfBirth?: Date | null;
  employmentType?: EmploymentType;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  bankIfscCode?: string | null;
  panNumber?: string | null;
  uanNumber?: string | null;
  esicNumber?: string | null;
  payableAccountId?: string | null;
  notes?: string | null;
}

export async function createEmployee(input: CreateEmployeeInput): Promise<Employee> {
  const employeeCode =
    input.employeeCode || (await getNextEmployeeCode(input.organizationId));

  // If no payable account is specified, find or link to Salaries Payable liability account
  let payableAccountId = input.payableAccountId;
  if (!payableAccountId) {
    const [fallback] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.organizationId, input.organizationId),
          eq(accounts.subType, "CURRENT_LIABILITIES"),
        ),
      )
      .limit(1);
    payableAccountId = fallback?.id || null;
  }

  const [employee] = await db
    .insert(employees)
    .values({
      organizationId: input.organizationId,
      employeeCode,
      salutation: input.salutation ?? null,
      firstName: input.firstName,
      middleName: input.middleName ?? null,
      lastName: input.lastName,
      designation: input.designation ?? null,
      departmentId: input.departmentId ?? null,
      emailAddress: input.emailAddress ?? null,
      contactNumber: input.contactNumber ?? null,
      dateOfJoining: input.dateOfJoining,
      dateOfBirth: input.dateOfBirth ?? null,
      employmentType: input.employmentType ?? "FULL_TIME",
      status: "ACTIVE",
      bankAccountName: input.bankAccountName ?? null,
      bankAccountNumber: input.bankAccountNumber ?? null,
      bankIfscCode: input.bankIfscCode ?? null,
      panNumber: input.panNumber ?? null,
      uanNumber: input.uanNumber ?? null,
      esicNumber: input.esicNumber ?? null,
      payableAccountId,
      notes: input.notes ?? null,
    })
    .returning();

  return employee;
}

export interface CreateSalaryStructureInput {
  organizationId: string;
  name: string;
  code?: string | null;
  description?: string | null;
  components: {
    accountId: string;
    name: string;
    code?: string | null;
    componentType: SalaryComponentType;
    calculationType: CalculationType;
    value: number; // paise or bps
    isTaxable?: boolean;
    sortOrder: number;
  }[];
}

export async function createSalaryStructure(
  input: CreateSalaryStructureInput,
): Promise<SalaryStructure> {
  const [structure] = await db
    .insert(salaryStructures)
    .values({
      organizationId: input.organizationId,
      name: input.name,
      code: input.code ?? null,
      description: input.description ?? null,
    })
    .returning();

  if (input.components.length > 0) {
    await db.insert(salaryStructureComponents).values(
      input.components.map((c) => ({
        salaryStructureId: structure.id,
        accountId: c.accountId,
        name: c.name,
        code: c.code ?? null,
        componentType: c.componentType,
        calculationType: c.calculationType,
        value: c.value,
        isTaxable: c.isTaxable ?? true,
        sortOrder: c.sortOrder,
      })),
    );
  }

  return structure;
}

export async function assignSalaryStructure(params: {
  organizationId: string;
  employeeId: string;
  salaryStructureId: string;
  baseAmount: number; // Monthly base CTC in paise
  effectiveFrom: Date;
}) {
  // Deactivate prior assignments
  await db
    .update(employeeSalaryAssignments)
    .set({ isActive: false })
    .where(
      and(
        eq(employeeSalaryAssignments.employeeId, params.employeeId),
        eq(employeeSalaryAssignments.isActive, true),
      ),
    );

  const [assignment] = await db
    .insert(employeeSalaryAssignments)
    .values({
      organizationId: params.organizationId,
      employeeId: params.employeeId,
      salaryStructureId: params.salaryStructureId,
      baseAmount: params.baseAmount,
      effectiveFrom: params.effectiveFrom,
      isActive: true,
    })
    .returning();

  return assignment;
}

export async function getNextPayrollRunNumber(
  organizationId: string,
): Promise<string> {
  const date = new Date();
  const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  const prefix = `PAY-${yearMonth}`;
  const searchPattern = `${prefix}-%`;

  const lastRuns = await db
    .select({ runNumber: payrollRuns.runNumber })
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.organizationId, organizationId),
        sql`${payrollRuns.runNumber} LIKE ${searchPattern}`,
      ),
    )
    .orderBy(desc(payrollRuns.runNumber))
    .limit(1);

  let nextSeq = 1;
  if (lastRuns.length > 0) {
    const parts = lastRuns[0].runNumber.split("-");
    const num = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(num)) nextSeq = num + 1;
  }

  return `${prefix}-${String(nextSeq).padStart(3, "0")}`;
}

export interface ProcessPayrollInput {
  organizationId: string;
  periodStartDate: Date;
  periodEndDate: Date;
  postingDate: Date;
  notes?: string | null;
}

/**
 * Compute monthly payroll for all active employees with assigned salary structures.
 */
export async function createPayrollRun(
  input: ProcessPayrollInput,
): Promise<{ run: PayrollRun; payslipsCount: number }> {
  const runNumber = await getNextPayrollRunNumber(input.organizationId);

  // 1. Fetch active employees with active salary assignments
  const activeAssignments = await db
    .select({
      assignmentId: employeeSalaryAssignments.id,
      employeeId: employeeSalaryAssignments.employeeId,
      salaryStructureId: employeeSalaryAssignments.salaryStructureId,
      baseAmount: employeeSalaryAssignments.baseAmount,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(employeeSalaryAssignments)
    .innerJoin(
      employees,
      eq(employeeSalaryAssignments.employeeId, employees.id),
    )
    .where(
      and(
        eq(employeeSalaryAssignments.organizationId, input.organizationId),
        eq(employeeSalaryAssignments.isActive, true),
        eq(employees.status, "ACTIVE"),
      ),
    );

  if (activeAssignments.length === 0) {
    throw new Error(
      "No active employees with assigned salary structures found for payroll.",
    );
  }

  // 2. Insert draft payroll run
  const [run] = await db
    .insert(payrollRuns)
    .values({
      organizationId: input.organizationId,
      runNumber,
      periodStartDate: input.periodStartDate,
      periodEndDate: input.periodEndDate,
      postingDate: input.postingDate,
      status: "DRAFT",
      notes: input.notes ?? null,
    })
    .returning();

  let runGross = 0;
  let runDeductions = 0;
  let runNet = 0;
  let runEmployerContrib = 0;

  // 3. Process each employee
  for (const assign of activeAssignments) {
    // Fetch structure components
    const components = await db
      .select()
      .from(salaryStructureComponents)
      .where(
        eq(
          salaryStructureComponents.salaryStructureId,
          assign.salaryStructureId,
        ),
      )
      .orderBy(asc(salaryStructureComponents.sortOrder));

    let empGross = 0;
    let empDeductions = 0;
    let empEmployerContrib = 0;

    const evaluatedComponents: {
      name: string;
      accountId: string;
      componentType: SalaryComponentType;
      amount: number;
      sortOrder: number;
    }[] = [];

    // First pass: Basic Pay
    const basicComponent = components.find((c) =>
      c.name.toLowerCase().includes("basic"),
    );
    const basicAmount = basicComponent
      ? basicComponent.calculationType === "PERCENT_OF_BASIC" ||
        basicComponent.calculationType === "PERCENT_OF_GROSS"
        ? Math.round((assign.baseAmount * basicComponent.value) / 10000)
        : basicComponent.value || Math.round(assign.baseAmount * 0.5) // Default 50% basic
      : Math.round(assign.baseAmount * 0.5);

    for (const comp of components) {
      let compAmount = 0;
      if (comp.calculationType === "FIXED") {
        compAmount = comp.value;
      } else if (comp.calculationType === "PERCENT_OF_BASIC") {
        compAmount = Math.round((basicAmount * comp.value) / 10000);
      } else if (comp.calculationType === "PERCENT_OF_GROSS") {
        compAmount = Math.round((assign.baseAmount * comp.value) / 10000);
      }

      if (comp.componentType === "EARNING") {
        empGross += compAmount;
      } else if (comp.componentType === "DEDUCTION") {
        empDeductions += compAmount;
      } else if (comp.componentType === "EMPLOYER_CONTRIBUTION") {
        empEmployerContrib += compAmount;
      }

      evaluatedComponents.push({
        name: comp.name,
        accountId: comp.accountId,
        componentType: comp.componentType,
        amount: compAmount,
        sortOrder: comp.sortOrder,
      });
    }

    // If components didn't define earnings, default gross to baseAmount
    if (empGross === 0) {
      empGross = assign.baseAmount;
    }

    const empNet = empGross - empDeductions;

    // Insert payslip
    const [payslip] = await db
      .insert(payslips)
      .values({
        organizationId: input.organizationId,
        payrollRunId: run.id,
        employeeId: assign.employeeId,
        salaryStructureId: assign.salaryStructureId,
        status: "DRAFT",
        workingDays: 30,
        paidDays: 30,
        lopDays: 0,
        grossEarnings: empGross,
        totalDeductions: empDeductions,
        netPay: empNet,
        employerContributions: empEmployerContrib,
      })
      .returning();

    // Insert payslip components
    if (evaluatedComponents.length > 0) {
      await db.insert(payslipComponents).values(
        evaluatedComponents.map((c) => ({
          payslipId: payslip.id,
          accountId: c.accountId,
          name: c.name,
          componentType: c.componentType,
          amount: c.amount,
          sortOrder: c.sortOrder,
        })),
      );
    }

    runGross += empGross;
    runDeductions += empDeductions;
    runNet += empNet;
    runEmployerContrib += empEmployerContrib;
  }

  // Update totals on run
  const [updatedRun] = await db
    .update(payrollRuns)
    .set({
      grossEarningsAmount: runGross,
      totalDeductionsAmount: runDeductions,
      netPayableAmount: runNet,
      employerContributionsAmount: runEmployerContrib,
    })
    .where(eq(payrollRuns.id, run.id))
    .returning();

  return { run: updatedRun, payslipsCount: activeAssignments.length };
}

/**
 * Post Payroll Run to General Ledger:
 * Debit Salaries Expense (Gross)
 * Debit Employer Contributions Expense
 * Credit Net Salaries Payable
 * Credit Statutory Liabilities (PF, ESIC, PT, TDS)
 */
export async function postPayrollRun(
  payrollRunId: string,
  organizationId: string,
): Promise<PayrollRun> {
  const [run] = await db
    .select()
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.id, payrollRunId),
        eq(payrollRuns.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!run) throw new Error("Payroll run not found.");
  if (run.status === "POSTED") return run;
  if (run.status === "VOID") throw new Error("Cannot post a voided payroll run.");

  // Resolve Salary Expense Account
  const [salariesExpenseAccount] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(
        eq(accounts.organizationId, organizationId),
        eq(accounts.subType, "OPERATING_EXPENSES"),
      ),
    )
    .limit(1);

  // Resolve Salaries Payable Liability Account
  const [salariesPayableAccount] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(
        eq(accounts.organizationId, organizationId),
        eq(accounts.subType, "CURRENT_LIABILITIES"),
      ),
    )
    .limit(1);

  if (!salariesExpenseAccount || !salariesPayableAccount) {
    throw new Error(
      "Unable to resolve Salaries Expense or Salaries Payable ledger accounts.",
    );
  }

  const journalLines: {
    accountId: string;
    entryType: "DEBIT" | "CREDIT";
    amount: number;
    remarks: string;
  }[] = [];

  // 1. Debit Gross Salary Expense
  journalLines.push({
    accountId: salariesExpenseAccount.id,
    entryType: "DEBIT",
    amount: run.grossEarningsAmount,
    remarks: `Gross Salaries & Wages for payroll run ${run.runNumber}`,
  });

  // 2. Debit Employer Contributions if any
  if (run.employerContributionsAmount > 0) {
    journalLines.push({
      accountId: salariesExpenseAccount.id,
      entryType: "DEBIT",
      amount: run.employerContributionsAmount,
      remarks: `Employer statutory contributions for run ${run.runNumber}`,
    });
  }

  // 3. Credit Net Salaries Payable
  journalLines.push({
    accountId: salariesPayableAccount.id,
    entryType: "CREDIT",
    amount: run.netPayableAmount,
    remarks: `Net Salaries Payable to employees for run ${run.runNumber}`,
  });

  // 4. Credit Statutory Deductions / Liabilities
  const totalLiabilities =
    run.totalDeductionsAmount + run.employerContributionsAmount;
  if (totalLiabilities > 0) {
    // Group into statutory liabilities account
    const [statutoryAccount] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.organizationId, organizationId),
          eq(accounts.subType, "TAX_AND_STATUTORY_LIABILITIES"),
        ),
      )
      .limit(1);

    const liabilityAccountId =
      statutoryAccount?.id || salariesPayableAccount.id;

    journalLines.push({
      accountId: liabilityAccountId,
      entryType: "CREDIT",
      amount: totalLiabilities,
      remarks: `Statutory deductions (PF, ESIC, PT, TDS) for run ${run.runNumber}`,
    });
  }

  // Post Journal Voucher
  const { journal } = await createJournalVoucher({
    organizationId,
    type: "JOURNAL",
    date: run.postingDate,
    narration: `Payroll disbursement run #${run.runNumber} for period ending ${run.periodEndDate.toISOString().split("T")[0]}`,
    referenceDoc: run.runNumber,
    referenceDocId: run.id,
    lines: journalLines,
    postImmediately: true,
  });

  // Update run and payslips status
  const [postedRun] = await db
    .update(payrollRuns)
    .set({
      status: "POSTED",
      postedAt: new Date(),
      journalId: journal.id,
    })
    .where(eq(payrollRuns.id, run.id))
    .returning();

  await db
    .update(payslips)
    .set({ status: "APPROVED" })
    .where(eq(payslips.payrollRunId, run.id));

  return postedRun;
}

/**
 * Update metadata/dates/notes of a DRAFT payroll run.
 */
export async function updateDraftPayrollRun(
  payrollRunId: string,
  organizationId: string,
  input: {
    periodStartDate: Date;
    periodEndDate: Date;
    postingDate: Date;
    notes?: string | null;
  },
): Promise<PayrollRun> {
  const [run] = await db
    .select()
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.id, payrollRunId),
        eq(payrollRuns.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!run) throw new Error("Payroll run not found.");
  if (run.status !== "DRAFT") {
    throw new Error("Only DRAFT payroll runs can be edited.");
  }

  const [updated] = await db
    .update(payrollRuns)
    .set({
      periodStartDate: input.periodStartDate,
      periodEndDate: input.periodEndDate,
      postingDate: input.postingDate,
      notes: input.notes ?? null,
    })
    .where(eq(payrollRuns.id, payrollRunId))
    .returning();

  return updated;
}

/**
 * Cancel a DRAFT payroll run or Void a POSTED payroll run (reversing GL journal if posted).
 */
export async function voidPayrollRun(
  payrollRunId: string,
  organizationId: string,
  reason?: string,
): Promise<PayrollRun> {
  const [run] = await db
    .select()
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.id, payrollRunId),
        eq(payrollRuns.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!run) throw new Error("Payroll run not found.");
  if (run.status === "VOID") throw new Error("Payroll run is already voided.");

  if (run.status === "POSTED" && run.journalId) {
    await voidJournalVoucher(
      run.journalId,
      organizationId,
      reason?.trim() || `Voided payroll run #${run.runNumber}`,
    );
  }

  const [voidedRun] = await db
    .update(payrollRuns)
    .set({
      status: "VOID",
      notes: reason?.trim()
        ? `${run.notes ? `${run.notes} | ` : ""}Voided: ${reason.trim()}`
        : run.notes,
    })
    .where(eq(payrollRuns.id, run.id))
    .returning();

  await db
    .update(payslips)
    .set({ status: "VOID" })
    .where(eq(payslips.payrollRunId, run.id));

  return voidedRun;
}
