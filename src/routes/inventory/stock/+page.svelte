<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();

  let activeTab = $state<"overview" | "batches">("overview");
  let searchQuery = $state("");
  let selectedWarehouseId = $state<string>("ALL");

  let showAdjustModal = $state(false);
  let showTransferModal = $state(false);
  let isSubmitting = $state(false);

  // Stock Adjustment form state
  let adjustProductId = $state("");
  let adjustWarehouseId = $state("");
  let adjustDirection = $state<"IN" | "OUT">("IN");
  let adjustQuantity = $state(1);
  let adjustUnitPrice = $state(0);
  let adjustBatchNo = $state("");
  let adjustNotes = $state("");

  // Warehouse Transfer form state
  let transferProductId = $state("");
  let transferFromWarehouseId = $state("");
  let transferToWarehouseId = $state("");
  let transferQuantity = $state(1);
  let transferNotes = $state("");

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

  // Filtered Stock Overview
  const filteredOverview = $derived(
    data.stockSummary.filter((row: any) => {
      const matchesWarehouse =
        selectedWarehouseId === "ALL" || row.warehouseId === selectedWarehouseId;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        row.productName.toLowerCase().includes(q) ||
        row.productSku.toLowerCase().includes(q) ||
        row.warehouseName.toLowerCase().includes(q);
      return matchesWarehouse && matchesSearch;
    })
  );

  // Filtered Batches
  const filteredBatches = $derived(
    data.batches.filter((b: any) => {
      const matchesWarehouse =
        selectedWarehouseId === "ALL" || b.warehouseId === selectedWarehouseId;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        b.productName.toLowerCase().includes(q) ||
        b.productSku.toLowerCase().includes(q) ||
        (b.batchNo && b.batchNo.toLowerCase().includes(q)) ||
        b.warehouseName.toLowerCase().includes(q);
      return matchesWarehouse && matchesSearch;
    })
  );

  // Aggregated totals
  const totalValuation = $derived(
    filteredOverview.reduce((sum: number, r: any) => sum + (Number(r.totalValuation) || 0), 0)
  );
  const totalItemsCount = $derived(
    filteredOverview.reduce((sum: number, r: any) => sum + (Number(r.totalRemaining) || 0), 0)
  );
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Stock Balances & Warehouses</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Real-time multi-location on-hand inventory, batch traceability, and FIFO valuation.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/inventory/movements">
        <Button variant="outline" class="cursor-pointer">Audit Ledger</Button>
      </a>
      <Button
        variant="outline"
        onclick={() => {
          showTransferModal = !showTransferModal;
          showAdjustModal = false;
        }}
      >
        Inter-Warehouse Transfer
      </Button>
      <Button
        onclick={() => {
          showAdjustModal = !showAdjustModal;
          showTransferModal = false;
        }}
      >
        Stocktake Adjustment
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
      Inventory movement recorded successfully.
    </div>
  {/if}

  <!-- Stock Adjustment Modal -->
  {#if showAdjustModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Manual Stock Adjustment</Card.Title>
        <Card.Description>
          Record physical stock count surplus (IN) or damage/shrinkage loss (OUT).
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          method="POST"
          action="?/adjustStock"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showAdjustModal = false;
            };
          }}
          class="space-y-4"
        >
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label for="productId">Product *</Label>
              <select
                id="productId"
                name="productId"
                bind:value={adjustProductId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled>Select product...</option>
                {#each data.products as p}
                  <option value={p.id}>{p.name} ({p.sku})</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="warehouseId">Warehouse *</Label>
              <select
                id="warehouseId"
                name="warehouseId"
                bind:value={adjustWarehouseId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled>Select warehouse...</option>
                {#each data.warehouses as wh}
                  <option value={wh.id}>{wh.name}</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="direction">Adjustment Type *</Label>
              <select
                id="direction"
                name="direction"
                bind:value={adjustDirection}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="IN">Inward (+) Surplus / Audit Found</option>
                <option value="OUT">Outward (-) Shrinkage / Damage</option>
              </select>
            </div>

            <div class="space-y-2">
              <Label for="quantity">Quantity *</Label>
              <Input
                id="quantity"
                name="quantity"
                type="number"
                min="1"
                bind:value={adjustQuantity}
                required
              />
            </div>

            {#if adjustDirection === "IN"}
              <div class="space-y-2">
                <Label for="unitPrice">Unit Cost (₹) *</Label>
                <Input
                  id="unitPrice"
                  name="unitPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  bind:value={adjustUnitPrice}
                  required
                />
              </div>

              <div class="space-y-2">
                <Label for="batchNo">Batch / Lot Number (Optional)</Label>
                <Input
                  id="batchNo"
                  name="batchNo"
                  placeholder="e.g. LOT-2026-A1"
                  bind:value={adjustBatchNo}
                />
              </div>
            {/if}

            <div class="space-y-2 md:col-span-3">
              <Label for="notes">Reason / Stocktake Notes</Label>
              <Input
                id="notes"
                name="notes"
                placeholder="e.g. Annual physical inventory audit reconciliation"
                bind:value={adjustNotes}
              />
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onclick={() => (showAdjustModal = false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Recording..." : "Apply Adjustment"}
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Transfer Modal -->
  {#if showTransferModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Inter-Warehouse Transfer</Card.Title>
        <Card.Description>
          Move goods atomically between two warehouses with preserved FIFO valuation.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          method="POST"
          action="?/transferStock"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showTransferModal = false;
            };
          }}
          class="space-y-4"
        >
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label for="transferProduct">Product *</Label>
              <select
                id="transferProduct"
                name="productId"
                bind:value={transferProductId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled>Select product...</option>
                {#each data.products as p}
                  <option value={p.id}>{p.name} ({p.sku})</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="fromWarehouse">Source Warehouse *</Label>
              <select
                id="fromWarehouse"
                name="fromWarehouseId"
                bind:value={transferFromWarehouseId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled>Select source...</option>
                {#each data.warehouses as wh}
                  <option value={wh.id}>{wh.name}</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="toWarehouse">Destination Warehouse *</Label>
              <select
                id="toWarehouse"
                name="toWarehouseId"
                bind:value={transferToWarehouseId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled>Select destination...</option>
                {#each data.warehouses as wh}
                  {#if wh.id !== transferFromWarehouseId}
                    <option value={wh.id}>{wh.name}</option>
                  {/if}
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="transferQty">Transfer Quantity *</Label>
              <Input
                id="transferQty"
                name="quantity"
                type="number"
                min="1"
                bind:value={transferQuantity}
                required
              />
            </div>

            <div class="space-y-2 md:col-span-2">
              <Label for="tNotes">Transfer Notes / Waybill Ref</Label>
              <Input
                id="tNotes"
                name="notes"
                placeholder="e.g. Internal stock replenishment transfer"
                bind:value={transferNotes}
              />
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onclick={() => (showTransferModal = false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Transferring..." : "Execute Transfer"}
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
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Inventory Valuation</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">{formatCurrency(totalValuation)}</div>
        <p class="text-xs text-muted-foreground mt-1">FIFO-based asset valuation</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Stock Units</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono">{totalItemsCount.toLocaleString("en-IN")}</div>
        <p class="text-xs text-muted-foreground mt-1">Aggregated physical items</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Active Lots / Batches</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono">{data.batches.length}</div>
        <p class="text-xs text-muted-foreground mt-1">Batches with positive remaining stock</p>
      </Card.Content>
    </Card.Root>
  </div>

  <!-- Filters & View Tabs -->
  <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
    <div class="flex items-center gap-2 border-b border-border">
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'overview' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "overview")}
      >
        Stock Overview by Location
      </button>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'batches' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "batches")}
      >
        Batches & Lots ({data.batches.length})
      </button>
    </div>

    <div class="flex items-center gap-3 w-full sm:w-auto">
      <select
        bind:value={selectedWarehouseId}
        class="h-9 px-3 rounded-md border border-input bg-background text-sm"
      >
        <option value="ALL">All Warehouses</option>
        {#each data.warehouses as wh}
          <option value={wh.id}>{wh.name}</option>
        {/each}
      </select>

      <Input
        placeholder="Search product, SKU, batch..."
        bind:value={searchQuery}
        class="w-full sm:w-64"
      />
    </div>
  </div>

  <!-- Tab Content: Overview -->
  {#if activeTab === "overview"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Product</Table.Head>
              <Table.Head>SKU</Table.Head>
              <Table.Head>Warehouse</Table.Head>
              <Table.Head class="text-right">On-Hand Quantity</Table.Head>
              <Table.Head class="text-right">Unit</Table.Head>
              <Table.Head class="text-right">FIFO Valuation</Table.Head>
              <Table.Head class="text-center">Status</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if filteredOverview.length === 0}
              <Table.Row>
                <Table.Cell colspan={7} class="text-center py-8 text-muted-foreground">
                  No inventory records match the current filters.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each filteredOverview as row}
                {@const isLowStock = row.reorderLevel && row.totalRemaining <= row.reorderLevel}
                <Table.Row>
                  <Table.Cell class="font-medium">{row.productName}</Table.Cell>
                  <Table.Cell class="font-mono text-xs">{row.productSku}</Table.Cell>
                  <Table.Cell>{row.warehouseName}</Table.Cell>
                  <Table.Cell class="text-right font-mono font-semibold">
                    {Number(row.totalRemaining).toLocaleString("en-IN")}
                  </Table.Cell>
                  <Table.Cell class="text-right text-muted-foreground">{row.unitAbbr}</Table.Cell>
                  <Table.Cell class="text-right font-mono font-semibold text-primary">
                    {formatCurrency(Number(row.totalValuation) || 0)}
                  </Table.Cell>
                  <Table.Cell class="text-center">
                    {#if row.totalRemaining <= 0}
                      <Badge variant="destructive">Out of Stock</Badge>
                    {:else if isLowStock}
                      <Badge variant="secondary" class="bg-amber-500/15 text-amber-700 dark:text-amber-400">
                        Low Stock (≤{row.reorderLevel})
                      </Badge>
                    {:else}
                      <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400">
                        In Stock
                      </Badge>
                    {/if}
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab Content: Batches -->
  {#if activeTab === "batches"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Product</Table.Head>
              <Table.Head>Warehouse</Table.Head>
              <Table.Head>Batch / Lot</Table.Head>
              <Table.Head>Inward Date</Table.Head>
              <Table.Head>Expiry Date</Table.Head>
              <Table.Head class="text-right">Unit Cost</Table.Head>
              <Table.Head class="text-right">Received</Table.Head>
              <Table.Head class="text-right">Remaining</Table.Head>
              <Table.Head class="text-right">Batch Valuation</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if filteredBatches.length === 0}
              <Table.Row>
                <Table.Cell colspan={9} class="text-center py-8 text-muted-foreground">
                  No active batches match the current filter.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each filteredBatches as b}
                <Table.Row>
                  <Table.Cell class="font-medium">
                    {b.productName}
                    <span class="block text-xs font-mono text-muted-foreground">{b.productSku}</span>
                  </Table.Cell>
                  <Table.Cell>{b.warehouseName}</Table.Cell>
                  <Table.Cell class="font-mono text-sm">
                    {b.batchNo || "—"}
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground">
                    {formatDate(b.createdAt)}
                  </Table.Cell>
                  <Table.Cell class="text-xs">
                    {formatDate(b.expiryDate)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono">
                    {formatCurrency(b.unitPrice)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-muted-foreground">
                    {b.receivedQuantity} {b.unitAbbr}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono font-semibold">
                    {b.remainingQuantity} {b.unitAbbr}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono font-semibold text-primary">
                    {formatCurrency(b.remainingQuantity * b.unitPrice)}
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
