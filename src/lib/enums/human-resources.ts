export const employmentStatuses = [
  "ACTIVE",
  "ON_NOTICE",
  "SUSPENDED",
  "TERMINATED",
  "RESIGNED",
] as const;
export type EmploymentStatus = (typeof employmentStatuses)[number];

export const employmentTypes = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "CONSULTANT",
] as const;
export type EmploymentType = (typeof employmentTypes)[number];

export const payFrequencies = ["MONTHLY", "BIWEEKLY", "WEEKLY"] as const;
export type PayFrequency = (typeof payFrequencies)[number];

export const salaryComponentTypes = [
  "EARNING",
  "DEDUCTION",
  "EMPLOYER_CONTRIBUTION",
] as const;
export type SalaryComponentType = (typeof salaryComponentTypes)[number];

export const calculationTypes = [
  "FIXED",
  "PERCENT_OF_BASIC",
  "PERCENT_OF_GROSS",
] as const;
export type CalculationType = (typeof calculationTypes)[number];

export const payrollRunStatuses = [
  "DRAFT",
  "APPROVED",
  "POSTED",
  "VOID",
] as const;
export type PayrollRunStatus = (typeof payrollRunStatuses)[number];

export const payslipStatuses = ["DRAFT", "APPROVED", "PAID", "VOID"] as const;
export type PayslipStatus = (typeof payslipStatuses)[number];
