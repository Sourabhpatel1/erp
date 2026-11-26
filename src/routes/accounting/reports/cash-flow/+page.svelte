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
        <h1 class="text-2xl font-bold tracking-tight">Cash Flow Statement</h1>
      </div>
      <p class="text-xs text-muted-foreground mt-0.5">
        Indirect method: Operating, Investing, and Financing cash flows with opening-to-closing cash reconciliation.
      </p>
    </div>

    <div class="flex items-center gap-3">
      <form method="GET" class="flex items-center gap-2">
        <Input type="date" name="from" value={data.fromDate} class="h-8 w-36 text-xs" />
        <span class="text-xs text-muted-foreground">to</span>
        <Input type="date" name="to" value={data.toDate} class="h-8 w-36 text-xs" />
        <Button type="submit" size="sm" variant="secondary" class="h-8 text-xs">Update</Button>
      </form>
      <a href="/accounting/reports/cash-flow/print?from={data.fromDate}&to={data.toDate}">
        <Button variant="outline" size="sm" class="h-8 text-xs flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-3.5 w-3.5" />
          <span>Print Statement</span>
        </Button>
      </a>
    </div>
  </div>

  <!-- Reconciliation Status -->
  {#if data.isReconciled}
    <div class="rounded-lg border p-3.5 bg-green-500/10 border-green-500/30 text-green-900 dark:text-green-300 text-xs flex items-center justify-between">
      <div class="flex items-center gap-2 font-medium">
        <span>✓</span>
        <span>Cash Flow reconciled: Opening Cash + Net Cash Movement equals Closing Cash & Bank Balances.</span>
      </div>
      <Badge variant="default" class="bg-green-600">RECONCILED</Badge>
    </div>
  {/if}

  <!-- KPI Summary Cards -->
  <div class="grid grid-cols-2 sm:grid-cols-5 gap-4">
    <Card.Root class="p-4">
      <span class="text-[11px] text-muted-foreground uppercase font-semibold">Opening Cash</span>
      <div class="text-base font-mono font-bold mt-1">{formatCurrency(data.openingCash)}</div>
    </Card.Root>
    <Card.Root class="p-4">
      <span class="text-[11px] text-muted-foreground uppercase font-semibold">Operating (A)</span>
      <div class="text-base font-mono font-bold mt-1 {data.netCashFromOperating >= 0 ? 'text-green-600' : 'text-red-600'}">
        {formatCurrency(data.netCashFromOperating)}
      </div>
    </Card.Root>
    <Card.Root class="p-4">
      <span class="text-[11px] text-muted-foreground uppercase font-semibold">Investing (B)</span>
      <div class="text-base font-mono font-bold mt-1 {data.netCashFromInvesting >= 0 ? 'text-green-600' : 'text-red-600'}">
        {formatCurrency(data.netCashFromInvesting)}
      </div>
    </Card.Root>
    <Card.Root class="p-4">
      <span class="text-[11px] text-muted-foreground uppercase font-semibold">Financing (C)</span>
      <div class="text-base font-mono font-bold mt-1 {data.netCashFromFinancing >= 0 ? 'text-green-600' : 'text-red-600'}">
        {formatCurrency(data.netCashFromFinancing)}
      </div>
    </Card.Root>
    <Card.Root class="p-4 border-primary/40 bg-primary/5">
      <span class="text-[11px] text-primary uppercase font-semibold">Closing Cash</span>
      <div class="text-base font-mono font-bold text-primary mt-1">{formatCurrency(data.closingCash)}</div>
    </Card.Root>
  </div>

  <!-- Tabular Statement -->
  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.Head class="w-28">Code</Table.Head>
          <Table.Head>Particulars</Table.Head>
          <Table.Head class="text-right w-44">Amount (₹)</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        <!-- A. Operating Activities -->
        <Table.Row class="bg-muted/30 font-bold">
          <Table.Cell colspan={2} class="text-xs uppercase tracking-wider">
            A. Cash Flows from Operating Activities
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.netCashFromOperating)}
          </Table.Cell>
        </Table.Row>

        <Table.Row>
          <Table.Cell class="font-mono text-xs text-muted-foreground">—</Table.Cell>
          <Table.Cell class="font-medium">Net Profit / (Loss) Before Tax & Adjustments</Table.Cell>
          <Table.Cell class="text-right font-mono">{formatCurrency(data.netProfit)}</Table.Cell>
        </Table.Row>

        {#if data.operatingNonCashItems.length > 0}
          <Table.Row class="bg-muted/10">
            <Table.Cell colspan={3} class="text-xs font-semibold text-muted-foreground pl-6">
              Non-Cash Adjustments
            </Table.Cell>
          </Table.Row>
          {#each data.operatingNonCashItems as item}
            <Table.Row>
              <Table.Cell class="font-mono text-xs pl-6">{item.code ?? "—"}</Table.Cell>
              <Table.Cell>
                <a href="/accounting/reports/ledger?accountId={item.accountId}" class="hover:underline">
                  {item.name}
                </a>
              </Table.Cell>
              <Table.Cell class="text-right font-mono">{formatCurrency(item.amount)}</Table.Cell>
            </Table.Row>
          {/each}
        {/if}

        {#if data.workingCapitalItems.length > 0}
          <Table.Row class="bg-muted/10">
            <Table.Cell colspan={3} class="text-xs font-semibold text-muted-foreground pl-6">
              Changes in Working Capital
            </Table.Cell>
          </Table.Row>
          {#each data.workingCapitalItems as item}
            <Table.Row>
              <Table.Cell class="font-mono text-xs pl-6">{item.code ?? "—"}</Table.Cell>
              <Table.Cell>
                <a href="/accounting/reports/ledger?accountId={item.accountId}" class="hover:underline">
                  {item.name}
                </a>
                <span class="text-[11px] text-muted-foreground ml-1">
                  ({item.amount >= 0 ? "Cash Inflow / Liability Increase" : "Cash Outflow / Asset Increase"})
                </span>
              </Table.Cell>
              <Table.Cell class="text-right font-mono {item.amount < 0 ? 'text-red-600' : ''}">
                {formatCurrency(item.amount)}
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}

        <Table.Row class="border-b-2 font-semibold bg-muted/20">
          <Table.Cell colspan={2} class="text-right text-xs uppercase tracking-wider">
            Net Cash Generated from Operating Activities (A)
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.netCashFromOperating)}
          </Table.Cell>
        </Table.Row>

        <!-- B. Investing Activities -->
        <Table.Row class="bg-muted/30 font-bold">
          <Table.Cell colspan={2} class="text-xs uppercase tracking-wider">
            B. Cash Flows from Investing Activities
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.netCashFromInvesting)}
          </Table.Cell>
        </Table.Row>

        {#if data.investingItems.length === 0}
          <Table.Row>
            <Table.Cell colspan={3} class="text-xs text-muted-foreground italic pl-6 py-3">
              No investing cash flows recorded during this period.
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each data.investingItems as item}
            <Table.Row>
              <Table.Cell class="font-mono text-xs pl-6">{item.code ?? "—"}</Table.Cell>
              <Table.Cell>
                <a href="/accounting/reports/ledger?accountId={item.accountId}" class="hover:underline">
                  {item.name}
                </a>
              </Table.Cell>
              <Table.Cell class="text-right font-mono {item.amount < 0 ? 'text-red-600' : ''}">
                {formatCurrency(item.amount)}
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}

        <Table.Row class="border-b-2 font-semibold bg-muted/20">
          <Table.Cell colspan={2} class="text-right text-xs uppercase tracking-wider">
            Net Cash Used in / from Investing Activities (B)
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.netCashFromInvesting)}
          </Table.Cell>
        </Table.Row>

        <!-- C. Financing Activities -->
        <Table.Row class="bg-muted/30 font-bold">
          <Table.Cell colspan={2} class="text-xs uppercase tracking-wider">
            C. Cash Flows from Financing Activities
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.netCashFromFinancing)}
          </Table.Cell>
        </Table.Row>

        {#if data.financingItems.length === 0}
          <Table.Row>
            <Table.Cell colspan={3} class="text-xs text-muted-foreground italic pl-6 py-3">
              No financing cash flows recorded during this period.
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each data.financingItems as item}
            <Table.Row>
              <Table.Cell class="font-mono text-xs pl-6">{item.code ?? "—"}</Table.Cell>
              <Table.Cell>
                <a href="/accounting/reports/ledger?accountId={item.accountId}" class="hover:underline">
                  {item.name}
                </a>
              </Table.Cell>
              <Table.Cell class="text-right font-mono {item.amount < 0 ? 'text-red-600' : 'text-green-600'}">
                {formatCurrency(item.amount)}
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}

        <Table.Row class="border-b-2 font-semibold bg-muted/20">
          <Table.Cell colspan={2} class="text-right text-xs uppercase tracking-wider">
            Net Cash Generated from Financing Activities (C)
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.netCashFromFinancing)}
          </Table.Cell>
        </Table.Row>

        <!-- Reconciliation Summary -->
        <Table.Row class="bg-muted/40 font-bold">
          <Table.Cell colspan={2} class="text-right uppercase text-xs tracking-wider">
            Net Increase / (Decrease) in Cash & Equivalents (A + B + C)
          </Table.Cell>
          <Table.Cell class="text-right font-mono">
            {formatCurrency(data.computedNetCashChange)}
          </Table.Cell>
        </Table.Row>
        <Table.Row>
          <Table.Cell colspan={2} class="text-right text-xs text-muted-foreground">
            Add: Opening Cash & Cash Equivalents ({data.fromDate})
          </Table.Cell>
          <Table.Cell class="text-right font-mono">{formatCurrency(data.openingCash)}</Table.Cell>
        </Table.Row>
        <Table.Row class="bg-primary/10 font-bold text-primary border-t-2 border-primary">
          <Table.Cell colspan={2} class="text-right uppercase text-xs tracking-wider">
            Closing Cash & Cash Equivalents ({data.toDate})
          </Table.Cell>
          <Table.Cell class="text-right font-mono text-base">
            {formatCurrency(data.closingCash)}
          </Table.Cell>
        </Table.Row>
      </Table.Body>
    </Table.Root>
  </Card.Root>
</div>
