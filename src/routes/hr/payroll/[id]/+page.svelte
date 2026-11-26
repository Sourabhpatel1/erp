<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();

  let isSubmitting = $state(false);

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }

  function formatDate(d: Date | string | null): string {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <!-- Actions Bar -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
    <div class="flex items-center gap-3">
      <a href="/hr" class="text-sm text-muted-foreground hover:underline">
        &larr; Back to Payroll Hub
      </a>
      <span class="text-muted-foreground">|</span>
      <span class="font-mono text-sm font-semibold">{data.run.runNumber}</span>
      {#if data.run.status === "POSTED"}
        <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400">
          POSTED
        </Badge>
      {:else}
        <Badge variant="secondary">DRAFT</Badge>
      {/if}
    </div>

    <div class="flex items-center gap-3">
      <Button variant="outline" onclick={() => window.print()}>
        Print / PDF
      </Button>

      {#if data.run.status === "DRAFT"}
        <form
          method="POST"
          action="?/postPayroll"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
            };
          }}
        >
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Posting..." : "Confirm & Post GL Voucher"}
          </Button>
        </form>
      {/if}

      {#if data.run.journalId}
        <a href="/accounting/journals/{data.run.journalId}">
          <Button variant="outline" class="text-primary font-mono text-xs">
            View Voucher #{data.run.journalNumber}
          </Button>
        </a>
      {/if}
    </div>
  </div>

  <!-- Messages -->
  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20 print:hidden">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20 print:hidden">
      Payroll run posted to General Ledger and payslips approved.
    </div>
  {/if}

  <!-- Header Card -->
  <Card.Root>
    <Card.Header>
      <div class="flex justify-between items-start">
        <div>
          <Card.Title class="text-2xl">{data.organization.name}</Card.Title>
          <Card.Description class="mt-1">
            Payroll Disbursement Run #{data.run.runNumber}
          </Card.Description>
        </div>
        <div class="text-right">
          <span class="text-xs text-muted-foreground block">Net Salaries Payable</span>
          <div class="text-2xl font-bold font-mono text-primary">
            {formatCurrency(data.run.netPayableAmount)}
          </div>
        </div>
      </div>
    </Card.Header>
    <Card.Content>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm border-t pt-4">
        <div>
          <span class="text-xs text-muted-foreground block">Pay Period</span>
          <span>{formatDate(data.run.periodStartDate)} – {formatDate(data.run.periodEndDate)}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Accounting Posting Date</span>
          <span>{formatDate(data.run.postingDate)}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Gross Earnings (Salaries Expense)</span>
          <span class="font-mono font-semibold">{formatCurrency(data.run.grossEarningsAmount)}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Total Deductions (PF/PT/TDS)</span>
          <span class="font-mono font-semibold text-amber-600 dark:text-amber-400">
            {formatCurrency(data.run.totalDeductionsAmount)}
          </span>
        </div>
      </div>
    </Card.Content>
  </Card.Root>

  <!-- Payslips Register Table -->
  <Card.Root>
    <Card.Header>
      <Card.Title class="text-base font-semibold">
        Employee Payslips Register ({data.payslips.length})
      </Card.Title>
      <Card.Description>Individual compensation breakdown and bank account credit details.</Card.Description>
    </Card.Header>
    <Card.Content class="p-0">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Code</Table.Head>
            <Table.Head>Employee Name</Table.Head>
            <Table.Head>Designation & Dept</Table.Head>
            <Table.Head class="text-right">Days</Table.Head>
            <Table.Head class="text-right">Gross Earnings</Table.Head>
            <Table.Head class="text-right">Deductions</Table.Head>
            <Table.Head class="text-right">Net Pay (₹)</Table.Head>
            <Table.Head>Bank / PAN Mandate</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each data.payslips as p}
            <Table.Row>
              <Table.Cell class="font-mono text-xs font-semibold">{p.employeeCode}</Table.Cell>
              <Table.Cell class="font-medium text-sm">
                {p.firstName} {p.lastName}
              </Table.Cell>
              <Table.Cell class="text-xs text-muted-foreground">
                {p.designation || "Staff"}
                <span class="block">{p.departmentName || "General"}</span>
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-xs">{p.paidDays} / {p.workingDays}</Table.Cell>
              <Table.Cell class="text-right font-mono text-xs">{formatCurrency(p.grossEarnings)}</Table.Cell>
              <Table.Cell class="text-right font-mono text-xs text-amber-600 dark:text-amber-400">
                {formatCurrency(p.totalDeductions)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-sm font-bold text-primary">
                {formatCurrency(p.netPay)}
              </Table.Cell>
              <Table.Cell class="text-xs text-muted-foreground font-mono">
                {#if p.bankAccountNumber}
                  <div>A/C: {p.bankAccountNumber}</div>
                  {#if p.bankIfscCode}<div>IFSC: {p.bankIfscCode}</div>{/if}
                {:else if p.panNumber}
                  <div>PAN: {p.panNumber}</div>
                {:else}
                  <span>Cash / Cheque</span>
                {/if}
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </Card.Content>
  </Card.Root>
</div>
