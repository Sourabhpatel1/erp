<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";

  let { data } = $props();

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

<div class="p-8 space-y-8 max-w-7xl mx-auto">
  {#if !data.hasOrg}
    <Card.Root class="border-primary/20 bg-primary/5">
      <Card.Header>
        <Card.Title class="text-xl">No Active Organization Selected</Card.Title>
        <Card.Description>
          To manage accounting, inventory, and operations, create or select an active organization.
        </Card.Description>
      </Card.Header>
      <Card.Footer>
        <a href="/org/new">
          <Button>Create Your First Organization</Button>
        </a>
      </Card.Footer>
    </Card.Root>
  {:else}
    <!-- Executive Header with Quick Actions -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-3xl font-bold tracking-tight">Executive Dashboard</h1>
        <p class="text-sm text-muted-foreground mt-1">
          {data.organization?.name} — Real-time financial, operational, and tax pulse.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <a href="/sales/new">
          <Button size="sm">+ New Sales Invoice</Button>
        </a>
        <a href="/purchase/new">
          <Button size="sm" variant="outline">+ Purchase Bill</Button>
        </a>
        <a href="/accounting/journals/new">
          <Button size="sm" variant="outline">+ Journal Voucher</Button>
        </a>
        <a href="/hr/employees/new">
          <Button size="sm" variant="outline">+ New Employee</Button>
        </a>
      </div>
    </div>

    <!-- Financial & Operational Metric Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      <Card.Root>
        <Card.Header class="pb-2">
          <Card.Description class="text-xs font-semibold uppercase tracking-wider">Inventory Stock Asset</Card.Description>
          <Card.Title class="text-2xl font-bold font-mono text-primary">
            {formatCurrency(data.stats?.inventoryValuation ?? 0)}
          </Card.Title>
        </Card.Header>
        <Card.Content>
          <p class="text-xs text-muted-foreground">FIFO on-hand warehouse valuation</p>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <Card.Description class="text-xs font-semibold uppercase tracking-wider">Fixed Assets (NBV)</Card.Description>
          <Card.Title class="text-2xl font-bold font-mono text-green-600 dark:text-green-400">
            {formatCurrency(data.stats?.fixedAssetsNetBookValue ?? 0)}
          </Card.Title>
        </Card.Header>
        <Card.Content>
          <p class="text-xs text-muted-foreground">Original cost: {formatCurrency(data.stats?.fixedAssetsCost ?? 0)}</p>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <Card.Description class="text-xs font-semibold uppercase tracking-wider">Customers & Vendors</Card.Description>
          <Card.Title class="text-2xl font-bold font-mono">
            {data.stats?.customers ?? 0} <span class="text-xs font-normal text-muted-foreground">Cust</span> / {data.stats?.vendors ?? 0} <span class="text-xs font-normal text-muted-foreground">Vend</span>
          </Card.Title>
        </Card.Header>
        <Card.Content>
          <p class="text-xs text-muted-foreground">Registered business partners</p>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="pb-2">
          <Card.Description class="text-xs font-semibold uppercase tracking-wider">Staff Headcount</Card.Description>
          <Card.Title class="text-2xl font-bold font-mono text-primary">
            {data.stats?.employees ?? 0}
          </Card.Title>
        </Card.Header>
        <Card.Content>
          <p class="text-xs text-muted-foreground">Active staff on company payroll</p>
        </Card.Content>
      </Card.Root>
    </div>

    <!-- Quick Navigation Hub -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <a href="/accounting/reports/gst" class="p-3 rounded-lg border bg-card hover:border-primary transition-colors text-center">
        <div class="text-xs font-bold text-primary">GST Returns</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">GSTR-1 & 3B</div>
      </a>
      <a href="/accounting/reports/trial-balance" class="p-3 rounded-lg border bg-card hover:border-primary transition-colors text-center">
        <div class="text-xs font-bold">Trial Balance</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Financial Equilibrium</div>
      </a>
      <a href="/accounting/reports/profit-loss" class="p-3 rounded-lg border bg-card hover:border-primary transition-colors text-center">
        <div class="text-xs font-bold">Profit & Loss</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Operating Income</div>
      </a>
      <a href="/accounting/reports/balance-sheet" class="p-3 rounded-lg border bg-card hover:border-primary transition-colors text-center">
        <div class="text-xs font-bold">Balance Sheet</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Assets vs Liabilities</div>
      </a>
      <a href="/inventory/stock" class="p-3 rounded-lg border bg-card hover:border-primary transition-colors text-center">
        <div class="text-xs font-bold">Stock Balances</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Warehouses & Batches</div>
      </a>
      <a href="/hr" class="p-3 rounded-lg border bg-card hover:border-primary transition-colors text-center">
        <div class="text-xs font-bold">HR & Payroll</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Runs & Payslips</div>
      </a>
    </div>

    <!-- Recent Activity Feeds -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <!-- Recent Sales -->
      <Card.Root>
        <Card.Header class="pb-3 flex flex-row items-center justify-between">
          <Card.Title class="text-sm font-semibold">Recent Sales Documents</Card.Title>
          <a href="/sales" class="text-xs text-primary hover:underline">View all &rarr;</a>
        </Card.Header>
        <Card.Content class="p-0">
          <div class="divide-y text-xs">
            {#if (data.recentSales ?? []).length === 0}
              <div class="p-4 text-center text-muted-foreground">No sales documents yet.</div>
            {:else}
              {#each data.recentSales ?? [] as s}
                <div class="p-3 flex items-center justify-between hover:bg-muted/30">
                  <div>
                    <a href="/sales/{s.id}" class="font-mono font-medium hover:underline text-primary">
                      {s.number}
                    </a>
                    <span class="block text-muted-foreground truncate max-w-[150px]">{s.customerName}</span>
                  </div>
                  <div class="text-right">
                    <span class="text-muted-foreground block">{formatDate(s.date)}</span>
                    <Badge variant="outline" class="text-[10px] py-0">{s.status}</Badge>
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        </Card.Content>
      </Card.Root>

      <!-- Recent Purchases -->
      <Card.Root>
        <Card.Header class="pb-3 flex flex-row items-center justify-between">
          <Card.Title class="text-sm font-semibold">Recent Purchase Bills</Card.Title>
          <a href="/purchase" class="text-xs text-primary hover:underline">View all &rarr;</a>
        </Card.Header>
        <Card.Content class="p-0">
          <div class="divide-y text-xs">
            {#if (data.recentPurchases ?? []).length === 0}
              <div class="p-4 text-center text-muted-foreground">No purchase bills yet.</div>
            {:else}
              {#each data.recentPurchases ?? [] as p}
                <div class="p-3 flex items-center justify-between hover:bg-muted/30">
                  <div>
                    <a href="/purchase/{p.id}" class="font-mono font-medium hover:underline text-primary">
                      {p.number}
                    </a>
                    <span class="block text-muted-foreground truncate max-w-[150px]">{p.vendorName}</span>
                  </div>
                  <div class="text-right">
                    <span class="text-muted-foreground block">{formatDate(p.date)}</span>
                    <Badge variant="outline" class="text-[10px] py-0">{p.status}</Badge>
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        </Card.Content>
      </Card.Root>

      <!-- Recent Journals -->
      <Card.Root>
        <Card.Header class="pb-3 flex flex-row items-center justify-between">
          <Card.Title class="text-sm font-semibold">Recent Journal Vouchers</Card.Title>
          <a href="/accounting/journals" class="text-xs text-primary hover:underline">View all &rarr;</a>
        </Card.Header>
        <Card.Content class="p-0">
          <div class="divide-y text-xs">
            {#if (data.recentJournals ?? []).length === 0}
              <div class="p-4 text-center text-muted-foreground">No journal vouchers yet.</div>
            {:else}
              {#each data.recentJournals ?? [] as j}
                <div class="p-3 flex items-center justify-between hover:bg-muted/30">
                  <div>
                    <a href="/accounting/journals/{j.id}" class="font-mono font-medium hover:underline text-primary">
                      #{j.number}
                    </a>
                    <span class="block text-muted-foreground truncate max-w-[150px]">{j.narration}</span>
                  </div>
                  <div class="text-right">
                    <span class="text-muted-foreground block">{formatDate(j.date)}</span>
                    <Badge variant="outline" class="text-[10px] py-0 font-mono">{j.type}</Badge>
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        </Card.Content>
      </Card.Root>
    </div>
  {/if}
</div>
