<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";

  let { data, form } = $props();

  let name = $state("");
  let assetCode = $state("");
  let serialNumber = $state("");
  let selectedRuleId = $state("");
  let selectedWarehouseId = $state("");
  let purchaseDate = $state(new Date().toISOString().split("T")[0]);
  let capitalizedDate = $state(new Date().toISOString().split("T")[0]);
  let purchaseCost = $state(0);
  let salvageValue = $state(0);
  let notes = $state("");
  let isSubmitting = $state(false);

  $effect(() => {
    if (!selectedRuleId && data.rules[0]?.id) {
      selectedRuleId = data.rules[0].id;
    }
    if (!selectedWarehouseId && data.warehouses[0]?.id) {
      selectedWarehouseId = data.warehouses[0].id;
    }
  });
</script>

<div class="p-8 space-y-6 max-w-4xl mx-auto">
  <div class="flex items-center justify-between">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a href="/assets" class="text-xs text-muted-foreground hover:underline">
          &larr; Back to Asset Register
        </a>
      </div>
      <h1 class="text-3xl font-bold tracking-tight">Capitalize Fixed Asset</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Onboard plant, machinery, IT hardware, or furniture and automatically generate depreciation schedules.
      </p>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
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
        <Card.Title class="text-base font-semibold">Asset Identification & Specifications</Card.Title>
        <Card.Description>Core attributes and physical location of the capital asset.</Card.Description>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div class="space-y-2 md:col-span-2">
            <Label for="name">Asset Name *</Label>
            <Input
              id="name"
              name="name"
              placeholder="e.g. MacBook Pro M3 Max 16-inch"
              bind:value={name}
              required
            />
          </div>

          <div class="space-y-2">
            <Label for="assetCode">Asset Tag / Code</Label>
            <Input
              id="assetCode"
              name="assetCode"
              placeholder="Auto-generated if blank"
              bind:value={assetCode}
            />
          </div>

          <div class="space-y-2">
            <Label for="serialNumber">Serial Number / Asset Tag</Label>
            <Input
              id="serialNumber"
              name="serialNumber"
              placeholder="e.g. C02G415QMD6R"
              bind:value={serialNumber}
            />
          </div>

          <div class="space-y-2">
            <Label for="ruleId">Depreciation Category / Rule *</Label>
            <select
              id="ruleId"
              name="depreciationRuleId"
              bind:value={selectedRuleId}
              required
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="" disabled>Select category...</option>
              {#each data.rules as r}
                <option value={r.id}>
                  {r.name} ({r.method.replace(/_/g, " ")})
                </option>
              {/each}
            </select>
          </div>

          <div class="space-y-2">
            <Label for="warehouseId">Operating Location / Warehouse</Label>
            <select
              id="warehouseId"
              name="warehouseId"
              bind:value={selectedWarehouseId}
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="">Headquarters / Corporate Office</option>
              {#each data.warehouses as wh}
                <option value={wh.id}>{wh.name}</option>
              {/each}
            </select>
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Acquisition & Financial Valuation</Card.Title>
        <Card.Description>Capitalization dates and balance sheet purchase valuation.</Card.Description>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div class="space-y-2">
            <Label for="purchaseDate">Purchase Date *</Label>
            <Input
              id="purchaseDate"
              name="purchaseDate"
              type="date"
              bind:value={purchaseDate}
              required
            />
          </div>

          <div class="space-y-2">
            <Label for="capitalizedDate">Capitalization Date *</Label>
            <Input
              id="capitalizedDate"
              name="capitalizedDate"
              type="date"
              bind:value={capitalizedDate}
              required
            />
          </div>

          <div class="space-y-2">
            <Label for="purchaseCost">Purchase Cost (₹) *</Label>
            <Input
              id="purchaseCost"
              name="purchaseCost"
              type="number"
              step="0.01"
              min="1"
              bind:value={purchaseCost}
              required
            />
          </div>

          <div class="space-y-2">
            <Label for="salvageValue">Residual / Salvage Value (₹)</Label>
            <Input
              id="salvageValue"
              name="salvageValue"
              type="number"
              step="0.01"
              min="0"
              bind:value={salvageValue}
            />
          </div>

          <div class="space-y-2 md:col-span-4">
            <Label for="notes">Remarks / Asset History</Label>
            <Input
              id="notes"
              name="notes"
              placeholder="e.g. Assigned to Lead Data Engineer, Invoice ref PO-2026-004"
              bind:value={notes}
            />
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <div class="flex justify-end gap-3 pt-4 border-t">
      <a href="/assets">
        <Button type="button" variant="outline">
          Cancel
        </Button>
      </a>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Capitalizing..." : "Capitalize Asset & Generate Schedule"}
      </Button>
    </div>
  </form>
</div>
