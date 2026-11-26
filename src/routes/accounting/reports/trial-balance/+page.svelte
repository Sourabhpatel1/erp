<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { Printer } from "@lucide/svelte";

  let { data } = $props();

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2">
        <a href="/accounting/reports" class="text-sm text-muted-foreground hover:underline">Reports</a>
        <span class="text-muted-foreground">/</span>
        <h1 class="text-2xl font-bold tracking-tight">Trial Balance</h1>
      </div>
      <p class="text-xs text-muted-foreground mt-0.5">
        Verification of equal debits and credits across all general ledger accounts.
      </p>
    </div>

    <!-- Date selector & Print -->
    <div class="flex items-center gap-3">
      <form method="GET" class="flex items-center gap-2">
        <span class="text-xs font-semibold text-muted-foreground">As of Date:</span>
        <Input type="date" name="asOf" value={data.asOfDate} class="h-8 w-36 text-xs" />
        <Button type="submit" size="sm" variant="secondary" class="h-8 text-xs">Update</Button>
      </form>
      <a href="/accounting/reports/trial-balance/print?asOf={data.asOfDate}">
        <Button variant="outline" size="sm" class="h-8 text-xs flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-3.5 w-3.5" />
          <span>Print Report</span>
        </Button>
      </a>
    </div>
  </div>

  <!-- Equilibrium Status Banner -->
  {#if data.isBalanced}
    <div class="rounded-lg border p-4 bg-green-500/10 border-green-500/30 text-green-900 dark:text-green-300 text-sm flex items-center justify-between">
      <div class="flex items-center gap-2 font-medium">
        <span>✓</span>
        <span>Trial Balance is in perfect mathematical equilibrium. Total Debits match Total Credits exactly.</span>
      </div>
      <Badge variant="default" class="bg-green-600">BALANCED</Badge>
    </div>
  {:else}
    <div class="rounded-lg border p-4 bg-destructive/10 border-destructive/30 text-destructive text-sm flex items-center justify-between">
      <div class="flex items-center gap-2 font-medium">
        <span>⚠</span>
        <span>Out of Balance: Total Debits do not equal Total Credits. Check recent vouchers.</span>
      </div>
      <Badge variant="destructive">OUT OF BALANCE</Badge>
    </div>
  {/if}

  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row class="bg-muted/40">
          <Table.Head class="w-28">Code</Table.Head>
          <Table.Head>Account Title</Table.Head>
          <Table.Head class="w-32">Classification</Table.Head>
          <Table.Head class="text-right w-44">Debit Balance (Dr)</Table.Head>
          <Table.Head class="text-right w-44">Credit Balance (Cr)</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#if data.rows.length === 0}
          <Table.Row>
            <Table.Cell colspan={5} class="text-center py-10 text-muted-foreground">
              No transactions recorded up to {data.asOfDate}.
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each data.rows as row}
            <Table.Row>
              <Table.Cell class="font-mono text-xs">{row.code ?? "—"}</Table.Cell>
              <Table.Cell class="font-medium text-foreground">{row.name}</Table.Cell>
              <Table.Cell>
                <span class="text-xs px-2 py-0.5 rounded-full bg-muted font-semibold text-muted-foreground">
                  {row.type}
                </span>
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-xs font-semibold text-blue-600">
                {row.debitBalance > 0 ? formatCurrency(row.debitBalance) : "—"}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-xs font-semibold text-amber-600">
                {row.creditBalance > 0 ? formatCurrency(row.creditBalance) : "—"}
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}
      </Table.Body>
      <Table.Footer>
        <Table.Row class="bg-muted/70 font-bold text-sm">
          <Table.Cell colspan={3} class="text-right uppercase">Grand Total</Table.Cell>
          <Table.Cell class="text-right font-mono text-blue-700">{formatCurrency(data.grandTotalDebit)}</Table.Cell>
          <Table.Cell class="text-right font-mono text-amber-700">{formatCurrency(data.grandTotalCredit)}</Table.Cell>
        </Table.Row>
      </Table.Footer>
    </Table.Root>
  </Card.Root>
</div>
