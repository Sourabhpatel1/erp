<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Printer } from "@lucide/svelte";

  let { data } = $props();

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }

  const grossMargin = $derived(
    data.totalRevenues > 0 ? ((data.grossProfit / data.totalRevenues) * 100).toFixed(1) : "0.0"
  );

  const netMargin = $derived(
    data.totalRevenues > 0 ? ((data.netProfit / data.totalRevenues) * 100).toFixed(1) : "0.0"
  );
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2">
        <a href="/accounting/reports" class="text-sm text-muted-foreground hover:underline">Reports</a>
        <span class="text-muted-foreground">/</span>
        <h1 class="text-2xl font-bold tracking-tight">Profit & Loss Statement</h1>
      </div>
      <p class="text-xs text-muted-foreground mt-0.5">
        Income statement: revenue, cost of goods sold, operating expenses, and net earnings.
      </p>
    </div>

    <div class="flex items-center gap-3">
      <form method="GET" class="flex items-center gap-2">
        <Input type="date" name="from" value={data.fromDate} class="h-8 w-36 text-xs" />
        <span class="text-xs text-muted-foreground">to</span>
        <Input type="date" name="to" value={data.toDate} class="h-8 w-36 text-xs" />
        <Button type="submit" size="sm" variant="secondary" class="h-8 text-xs">Update</Button>
      </form>
      <a href="/accounting/reports/profit-loss/print?from={data.fromDate}&to={data.toDate}">
        <Button variant="outline" size="sm" class="h-8 text-xs flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-3.5 w-3.5" />
          <span>Print Statement</span>
        </Button>
      </a>
    </div>
  </div>

  <!-- KPI Cards -->
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
    <Card.Root class="p-4">
      <span class="text-xs text-muted-foreground uppercase font-semibold">Total Revenue</span>
      <div class="text-lg font-mono font-bold text-foreground mt-1">{formatCurrency(data.totalRevenues)}</div>
    </Card.Root>
    <Card.Root class="p-4">
      <span class="text-xs text-muted-foreground uppercase font-semibold">Gross Profit</span>
      <div class="text-lg font-mono font-bold text-foreground mt-1">
        {formatCurrency(data.grossProfit)}
        <span class="text-xs text-muted-foreground font-normal ml-1">({grossMargin}%)</span>
      </div>
    </Card.Root>
    <Card.Root class="p-4">
      <span class="text-xs text-muted-foreground uppercase font-semibold">Operating Expenses</span>
      <div class="text-lg font-mono font-bold text-muted-foreground mt-1">{formatCurrency(data.totalOpex)}</div>
    </Card.Root>
    <Card.Root class="p-4">
      <span class="text-xs text-muted-foreground uppercase font-semibold">Net Profit / (Loss)</span>
      <div class="text-lg font-mono font-bold mt-1 {data.netProfit >= 0 ? 'text-green-600' : 'text-destructive'}">
        {formatCurrency(data.netProfit)}
        <span class="text-xs font-normal ml-1">({netMargin}%)</span>
      </div>
    </Card.Root>
  </div>

  <!-- Detailed P&L Statement Structure -->
  <Card.Root class="p-6 space-y-6">
    <!-- 1. Operating Revenue -->
    <div class="space-y-2">
      <div class="flex items-center justify-between border-b pb-2 font-bold text-sm">
        <span>1. Operating Revenue</span>
        <span class="font-mono text-base">{formatCurrency(data.totalRevenues)}</span>
      </div>
      {#if data.revenueRows.length === 0}
        <div class="text-xs text-muted-foreground py-2 italic pl-4">No revenue transactions recorded.</div>
      {:else}
        <div class="space-y-1 pl-4 text-xs">
          {#each data.revenueRows as row}
            <div class="flex items-center justify-between py-1 text-muted-foreground">
              <span>{row.code ? `${row.code} - ` : ""}{row.name}</span>
              <span class="font-mono text-foreground font-medium">{formatCurrency(row.amount)}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- 2. Cost of Goods Sold -->
    <div class="space-y-2">
      <div class="flex items-center justify-between border-b pb-2 font-bold text-sm">
        <span>2. Cost of Goods Sold (COGS)</span>
        <span class="font-mono text-base text-muted-foreground">({formatCurrency(data.totalCogs)})</span>
      </div>
      {#if data.cogsRows.length === 0}
        <div class="text-xs text-muted-foreground py-2 italic pl-4">No direct cost transactions recorded.</div>
      {:else}
        <div class="space-y-1 pl-4 text-xs">
          {#each data.cogsRows as row}
            <div class="flex items-center justify-between py-1 text-muted-foreground">
              <span>{row.code ? `${row.code} - ` : ""}{row.name}</span>
              <span class="font-mono text-foreground font-medium">{formatCurrency(row.amount)}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Gross Profit Highlight -->
    <div class="flex items-center justify-between p-3 rounded-lg bg-muted/40 font-bold text-sm">
      <span>GROSS PROFIT</span>
      <span class="font-mono text-base">{formatCurrency(data.grossProfit)}</span>
    </div>

    <!-- 3. Operating Expenses -->
    <div class="space-y-2">
      <div class="flex items-center justify-between border-b pb-2 font-bold text-sm">
        <span>3. Operating & Administrative Expenses</span>
        <span class="font-mono text-base text-muted-foreground">({formatCurrency(data.totalOpex)})</span>
      </div>
      {#if data.opexRows.length === 0}
        <div class="text-xs text-muted-foreground py-2 italic pl-4">No operating expenses recorded.</div>
      {:else}
        <div class="space-y-1 pl-4 text-xs">
          {#each data.opexRows as row}
            <div class="flex items-center justify-between py-1 text-muted-foreground">
              <span>{row.code ? `${row.code} - ` : ""}{row.name}</span>
              <span class="font-mono text-foreground font-medium">{formatCurrency(row.amount)}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Net Profit Highlight -->
    <div class="flex items-center justify-between p-4 rounded-lg border-2 {data.netProfit >= 0 ? 'bg-green-500/10 border-green-500/30 text-green-900 dark:text-green-300' : 'bg-destructive/10 border-destructive/30 text-destructive'} font-bold text-base">
      <span class="uppercase">NET PROFIT / (LOSS)</span>
      <span class="font-mono text-xl">{formatCurrency(data.netProfit)}</span>
    </div>
  </Card.Root>
</div>
