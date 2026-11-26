<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data } = $props();

  let searchQuery = $state("");
  let selectedWarehouseId = $state<string>("ALL");
  let selectedMovementType = $state<string>("ALL");
  let selectedDirection = $state<string>("ALL");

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
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getMovementTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      PURCHASE_RECEIPT: "Purchase Inward",
      SALES_DISPATCH: "Sales Dispatch",
      TRANSFER_IN: "Transfer In",
      TRANSFER_OUT: "Transfer Out",
      STOCK_ADJUSTMENT: "Stocktake Adjustment",
      OPENING_STOCK: "Opening Balance",
      RETURN_IN: "Sales Return",
      RETURN_OUT: "Purchase Return",
    };
    return labels[type] || type;
  }

  const filteredMovements = $derived(
    data.movements.filter((m: any) => {
      const matchesWarehouse =
        selectedWarehouseId === "ALL" || m.warehouseId === selectedWarehouseId;
      const matchesType =
        selectedMovementType === "ALL" || m.type === selectedMovementType;
      const matchesDirection =
        selectedDirection === "ALL" || m.direction === selectedDirection;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        m.productName.toLowerCase().includes(q) ||
        m.productSku.toLowerCase().includes(q) ||
        (m.notes && m.notes.toLowerCase().includes(q)) ||
        (m.journalNumber && m.journalNumber.toLowerCase().includes(q));
      return matchesWarehouse && matchesType && matchesDirection && matchesSearch;
    })
  );

  const totalInQty = $derived(
    filteredMovements
      .filter((m: any) => m.direction === "IN")
      .reduce((sum: number, m: any) => sum + m.quantity, 0)
  );

  const totalOutQty = $derived(
    filteredMovements
      .filter((m: any) => m.direction === "OUT")
      .reduce((sum: number, m: any) => sum + m.quantity, 0)
  );

  const totalValuation = $derived(
    filteredMovements.reduce((sum: number, m: any) => sum + m.totalValue, 0)
  );
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a href="/inventory/stock" class="text-xs text-muted-foreground hover:underline">
          &larr; Back to Stock Balances
        </a>
      </div>
      <h1 class="text-3xl font-bold tracking-tight">Stock Movements Audit Ledger</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Immutable chronological transaction log of all inward receipts, outward dispatches, and warehouse transfers.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/inventory/stock">
        <Button variant="outline">Stock Balances</Button>
      </a>
      <a href="/inventory">
        <Button variant="outline">Catalog Masters</Button>
      </a>
    </div>
  </div>

  <!-- KPI summary cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Inward Quantity</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-green-600 dark:text-green-400">
          +{totalInQty.toLocaleString("en-IN")}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Received / Adjusted upward</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Outward Quantity</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
          -{totalOutQty.toLocaleString("en-IN")}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Dispatched / Transferred out / Written off</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Filtered Movements Value</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">
          {formatCurrency(totalValuation)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Total turnover value of filtered transactions</p>
      </Card.Content>
    </Card.Root>
  </div>

  <!-- Filters -->
  <Card.Root>
    <Card.Content class="p-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <Input
            placeholder="Search product, SKU, note, voucher..."
            bind:value={searchQuery}
          />
        </div>

        <div>
          <select
            bind:value={selectedWarehouseId}
            class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
          >
            <option value="ALL">All Warehouses</option>
            {#each data.warehouses as wh}
              <option value={wh.id}>{wh.name}</option>
            {/each}
          </select>
        </div>

        <div>
          <select
            bind:value={selectedDirection}
            class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
          >
            <option value="ALL">All Directions (IN & OUT)</option>
            <option value="IN">Inward (+)</option>
            <option value="OUT">Outward (-)</option>
          </select>
        </div>

        <div>
          <select
            bind:value={selectedMovementType}
            class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
          >
            <option value="ALL">All Transaction Types</option>
            <option value="PURCHASE_RECEIPT">Purchase Inward</option>
            <option value="SALES_DISPATCH">Sales Dispatch</option>
            <option value="TRANSFER_IN">Transfer In</option>
            <option value="TRANSFER_OUT">Transfer Out</option>
            <option value="STOCK_ADJUSTMENT">Stock Adjustment</option>
            <option value="OPENING_STOCK">Opening Stock</option>
            <option value="RETURN_IN">Sales Return</option>
            <option value="RETURN_OUT">Purchase Return</option>
          </select>
        </div>
      </div>
    </Card.Content>
  </Card.Root>

  <!-- Movements Table -->
  <Card.Root>
    <Card.Content class="p-0">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Date & Time</Table.Head>
            <Table.Head>Type</Table.Head>
            <Table.Head>Product</Table.Head>
            <Table.Head>Warehouse</Table.Head>
            <Table.Head class="text-right">Quantity</Table.Head>
            <Table.Head class="text-right">Unit Cost</Table.Head>
            <Table.Head class="text-right">Total Value</Table.Head>
            <Table.Head>Voucher / Notes</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if filteredMovements.length === 0}
            <Table.Row>
              <Table.Cell colspan={8} class="text-center py-8 text-muted-foreground">
                No stock movements found matching the current filters.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each filteredMovements as m}
              <Table.Row>
                <Table.Cell class="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDate(m.movementDate)}
                </Table.Cell>
                <Table.Cell>
                  <div class="flex items-center gap-1.5">
                    {#if m.direction === "IN"}
                      <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400 font-mono text-xs">
                        + IN
                      </Badge>
                    {:else}
                      <Badge variant="outline" class="bg-amber-500/10 text-amber-700 dark:text-amber-400 font-mono text-xs">
                        - OUT
                      </Badge>
                    {/if}
                    <span class="text-xs font-medium">{getMovementTypeLabel(m.type)}</span>
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <div class="font-medium text-sm">{m.productName}</div>
                  <span class="text-xs font-mono text-muted-foreground">{m.productSku}</span>
                </Table.Cell>
                <Table.Cell class="text-sm">{m.warehouseName}</Table.Cell>
                <Table.Cell class="text-right font-mono font-semibold">
                  <span class={m.direction === "IN" ? "text-green-700 dark:text-green-400" : "text-amber-700 dark:text-amber-400"}>
                    {m.direction === "IN" ? "+" : "-"}{m.quantity} {m.unitAbbr}
                  </span>
                </Table.Cell>
                <Table.Cell class="text-right font-mono text-xs text-muted-foreground">
                  {formatCurrency(m.unitPrice)}
                </Table.Cell>
                <Table.Cell class="text-right font-mono font-semibold text-sm">
                  {formatCurrency(m.totalValue)}
                </Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground max-w-xs truncate">
                  {#if m.journalId && m.journalNumber}
                    <a
                      href="/accounting/journals/{m.journalId}"
                      class="text-primary hover:underline font-mono block"
                    >
                      JV: {m.journalNumber}
                    </a>
                  {/if}
                  <span>{m.notes || "—"}</span>
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    </Card.Content>
  </Card.Root>
</div>
