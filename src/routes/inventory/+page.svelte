<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import type { StateName } from "$lib/validation-schemas/states";

  let { data, form } = $props();

  let activeTab = $state<"products" | "services" | "warehouses" | "units">("products");
  let searchQuery = $state("");
  let showCreateModal = $state(false);
  let isSubmitting = $state(false);

  // Warehouse form state
  let whState = $state<StateName>("Maharashtra");
  const stateNames = $derived(Object.keys(data.indiaStates) as StateName[]);
  const whDistrictOptions = $derived(data.indiaStates[whState]?.districts ?? []);

  const actionName = $derived(
    activeTab === "products"
      ? "Product"
      : activeTab === "services"
        ? "Service"
        : activeTab === "warehouses"
          ? "Warehouse"
          : "Unit"
  );
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Inventory & Item Masters</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Catalog physical goods, billable services, warehouses, and measurement units.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <Button onclick={() => (showCreateModal = !showCreateModal)}>
        {showCreateModal ? "Cancel" : `+ New ${actionName}`}
      </Button>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Item master updated successfully.
    </div>
  {/if}

  <!-- Creation Modals -->
  {#if showCreateModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Add New {actionName}</Card.Title>
        <Card.Description>Configure item master specifications and financial account links.</Card.Description>
      </Card.Header>

      {#if activeTab === "products"}
        <form
          method="POST"
          action="?/createProduct"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showCreateModal = false;
            };
          }}
        >
          <Card.Content class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="space-y-2">
                <Label for="name">Product Name *</Label>
                <Input id="name" name="name" required placeholder="e.g. Industrial Steel Pipe 2-inch" />
              </div>
              <div class="space-y-2">
                <Label for="sku">SKU Code (Optional)</Label>
                <Input id="sku" name="sku" placeholder="e.g. STL-PIPE-02" />
              </div>
              <div class="space-y-2">
                <Label for="hsnCode">HSN Code (GST)</Label>
                <Input id="hsnCode" name="hsnCode" placeholder="e.g. 7306" />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div class="space-y-2">
                <Label for="type">Item Type *</Label>
                <select id="type" name="type" class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {#each data.stockItemTypes as sType}
                    <option value={sType}>{sType.replace(/_/g, " ")}</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="unitId">Unit of Measure *</Label>
                <select id="unitId" name="unitId" required class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {#each data.units as unit}
                    <option value={unit.id}>{unit.name} ({unit.abbr})</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="valuationMethod">Valuation Method</Label>
                <select id="valuationMethod" name="valuationMethod" class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {#each data.valuationMethods as vMethod}
                    <option value={vMethod}>{vMethod}</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="reorderLevel">Reorder Threshold Qty</Label>
                <Input id="reorderLevel" name="reorderLevel" type="number" min="0" defaultValue="0" />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="salesTaxId">Sales Tax Rate (GST)</Label>
                <select id="salesTaxId" name="salesTaxId" class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">(None / Exempt)</option>
                  {#each data.taxes as tax}
                    <option value={tax.id}>{tax.name} ({(tax.rateBps / 100).toFixed(2)}%)</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="purchaseTaxId">Purchase Tax Rate (Input GST)</Label>
                <select id="purchaseTaxId" name="purchaseTaxId" class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">(None / Exempt)</option>
                  {#each data.taxes as tax}
                    <option value={tax.id}>{tax.name} ({(tax.rateBps / 100).toFixed(2)}%)</option>
                  {/each}
                </select>
              </div>
            </div>
          </Card.Content>
          <Card.Footer class="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onclick={() => (showCreateModal = false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Create Product"}</Button>
          </Card.Footer>
        </form>
      {:else if activeTab === "services"}
        <form
          method="POST"
          action="?/createService"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showCreateModal = false;
            };
          }}
        >
          <Card.Content class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="space-y-2">
                <Label for="name">Service Description *</Label>
                <Input id="name" name="name" required placeholder="e.g. Consulting & Implementation" />
              </div>
              <div class="space-y-2">
                <Label for="code">Service Code (Optional)</Label>
                <Input id="code" name="code" placeholder="e.g. SRV-CONSULT" />
              </div>
              <div class="space-y-2">
                <Label for="sacCode">SAC Code (GST)</Label>
                <Input id="sacCode" name="sacCode" placeholder="e.g. 998311" />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="space-y-2">
                <Label for="unitId">Billing Unit *</Label>
                <select id="unitId" name="unitId" required class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {#each data.units as unit}
                    <option value={unit.id}>{unit.name} ({unit.abbr})</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="salesTaxId">GST Tax Rate</Label>
                <select id="salesTaxId" name="salesTaxId" class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">(None / Exempt)</option>
                  {#each data.taxes as tax}
                    <option value={tax.id}>{tax.name} ({(tax.rateBps / 100).toFixed(2)}%)</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="description">Notes (Optional)</Label>
                <Input id="description" name="description" placeholder="Brief scope of service" />
              </div>
            </div>
          </Card.Content>
          <Card.Footer class="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onclick={() => (showCreateModal = false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Create Service"}</Button>
          </Card.Footer>
        </form>
      {:else if activeTab === "warehouses"}
        <form
          method="POST"
          action="?/createWarehouse"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showCreateModal = false;
            };
          }}
        >
          <Card.Content class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="name">Warehouse / Location Name *</Label>
                <Input id="name" name="name" required placeholder="e.g. Central Logistics Hub" />
              </div>
              <div class="space-y-2">
                <Label for="location">Address / Facility</Label>
                <Input id="location" name="location" placeholder="Plot 42, MIDC Industrial Area" />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="space-y-2">
                <Label for="whState">State</Label>
                <select id="whState" name="state" bind:value={whState} class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {#each stateNames as st}
                    <option value={st}>{st}</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="whDistrict">District</Label>
                <select id="whDistrict" name="district" class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {#each whDistrictOptions as dist}
                    <option value={dist}>{dist}</option>
                  {/each}
                </select>
              </div>
              <div class="space-y-2">
                <Label for="postalCode">PIN Code *</Label>
                <Input id="postalCode" name="postalCode" required placeholder="400001" />
              </div>
            </div>
          </Card.Content>
          <Card.Footer class="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onclick={() => (showCreateModal = false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Create Warehouse"}</Button>
          </Card.Footer>
        </form>
      {:else}
        <!-- Units form -->
        <form
          method="POST"
          action="?/createUnit"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showCreateModal = false;
            };
          }}
        >
          <Card.Content class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="name">Unit Name *</Label>
                <Input id="name" name="name" required placeholder="e.g. Kilograms" />
              </div>
              <div class="space-y-2">
                <Label for="abbr">Standard Abbreviation *</Label>
                <Input id="abbr" name="abbr" required placeholder="e.g. kg" />
              </div>
            </div>
          </Card.Content>
          <Card.Footer class="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onclick={() => (showCreateModal = false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Create Unit"}</Button>
          </Card.Footer>
        </form>
      {/if}
    </Card.Root>
  {/if}

  <!-- Tab Bar & Search -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div class="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors {activeTab === 'products'
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
        onclick={() => (activeTab = "products")}
      >
        Products ({data.products.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors {activeTab === 'services'
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
        onclick={() => (activeTab = "services")}
      >
        Services ({data.services.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors {activeTab === 'warehouses'
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
        onclick={() => (activeTab = "warehouses")}
      >
        Warehouses ({data.warehouses.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors {activeTab === 'units'
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
        onclick={() => (activeTab = "units")}
      >
        Units of Measure ({data.units.length})
      </button>
    </div>

    <div class="w-full sm:w-64">
      <Input
        type="search"
        placeholder={`Search ${activeTab}...`}
        bind:value={searchQuery}
        class="h-9"
      />
    </div>
  </div>

  <!-- Content Table -->
  <Card.Root>
    {#if activeTab === "products"}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head class="w-24">SKU</Table.Head>
            <Table.Head>Product Name</Table.Head>
            <Table.Head>HSN Code</Table.Head>
            <Table.Head>Item Type</Table.Head>
            <Table.Head>Valuation</Table.Head>
            <Table.Head class="text-right">Reorder Qty</Table.Head>
            <Table.Head class="text-right w-24">Actions</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if data.products.length === 0}
            <Table.Row>
              <Table.Cell colspan={7} class="text-center py-8 text-muted-foreground">
                No products registered yet. Click "+ New Product" to add your first item.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.products as prod}
              <Table.Row>
                <Table.Cell class="font-mono text-xs">{prod.sku ?? "—"}</Table.Cell>
                <Table.Cell class="font-medium">{prod.name}</Table.Cell>
                <Table.Cell class="font-mono text-xs">{prod.hsnCode ?? "—"}</Table.Cell>
                <Table.Cell>
                  <Badge variant="outline">{prod.type.replace(/_/g, " ")}</Badge>
                </Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">{prod.valuationMethod}</Table.Cell>
                <Table.Cell class="text-right font-mono text-xs">{prod.reorderLevel}</Table.Cell>
                <Table.Cell class="text-right">
                  <form method="POST" action="?/deleteProduct" use:enhance class="inline">
                    <input type="hidden" name="id" value={prod.id} />
                    <Button type="submit" variant="ghost" size="sm" class="text-destructive text-xs h-7 px-2">Delete</Button>
                  </form>
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    {:else if activeTab === "services"}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head class="w-24">Code</Table.Head>
            <Table.Head>Service Name</Table.Head>
            <Table.Head>SAC Code</Table.Head>
            <Table.Head>Status</Table.Head>
            <Table.Head class="text-right w-24">Actions</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if data.services.length === 0}
            <Table.Row>
              <Table.Cell colspan={5} class="text-center py-8 text-muted-foreground">
                No billable services registered yet.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.services as srv}
              <Table.Row>
                <Table.Cell class="font-mono text-xs">{srv.code ?? "—"}</Table.Cell>
                <Table.Cell class="font-medium">{srv.name}</Table.Cell>
                <Table.Cell class="font-mono text-xs">{srv.sacCode ?? "—"}</Table.Cell>
                <Table.Cell>
                  <Badge variant={srv.isActive ? "default" : "destructive"}>{srv.isActive ? "Active" : "Inactive"}</Badge>
                </Table.Cell>
                <Table.Cell class="text-right">
                  <form method="POST" action="?/deleteService" use:enhance class="inline">
                    <input type="hidden" name="id" value={srv.id} />
                    <Button type="submit" variant="ghost" size="sm" class="text-destructive text-xs h-7 px-2">Delete</Button>
                  </form>
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    {:else if activeTab === "warehouses"}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Warehouse Name</Table.Head>
            <Table.Head>Location</Table.Head>
            <Table.Head>District & State</Table.Head>
            <Table.Head>PIN Code</Table.Head>
            <Table.Head>Status</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if data.warehouses.length === 0}
            <Table.Row>
              <Table.Cell colspan={5} class="text-center py-8 text-muted-foreground">
                No storage warehouses registered yet.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.warehouses as wh}
              <Table.Row>
                <Table.Cell class="font-medium">{wh.name}</Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">{wh.location ?? "—"}</Table.Cell>
                <Table.Cell class="text-xs">{wh.district ? `${wh.district}, ` : ""}{wh.state ?? "—"}</Table.Cell>
                <Table.Cell class="font-mono text-xs">{wh.postalCode}</Table.Cell>
                <Table.Cell>
                  <Badge variant={wh.isActive ? "default" : "destructive"}>{wh.isActive ? "Active" : "Inactive"}</Badge>
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    {:else}
      <!-- Units Table -->
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Unit of Measure</Table.Head>
            <Table.Head>Abbreviation</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if data.units.length === 0}
            <Table.Row>
              <Table.Cell colspan={2} class="text-center py-8 text-muted-foreground">
                No measurement units registered yet.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.units as unit}
              <Table.Row>
                <Table.Cell class="font-medium">{unit.name}</Table.Cell>
                <Table.Cell class="font-mono font-bold text-xs uppercase">{unit.abbr}</Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    {/if}
  </Card.Root>
</div>
