<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();

  let activeTab = $state<"assets" | "rules" | "schedules">("assets");
  let searchQuery = $state("");
  let showCreateRuleModal = $state(false);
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

  const filteredAssets = $derived(
    data.assets.filter((a: any) => {
      const q = searchQuery.toLowerCase().trim();
      return (
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.assetCode.toLowerCase().includes(q) ||
        (a.serialNumber && a.serialNumber.toLowerCase().includes(q)) ||
        a.ruleName.toLowerCase().includes(q)
      );
    })
  );

  const totalGrossCost = $derived(
    data.assets.reduce((sum: number, a: any) => sum + a.purchaseCost, 0)
  );

  const totalAccDep = $derived(
    data.assets.reduce((sum: number, a: any) => sum + a.accumulatedDepreciation, 0)
  );

  const totalNetBookValue = $derived(totalGrossCost - totalAccDep);

  // Group accounts for rule form
  const fixedAssetAccounts = $derived(
    data.accounts.filter((acc: any) => acc.type === "ASSETS")
  );
  const expenseAccounts = $derived(
    data.accounts.filter((acc: any) => acc.type === "EXPENSES")
  );
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Fixed Assets & Depreciation</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Asset capitalization, Straight-Line & WDV depreciation schedules, and automated GL postings.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <Button
        variant="outline"
        onclick={() => (showCreateRuleModal = !showCreateRuleModal)}
      >
        {showCreateRuleModal ? "Close" : "+ New Depreciation Rule"}
      </Button>
      <a href="/assets/new">
        <Button>+ Capitalize New Asset</Button>
      </a>
    </div>
  </div>

  <!-- Messages -->
  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Action completed successfully.
    </div>
  {/if}

  <!-- Create Rule Modal -->
  {#if showCreateRuleModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Create Asset Depreciation Rule</Card.Title>
        <Card.Description>
          Define asset category rates, schedule periodicity, and financial accounting ledger links.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          method="POST"
          action="?/createRule"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showCreateRuleModal = false;
            };
          }}
          class="space-y-4"
        >
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label for="ruleName">Rule Name *</Label>
              <Input
                id="ruleName"
                name="name"
                placeholder="e.g. Computers & IT Equipment"
                required
              />
            </div>

            <div class="space-y-2">
              <Label for="ruleCode">Rule Code</Label>
              <Input
                id="ruleCode"
                name="code"
                placeholder="e.g. COMP-WDV-40"
              />
            </div>

            <div class="space-y-2">
              <Label for="method">Depreciation Method *</Label>
              <select
                id="method"
                name="method"
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="WRITTEN_DOWN_VALUE">Written-Down Value (WDV)</option>
                <option value="STRAIGHT_LINE">Straight-Line Method (SLM)</option>
                <option value="NONE">No Depreciation (e.g. Freehold Land)</option>
              </select>
            </div>

            <div class="space-y-2">
              <Label for="frequency">Posting Frequency *</Label>
              <select
                id="frequency"
                name="frequency"
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>

            <div class="space-y-2">
              <Label for="depRate">Annual Depreciation Rate (%) *</Label>
              <Input
                id="depRate"
                name="depreciationRate"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value="15"
                required
              />
            </div>

            <div class="space-y-2">
              <Label for="usefulLife">Useful Life (Months)</Label>
              <Input
                id="usefulLife"
                name="usefulLifeMonths"
                type="number"
                min="1"
                value="60"
              />
            </div>

            <div class="space-y-2">
              <Label for="assetAcc">Fixed Asset Account *</Label>
              <select
                id="assetAcc"
                name="assetAccountId"
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled selected>Select asset account...</option>
                {#each fixedAssetAccounts as acc}
                  <option value={acc.id}>{acc.name} ({acc.subType})</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="accDepAcc">Accumulated Depreciation Account *</Label>
              <select
                id="accDepAcc"
                name="accumulatedDepreciationAccountId"
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled selected>Select accumulated dep account...</option>
                {#each fixedAssetAccounts as acc}
                  <option value={acc.id}>{acc.name}</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="depExpAcc">Depreciation Expense Account *</Label>
              <select
                id="depExpAcc"
                name="depreciationExpenseAccountId"
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled selected>Select expense account...</option>
                {#each expenseAccounts as acc}
                  <option value={acc.id}>{acc.name}</option>
                {/each}
              </select>
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onclick={() => (showCreateRuleModal = false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Save Rule"}
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- KPI Cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Gross Fixed Assets Cost</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">{formatCurrency(totalGrossCost)}</div>
        <p class="text-xs text-muted-foreground mt-1">Total capitalization value</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Accumulated Depreciation</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
          {formatCurrency(totalAccDep)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Total written off to date</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Net Book Value (Carrying Amount)</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-green-600 dark:text-green-400">
          {formatCurrency(totalNetBookValue)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Balance Sheet carrying value</p>
      </Card.Content>
    </Card.Root>
  </div>

  <!-- Tabs Navigation -->
  <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
    <div class="flex items-center gap-2 border-b border-border">
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'assets' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "assets")}
      >
        Fixed Assets ({data.assets.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'rules' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "rules")}
      >
        Depreciation Rules ({data.rules.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'schedules' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "schedules")}
      >
        Pending Depreciation Runs ({data.pendingSchedules.length})
      </button>
    </div>

    {#if activeTab === "assets"}
      <Input
        placeholder="Search asset code, name, serial..."
        bind:value={searchQuery}
        class="w-full sm:w-64"
      />
    {/if}
  </div>

  <!-- Tab Content: Assets -->
  {#if activeTab === "assets"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Asset Code</Table.Head>
              <Table.Head>Asset Name</Table.Head>
              <Table.Head>Category / Rule</Table.Head>
              <Table.Head>Capitalized Date</Table.Head>
              <Table.Head class="text-right">Original Cost</Table.Head>
              <Table.Head class="text-right">Accumulated Dep</Table.Head>
              <Table.Head class="text-right">Net Book Value</Table.Head>
              <Table.Head class="text-center">Status</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if filteredAssets.length === 0}
              <Table.Row>
                <Table.Cell colspan={9} class="text-center py-8 text-muted-foreground">
                  No fixed assets found. Click "+ Capitalize New Asset" to add one.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each filteredAssets as a}
                {@const nbv = a.purchaseCost - a.accumulatedDepreciation}
                <Table.Row>
                  <Table.Cell class="font-mono font-semibold">
                    <a href="/assets/{a.id}" class="text-primary hover:underline">
                      {a.assetCode}
                    </a>
                  </Table.Cell>
                  <Table.Cell>
                    <div class="font-medium text-sm">{a.name}</div>
                    {#if a.serialNumber}
                      <span class="text-xs font-mono text-muted-foreground">S/N: {a.serialNumber}</span>
                    {/if}
                  </Table.Cell>
                  <Table.Cell class="text-sm">
                    {a.ruleName}
                    <span class="block text-xs text-muted-foreground">{a.depreciationMethod}</span>
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(a.capitalizedDate)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono">
                    {formatCurrency(a.purchaseCost)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-amber-600 dark:text-amber-400">
                    {formatCurrency(a.accumulatedDepreciation)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono font-semibold text-primary">
                    {formatCurrency(nbv)}
                  </Table.Cell>
                  <Table.Cell class="text-center">
                    {#if a.status === "ACTIVE"}
                      <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400 text-xs">
                        ACTIVE
                      </Badge>
                    {:else if a.status === "DISPOSED"}
                      <Badge variant="destructive" class="text-xs">DISPOSED</Badge>
                    {:else}
                      <Badge variant="secondary" class="text-xs">{a.status}</Badge>
                    {/if}
                  </Table.Cell>
                  <Table.Cell class="text-right">
                    <a href="/assets/{a.id}">
                      <Button variant="ghost" size="sm" class="text-xs">
                        Manage &rarr;
                      </Button>
                    </a>
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab Content: Rules -->
  {#if activeTab === "rules"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Rule Name</Table.Head>
              <Table.Head>Code</Table.Head>
              <Table.Head>Method</Table.Head>
              <Table.Head>Frequency</Table.Head>
              <Table.Head class="text-right">Annual Rate</Table.Head>
              <Table.Head class="text-right">Useful Life</Table.Head>
              <Table.Head>Balance Sheet Asset Account</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if data.rules.length === 0}
              <Table.Row>
                <Table.Cell colspan={7} class="text-center py-8 text-muted-foreground">
                  No depreciation rules defined yet.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each data.rules as r}
                <Table.Row>
                  <Table.Cell class="font-medium text-sm">{r.name}</Table.Cell>
                  <Table.Cell class="font-mono text-xs">{r.code || "—"}</Table.Cell>
                  <Table.Cell class="text-xs">{r.method}</Table.Cell>
                  <Table.Cell class="text-xs">{r.frequency}</Table.Cell>
                  <Table.Cell class="text-right font-mono text-sm font-semibold">
                    {(r.depreciationRate / 100).toFixed(1)}%
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-sm">
                    {r.usefulLifeMonths ? `${r.usefulLifeMonths} mo` : "—"}
                  </Table.Cell>
                  <Table.Cell class="text-sm text-muted-foreground">{r.assetAccountName}</Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab Content: Pending Schedules -->
  {#if activeTab === "schedules"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Asset</Table.Head>
              <Table.Head>Period Start</Table.Head>
              <Table.Head>Period End</Table.Head>
              <Table.Head>Posting Date</Table.Head>
              <Table.Head class="text-right">Opening Book Value</Table.Head>
              <Table.Head class="text-right">Depreciation Amount</Table.Head>
              <Table.Head class="text-right">Closing Book Value</Table.Head>
              <Table.Head class="text-right">Action</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if data.pendingSchedules.length === 0}
              <Table.Row>
                <Table.Cell colspan={8} class="text-center py-8 text-muted-foreground">
                  No pending depreciation periods to post.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each data.pendingSchedules as s}
                <Table.Row>
                  <Table.Cell>
                    <div class="font-medium text-sm">{s.assetName}</div>
                    <span class="text-xs font-mono text-muted-foreground">{s.assetCode}</span>
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground">{formatDate(s.periodStartDate)}</Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground">{formatDate(s.periodEndDate)}</Table.Cell>
                  <Table.Cell class="text-xs font-semibold">{formatDate(s.postingDate)}</Table.Cell>
                  <Table.Cell class="text-right font-mono text-sm">{formatCurrency(s.openingBookValue)}</Table.Cell>
                  <Table.Cell class="text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                    {formatCurrency(s.depreciationAmount)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-sm text-primary">{formatCurrency(s.closingBookValue)}</Table.Cell>
                  <Table.Cell class="text-right">
                    <form method="POST" action="?/postDepreciation" use:enhance>
                      <input type="hidden" name="scheduleId" value={s.id} />
                      <Button size="sm" type="submit" class="text-xs">
                        Post to GL
                      </Button>
                    </form>
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}
</div>
