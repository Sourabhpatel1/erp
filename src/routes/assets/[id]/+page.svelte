<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();

  let showDisposalModal = $state(false);
  let showEditModal = $state(false);
  let isSubmitting = $state(false);

  let editName = $state(data.asset.name);
  let editSerial = $state(data.asset.serialNumber ?? "");
  let editNotes = $state(data.asset.notes ?? "");

  let disposalType = $state("SALE");
  let disposalDate = $state(new Date().toISOString().split("T")[0]);
  let proceedsAmount = $state(0);
  let disposalExpenses = $state(0);
  let proceedsAccountId = $state("");
  let disposalReason = $state("");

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

  const netBookValue = $derived(
    data.asset.purchaseCost - data.asset.accumulatedDepreciation
  );

  const bankOrCashAccounts = $derived(
    data.accounts.filter(
      (a: any) =>
        a.type === "ASSETS" &&
        (a.name.toLowerCase().includes("bank") ||
          a.name.toLowerCase().includes("cash"))
    )
  );

  $effect(() => {
    if (!proceedsAccountId && bankOrCashAccounts[0]?.id) {
      proceedsAccountId = bankOrCashAccounts[0].id;
    }
  });
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <!-- Top Action Bar -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <a href="/assets" class="text-sm text-muted-foreground hover:underline">
        &larr; Back to Asset Register
      </a>
      <span class="text-muted-foreground">|</span>
      <span class="font-mono text-sm font-semibold">{data.asset.assetCode}</span>
      {#if data.asset.status === "ACTIVE"}
        <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400">
          ACTIVE
        </Badge>
      {:else if data.asset.status === "DISPOSED"}
        <Badge variant="destructive">DISPOSED</Badge>
      {:else}
        <Badge variant="secondary">{data.asset.status}</Badge>
      {/if}
    </div>

    <div class="flex items-center gap-3">
      <Button variant="outline" onclick={() => (showEditModal = !showEditModal)}>
        {showEditModal ? "Close Edit" : "Edit Asset"}
      </Button>
      {#if data.asset.status !== "DISPOSED"}
        <Button
          variant="outline"
          class="text-destructive hover:bg-destructive/10"
          onclick={() => (showDisposalModal = !showDisposalModal)}
        >
          {showDisposalModal ? "Close" : "Dispose / Derecognize"}
        </Button>
      {/if}
      <Button variant="outline" onclick={() => window.print()}>
        Print / PDF
      </Button>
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
      Operation recorded and posted successfully.
    </div>
  {/if}

  {#if showEditModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Edit Asset Details</Card.Title>
      </Card.Header>
      <form
        method="POST"
        action="?/updateAsset"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update }) => {
            isSubmitting = false;
            showEditModal = false;
            await update();
          };
        }}
      >
        <Card.Content class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <Label for="ea-name">Asset Name *</Label>
            <Input id="ea-name" name="name" bind:value={editName} required />
          </div>
          <div class="space-y-1.5">
            <Label for="ea-serial">Serial Number</Label>
            <Input id="ea-serial" name="serialNumber" bind:value={editSerial} />
          </div>
          <div class="space-y-1.5 md:col-span-2">
            <Label for="ea-notes">Notes</Label>
            <Input id="ea-notes" name="notes" bind:value={editNotes} />
          </div>
        </Card.Content>
        <Card.Footer class="flex justify-end gap-2">
          <Button type="button" variant="outline" onclick={() => (showEditModal = false)}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>Save Changes</Button>
        </Card.Footer>
      </form>
    </Card.Root>
  {/if}

  <!-- Disposal Modal -->
  {#if showDisposalModal}
    <Card.Root class="border-destructive/30 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg text-destructive">Asset Disposal & Derecognition</Card.Title>
        <Card.Description>
          Record sale, write-off, or scrapping of this asset. This action will post closing GL journal entries.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          method="POST"
          action="?/dispose"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showDisposalModal = false;
            };
          }}
          class="space-y-4"
        >
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label for="disposalType">Disposal Type *</Label>
              <select
                id="disposalType"
                name="disposalType"
                bind:value={disposalType}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="SALE">Sale / Liquidation</option>
                <option value="SCRAP">Scrap / Obsolescence</option>
                <option value="WRITE_OFF">Write-Off (Zero Value)</option>
                <option value="THEFT_OR_LOSS">Theft / Unrecoverable Loss</option>
                <option value="DONATION">Charitable Donation</option>
              </select>
            </div>

            <div class="space-y-2">
              <Label for="disposalDate">Disposal Date *</Label>
              <Input
                id="disposalDate"
                name="disposalDate"
                type="date"
                bind:value={disposalDate}
                required
              />
            </div>

            <div class="space-y-2">
              <Label for="proceedsAmount">Realized Proceeds (₹)</Label>
              <Input
                id="proceedsAmount"
                name="proceedsAmount"
                type="number"
                step="0.01"
                min="0"
                bind:value={proceedsAmount}
              />
            </div>

            <div class="space-y-2">
              <Label for="disposalExpenses">Disposal / Removal Expenses (₹)</Label>
              <Input
                id="disposalExpenses"
                name="disposalExpenses"
                type="number"
                step="0.01"
                min="0"
                bind:value={disposalExpenses}
              />
            </div>

            <div class="space-y-2">
              <Label for="proceedsAcc">Proceeds Ledger Account</Label>
              <select
                id="proceedsAcc"
                name="proceedsAccountId"
                bind:value={proceedsAccountId}
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="">No proceeds / Write-off</option>
                {#each data.accounts as acc}
                  <option value={acc.id}>{acc.name} ({acc.type})</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="reason">Reason / Justification</Label>
              <Input
                id="reason"
                name="reason"
                placeholder="e.g. End of useful hardware life cycle"
                bind:value={disposalReason}
              />
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onclick={() => (showDisposalModal = false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Disposing..." : "Confirm Disposal & Post GL Voucher"}
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Asset Details Card -->
  <Card.Root>
    <Card.Header>
      <div class="flex justify-between items-start">
        <div>
          <Card.Title class="text-2xl">{data.asset.name}</Card.Title>
          <Card.Description class="font-mono mt-1">
            Tag: {data.asset.assetCode} {#if data.asset.serialNumber} | S/N: {data.asset.serialNumber}{/if}
          </Card.Description>
        </div>
        <div class="text-right">
          <span class="text-xs text-muted-foreground">Net Carrying Value:</span>
          <div class="text-2xl font-bold font-mono text-primary">
            {formatCurrency(netBookValue)}
          </div>
        </div>
      </div>
    </Card.Header>
    <Card.Content>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm border-t pt-4">
        <div>
          <span class="text-xs text-muted-foreground block">Purchase Cost</span>
          <span class="font-mono font-semibold">{formatCurrency(data.asset.purchaseCost)}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Accumulated Dep</span>
          <span class="font-mono font-semibold text-amber-600 dark:text-amber-400">
            {formatCurrency(data.asset.accumulatedDepreciation)}
          </span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Salvage / Scrap Value</span>
          <span class="font-mono">{formatCurrency(data.asset.salvageValue)}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Capitalized Date</span>
          <span>{formatDate(data.asset.capitalizedDate)}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Category / Rule</span>
          <span>{data.asset.ruleName}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Depreciation Method</span>
          <span>{data.asset.depreciationMethod}</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Annual Rate</span>
          <span class="font-mono">{((data.asset.depreciationRate || 0) / 100).toFixed(1)}%</span>
        </div>
        <div>
          <span class="text-xs text-muted-foreground block">Operating Location</span>
          <span>{data.asset.warehouseName || "Corporate Headquarters"}</span>
        </div>
      </div>
    </Card.Content>
  </Card.Root>

  <!-- Depreciation Schedules Table -->
  <Card.Root>
    <Card.Header>
      <Card.Title class="text-lg">Depreciation Schedule & GL Postings</Card.Title>
      <Card.Description>
        Planned schedule calculated per statutory rate. Execute each period to record automated General Ledger entries.
      </Card.Description>
    </Card.Header>
    <Card.Content class="p-0">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head class="w-10">#</Table.Head>
            <Table.Head>Period Start</Table.Head>
            <Table.Head>Period End</Table.Head>
            <Table.Head>Posting Date</Table.Head>
            <Table.Head class="text-right">Opening Book Value</Table.Head>
            <Table.Head class="text-right">Depreciation Amount</Table.Head>
            <Table.Head class="text-right">Closing Book Value</Table.Head>
            <Table.Head class="text-center">Status</Table.Head>
            <Table.Head class="text-right">Action</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if data.schedules.length === 0}
            <Table.Row>
              <Table.Cell colspan={9} class="text-center py-8 text-muted-foreground">
                No depreciation schedule generated for this asset.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.schedules as s, i}
              <Table.Row>
                <Table.Cell class="font-mono text-xs">{i + 1}</Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">{formatDate(s.periodStartDate)}</Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">{formatDate(s.periodEndDate)}</Table.Cell>
                <Table.Cell class="text-xs font-semibold">{formatDate(s.postingDate)}</Table.Cell>
                <Table.Cell class="text-right font-mono text-xs">{formatCurrency(s.openingBookValue)}</Table.Cell>
                <Table.Cell class="text-right font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                  {formatCurrency(s.depreciationAmount)}
                </Table.Cell>
                <Table.Cell class="text-right font-mono text-xs font-semibold text-primary">
                  {formatCurrency(s.closingBookValue)}
                </Table.Cell>
                <Table.Cell class="text-center">
                  {#if s.status === "POSTED"}
                    <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400 text-xs font-mono">
                      POSTED
                    </Badge>
                  {:else}
                    <Badge variant="secondary" class="text-xs font-mono">PLANNED</Badge>
                  {/if}
                </Table.Cell>
                <Table.Cell class="text-right">
                  {#if s.status === "PLANNED"}
                    <form method="POST" action="?/postSchedule" use:enhance>
                      <input type="hidden" name="scheduleId" value={s.id} />
                      <Button size="sm" type="submit" class="text-xs h-7">
                        Post to GL
                      </Button>
                    </form>
                  {:else if s.journalId}
                    <a href="/accounting/journals/{s.journalId}">
                      <Button variant="ghost" size="sm" class="text-xs font-mono text-primary h-7">
                        JV #{s.journalNumber}
                      </Button>
                    </a>
                  {/if}
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    </Card.Content>
  </Card.Root>
</div>
