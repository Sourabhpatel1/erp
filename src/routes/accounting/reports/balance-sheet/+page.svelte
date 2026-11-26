<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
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

<div class="p-8 space-y-6 max-w-6xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2">
        <a href="/accounting/reports" class="text-sm text-muted-foreground hover:underline">Reports</a>
        <span class="text-muted-foreground">/</span>
        <h1 class="text-2xl font-bold tracking-tight">Balance Sheet</h1>
      </div>
      <p class="text-xs text-muted-foreground mt-0.5">
        Statement of Financial Position: Assets, Liabilities, and Shareholders' Equity.
      </p>
    </div>

    <div class="flex items-center gap-3">
      <form method="GET" class="flex items-center gap-2">
        <span class="text-xs font-semibold text-muted-foreground">As of Date:</span>
        <Input type="date" name="asOf" value={data.asOfDate} class="h-8 w-36 text-xs" />
        <Button type="submit" size="sm" variant="secondary" class="h-8 text-xs">Update</Button>
      </form>
      <a href="/accounting/reports/balance-sheet/print?asOf={data.asOfDate}">
        <Button variant="outline" size="sm" class="h-8 text-xs flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-3.5 w-3.5" />
          <span>Print Statement</span>
        </Button>
      </a>
    </div>
  </div>

  <!-- Accounting Invariant Status -->
  {#if data.isBalanced}
    <div class="rounded-lg border p-4 bg-green-500/10 border-green-500/30 text-green-900 dark:text-green-300 text-sm flex items-center justify-between">
      <div class="flex items-center gap-2 font-medium">
        <span>✓</span>
        <span>Fundamental Accounting Equation holds: Total Assets = Total Liabilities + Total Equity.</span>
      </div>
      <Badge variant="default" class="bg-green-600">BALANCED</Badge>
    </div>
  {:else}
    <div class="rounded-lg border p-4 bg-destructive/10 border-destructive/30 text-destructive text-sm flex items-center justify-between">
      <div class="flex items-center gap-2 font-medium">
        <span>⚠</span>
        <span>Balance Sheet equation disparity detected. Review unposted or manual journal entries.</span>
      </div>
      <Badge variant="destructive">DISCREPANCY</Badge>
    </div>
  {/if}

  <!-- Two Column Sheet Layout -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
    <!-- LEFT: ASSETS -->
    <Card.Root class="p-6 flex flex-col justify-between gap-6 h-full">
      <div class="space-y-6">
        <div class="flex items-center justify-between border-b pb-3">
          <h2 class="text-lg font-bold tracking-tight">ASSETS</h2>
          <span class="text-xs font-semibold px-2 py-0.5 rounded bg-muted">USES OF FUNDS</span>
        </div>

        <div class="space-y-4">
          {#if data.assetRows.length === 0}
            <div class="text-xs text-muted-foreground py-6 text-center italic">No asset balances recorded.</div>
          {:else}
            <div class="space-y-2 text-xs">
              {#each data.assetRows as row}
                <div class="flex items-center justify-between py-1.5 border-b border-border/40">
                  <div>
                    <span class="font-medium text-foreground">{row.name}</span>
                    <span class="text-[10px] text-muted-foreground ml-1 font-mono">({row.code ?? "—"})</span>
                    <div class="text-[10px] text-muted-foreground">{row.subType.replace(/_/g, " ")}</div>
                  </div>
                  <span class="font-mono text-sm font-semibold text-blue-600">{formatCurrency(row.amount)}</span>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </div>

      <div class="flex items-center justify-between pt-4 border-t-2 font-bold text-base bg-muted/30 p-3 rounded-lg mt-auto">
        <span class="uppercase">TOTAL ASSETS</span>
        <span class="font-mono text-lg text-blue-700">{formatCurrency(data.totalAssets)}</span>
      </div>
    </Card.Root>

    <!-- RIGHT: LIABILITIES & EQUITY -->
    <Card.Root class="p-6 flex flex-col justify-between gap-6 h-full">
      <div class="space-y-6">
        <div class="flex items-center justify-between border-b pb-3">
          <h2 class="text-lg font-bold tracking-tight">LIABILITIES & EQUITY</h2>
          <span class="text-xs font-semibold px-2 py-0.5 rounded bg-muted">SOURCES OF FUNDS</span>
        </div>

      <!-- Liabilities section -->
      <div class="space-y-3">
        <h3 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">Liabilities</h3>
        {#if data.liabilityRows.length === 0}
          <div class="text-xs text-muted-foreground py-2 italic">No liability balances recorded.</div>
        {:else}
          <div class="space-y-2 text-xs">
            {#each data.liabilityRows as row}
              <div class="flex items-center justify-between py-1.5 border-b border-border/40">
                <div>
                  <span class="font-medium text-foreground">{row.name}</span>
                  <span class="text-[10px] text-muted-foreground ml-1 font-mono">({row.code ?? "—"})</span>
                  <div class="text-[10px] text-muted-foreground">{row.subType.replace(/_/g, " ")}</div>
                </div>
                <span class="font-mono text-sm font-semibold text-amber-600">{formatCurrency(row.amount)}</span>
              </div>
            {/each}
          </div>
        {/if}
        <div class="flex items-center justify-between pt-1 font-semibold text-xs text-muted-foreground">
          <span>Subtotal Liabilities:</span>
          <span class="font-mono">{formatCurrency(data.totalLiabilities)}</span>
        </div>
      </div>

      <!-- Equity section -->
      <div class="space-y-3 pt-3 border-t">
        <h3 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">Owners' Equity</h3>
        <div class="space-y-2 text-xs">
          {#each data.equityRows as row}
            <div class="flex items-center justify-between py-1.5 border-b border-border/40">
              <div>
                <span class="font-medium text-foreground">{row.name}</span>
                <span class="text-[10px] text-muted-foreground ml-1 font-mono">({row.code ?? "—"})</span>
              </div>
              <span class="font-mono text-sm font-semibold">{formatCurrency(row.amount)}</span>
            </div>
          {/each}

          <!-- Flow-through of current net profit -->
          <div class="flex items-center justify-between py-1.5 border-b border-border/40 bg-muted/20 px-2 rounded">
            <div>
              <span class="font-medium text-foreground">Current Period Net Earnings</span>
              <div class="text-[10px] text-muted-foreground">Flows through from Profit & Loss</div>
            </div>
            <span class="font-mono text-sm font-semibold {data.retainedEarningsCurrentPeriod >= 0 ? 'text-green-600' : 'text-destructive'}">
              {formatCurrency(data.retainedEarningsCurrentPeriod)}
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between pt-1 font-semibold text-xs text-muted-foreground">
          <span>Subtotal Equity:</span>
          <span class="font-mono">{formatCurrency(data.totalEquity)}</span>
        </div>
      </div>
      </div>

      <div class="flex items-center justify-between pt-4 border-t-2 font-bold text-base bg-muted/30 p-3 rounded-lg mt-auto">
        <span class="uppercase">TOTAL LIABILITIES & EQUITY</span>
        <span class="font-mono text-lg text-primary">{formatCurrency(data.totalLiabilitiesAndEquity)}</span>
      </div>
    </Card.Root>
  </div>
</div>
