<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";

  let { data, form } = $props();

  let isSubmitting = $state(false);

  // Initialize dates to current month range
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split("T")[0];
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .split("T")[0];

  let periodStartDate = $state(firstDay);
  let periodEndDate = $state(lastDay);
  let postingDate = $state(lastDay);
  let notes = $state("");

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }
</script>

<div class="p-8 space-y-6 max-w-4xl mx-auto">
  <div class="flex items-center justify-between">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a href="/hr" class="text-xs text-muted-foreground hover:underline">
          &larr; Back to Payroll Hub
        </a>
      </div>
      <h1 class="text-3xl font-bold tracking-tight">Run Monthly Payroll</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Calculate monthly gross compensation, statutory deductions, and net salary payables for active staff.
      </p>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if data.eligibleEmployees.length === 0}
    <div class="rounded-md bg-amber-500/15 p-4 text-sm text-amber-800 dark:text-amber-400 font-medium border border-amber-500/20">
      No active employees with assigned salary structures found. Please assign salary CTC to employees in the HR hub before running payroll.
    </div>
  {/if}

  <form
    method="POST"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ update }) => {
        isSubmitting = false;
        await update();
      };
    }}
    class="space-y-6"
  >
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Pay Period & Posting Dates</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="pStart">Pay Period Start *</Label>
            <Input id="pStart" name="periodStartDate" type="date" bind:value={periodStartDate} required />
          </div>

          <div class="space-y-2">
            <Label for="pEnd">Pay Period End *</Label>
            <Input id="pEnd" name="periodEndDate" type="date" bind:value={periodEndDate} required />
          </div>

          <div class="space-y-2">
            <Label for="postDate">Accounting Posting Date *</Label>
            <Input id="postDate" name="postingDate" type="date" bind:value={postingDate} required />
          </div>

          <div class="space-y-2 sm:col-span-3">
            <Label for="notes">Notes / Payroll Run Remarks</Label>
            <Input
              id="notes"
              name="notes"
              placeholder="e.g. Regular monthly payroll execution"
              bind:value={notes}
            />
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between pb-2">
        <div>
          <Card.Title class="text-base font-semibold">Eligible Staff on Payroll ({data.eligibleEmployees.length})</Card.Title>
          <Card.Description>Employees included in this calculation batch.</Card.Description>
        </div>
        <div class="text-right">
          <span class="text-xs text-muted-foreground block">Projected Total Gross</span>
          <span class="text-base font-mono font-bold text-primary">
            {formatCurrency(data.totalCommittedGross)}
          </span>
        </div>
      </Card.Header>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Code</Table.Head>
              <Table.Head>Employee Name</Table.Head>
              <Table.Head class="text-right">Base Monthly CTC</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.eligibleEmployees as emp}
              <Table.Row>
                <Table.Cell class="font-mono text-xs">{emp.employeeCode}</Table.Cell>
                <Table.Cell class="font-medium text-sm">{emp.firstName} {emp.lastName}</Table.Cell>
                <Table.Cell class="text-right font-mono text-sm">{formatCurrency(emp.baseAmount)}</Table.Cell>
              </Table.Row>
            {/each}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>

    <div class="flex justify-end gap-3 pt-4 border-t">
      <a href="/hr">
        <Button type="button" variant="outline">
          Cancel
        </Button>
      </a>
      <Button
        type="submit"
        disabled={isSubmitting || data.eligibleEmployees.length === 0}
      >
        {isSubmitting ? "Calculating..." : "Execute Payroll Calculation"}
      </Button>
    </div>
  </form>
</div>
