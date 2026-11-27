<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();
  let showCreateModal = $state(false);
  let isSubmitting = $state(false);

  let editingTax = $state<any>(null);
  let editComps = $state<{ name: string; componentType: string; ratePercent: number; accountId: string }[]>([]);

  function startEditTax(tax: any) {
    editingTax = {
      id: tax.id,
      name: tax.name,
      code: tax.code ?? "",
      ratePercent: (tax.rateBps || 0) / 100,
      isActive: tax.isActive ? "true" : "false",
    };
    editComps = (tax.components ?? []).map((c: any) => ({
      name: c.name,
      componentType: c.componentType,
      ratePercent: (c.rateBps || 0) / 100,
      accountId: c.accountId ?? "",
    }));
  }
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Tax Masters & GST Configuration</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Configure statutory tax codes, GST rates, and their corresponding ledger mappings.
      </p>
    </div>
    <Button onclick={() => (showCreateModal = !showCreateModal)}>
      {showCreateModal ? "Cancel" : "+ New Tax Code"}
    </Button>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Tax master successfully updated.
    </div>
  {/if}

  {#if showCreateModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Create New Tax Rate</Card.Title>
        <Card.Description>
          Define a tax rate and map its intra-state or inter-state components to Chart of Accounts ledgers.
        </Card.Description>
      </Card.Header>
      <form
        method="POST"
        action="?/createTax"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update }) => {
            isSubmitting = false;
            await update();
            if (!form?.error) {
              showCreateModal = false;
            }
          };
        }}
      >
        <Card.Content class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label for="name">Tax Name *</Label>
              <Input id="name" name="name" required placeholder="e.g. GST 18%" />
            </div>
            <div class="space-y-2">
              <Label for="code">Tax Code (Optional)</Label>
              <Input id="code" name="code" placeholder="e.g. GST18" />
            </div>
            <div class="space-y-2">
              <Label for="ratePercent">Total Effective Tax Rate (%) *</Label>
              <Input
                id="ratePercent"
                name="ratePercent"
                type="number"
                step="0.01"
                min="0"
                max="100"
                required
                placeholder="e.g. 18.00"
              />
            </div>
          </div>

          <!-- Components Split (Optional) -->
          <div class="rounded-lg border p-4 bg-muted/20 space-y-3">
            <div class="font-medium text-sm">Tax Components (Optional Split)</div>
            <p class="text-xs text-muted-foreground">
              For Indian GST, intra-state transactions split into CGST and SGST ledgers.
            </p>

            <!-- Component 1 -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
              <div>
                <Label for="comp1Name" class="text-xs">Component 1 Name</Label>
                <Input id="comp1Name" name="comp1Name" placeholder="e.g. CGST 9%" class="h-8 text-xs" />
              </div>
              <div>
                <Label for="comp1Type" class="text-xs">Type</Label>
                <select id="comp1Type" name="comp1Type" class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs">
                  {#each data.taxComponentTypes as cType}
                    <option value={cType}>{cType}</option>
                  {/each}
                </select>
              </div>
              <div>
                <Label for="comp1RatePercent" class="text-xs">Rate (%)</Label>
                <Input id="comp1RatePercent" name="comp1RatePercent" type="number" step="0.01" placeholder="9.00" class="h-8 text-xs" />
              </div>
              <div>
                <Label for="comp1AccountId" class="text-xs">Linked Ledger Account</Label>
                <select id="comp1AccountId" name="comp1AccountId" class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs">
                  <option value="">(None)</option>
                  {#each data.accounts as acc}
                    <option value={acc.id}>{acc.code ? `${acc.code} - ` : ""}{acc.name}</option>
                  {/each}
                </select>
              </div>
            </div>

            <!-- Component 2 -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <Label for="comp2Name" class="text-xs">Component 2 Name</Label>
                <Input id="comp2Name" name="comp2Name" placeholder="e.g. SGST 9%" class="h-8 text-xs" />
              </div>
              <div>
                <Label for="comp2Type" class="text-xs">Type</Label>
                <select id="comp2Type" name="comp2Type" class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs">
                  {#each data.taxComponentTypes as cType}
                    <option value={cType} selected={cType === "SGST"}>{cType}</option>
                  {/each}
                </select>
              </div>
              <div>
                <Label for="comp2RatePercent" class="text-xs">Rate (%)</Label>
                <Input id="comp2RatePercent" name="comp2RatePercent" type="number" step="0.01" placeholder="9.00" class="h-8 text-xs" />
              </div>
              <div>
                <Label for="comp2AccountId" class="text-xs">Linked Ledger Account</Label>
                <select id="comp2AccountId" name="comp2AccountId" class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs">
                  <option value="">(None)</option>
                  {#each data.accounts as acc}
                    <option value={acc.id}>{acc.code ? `${acc.code} - ` : ""}{acc.name}</option>
                  {/each}
                </select>
              </div>
            </div>
          </div>
        </Card.Content>
        <Card.Footer class="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onclick={() => (showCreateModal = false)}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Tax Rate"}</Button>
        </Card.Footer>
      </form>
    </Card.Root>
  {/if}

  {#if editingTax}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Edit Tax Rate: {editingTax.name}</Card.Title>
      </Card.Header>
      <form
        method="POST"
        action="?/updateTax"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update }) => {
            isSubmitting = false;
            editingTax = null;
            await update();
          };
        }}
      >
        <input type="hidden" name="taxId" value={editingTax.id} />
        <input type="hidden" name="componentsJson" value={JSON.stringify(editComps)} />
        <Card.Content class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div class="space-y-2">
              <Label for="et-name">Tax Name *</Label>
              <Input id="et-name" name="name" bind:value={editingTax.name} required />
            </div>
            <div class="space-y-2">
              <Label for="et-code">Tax Code</Label>
              <Input id="et-code" name="code" bind:value={editingTax.code} />
            </div>
            <div class="space-y-2">
              <Label for="et-rate">Effective Rate (%) *</Label>
              <Input id="et-rate" name="ratePercent" type="number" step="0.01" min="0" max="100" bind:value={editingTax.ratePercent} required />
            </div>
            <div class="space-y-2">
              <Label for="et-active">Status</Label>
              <select id="et-active" name="isActive" bind:value={editingTax.isActive} class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label class="text-xs font-semibold uppercase text-muted-foreground">Tax Sub-Components</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onclick={() => editComps.push({ name: "", componentType: "CGST", ratePercent: 0, accountId: "" })}
              >
                + Add Component
              </Button>
            </div>
            {#each editComps as comp, idx}
              <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-end border rounded p-2 bg-muted/20">
                <div class="md:col-span-3 space-y-1">
                  <Label class="text-xs">Name</Label>
                  <Input bind:value={comp.name} placeholder="e.g. CGST 9%" />
                </div>
                <div class="md:col-span-3 space-y-1">
                  <Label class="text-xs">Type</Label>
                  <select bind:value={comp.componentType} class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
                    <option value="CGST">CGST</option>
                    <option value="SGST">SGST</option>
                    <option value="IGST">IGST</option>
                    <option value="CESS">CESS</option>
                    <option value="UTGST">UTGST</option>
                  </select>
                </div>
                <div class="md:col-span-2 space-y-1">
                  <Label class="text-xs">Rate %</Label>
                  <Input type="number" step="0.01" min="0" max="100" bind:value={comp.ratePercent} />
                </div>
                <div class="md:col-span-3 space-y-1">
                  <Label class="text-xs">Ledger Account</Label>
                  <select bind:value={comp.accountId} class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
                    <option value="">None</option>
                    {#each data.accounts as acc}
                      <option value={acc.id}>{acc.code ? `${acc.code} — ` : ""}{acc.name}</option>
                    {/each}
                  </select>
                </div>
                <div class="md:col-span-1 flex justify-end">
                  <Button type="button" variant="ghost" size="sm" class="text-destructive text-xs" onclick={() => editComps.splice(idx, 1)}>
                    Remove
                  </Button>
                </div>
              </div>
            {/each}
          </div>

          <div class="flex justify-end gap-2">
            <Button type="button" variant="outline" onclick={() => (editingTax = null)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>Save Changes</Button>
          </div>
        </Card.Content>
      </form>
    </Card.Root>
  {/if}

  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.Head class="w-28">Tax Code</Table.Head>
          <Table.Head>Tax Name</Table.Head>
          <Table.Head class="text-right w-32">Effective Rate</Table.Head>
          <Table.Head>Sub-Components</Table.Head>
          <Table.Head class="text-center w-24">Status</Table.Head>
          <Table.Head class="text-right w-24">Actions</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#if data.taxes.length === 0}
          <Table.Row>
            <Table.Cell colspan={6} class="text-center py-8 text-muted-foreground">
              No tax rates configured for this organization.
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each data.taxes as tax}
            <Table.Row>
              <Table.Cell class="font-mono text-xs font-semibold">{tax.code ?? "—"}</Table.Cell>
              <Table.Cell class="font-medium text-foreground">{tax.name}</Table.Cell>
              <Table.Cell class="text-right font-mono font-bold text-sm">
                {(tax.rateBps / 100).toFixed(2)}%
              </Table.Cell>
              <Table.Cell>
                {#if tax.components && tax.components.length > 0}
                  <div class="flex flex-wrap gap-1.5">
                    {#each tax.components as comp}
                      <span class="inline-flex items-center gap-1 text-[11px] bg-muted px-2 py-0.5 rounded border">
                        <span class="font-semibold">{comp.name}:</span>
                        <span class="font-mono">{(comp.rateBps / 100).toFixed(2)}%</span>
                      </span>
                    {/each}
                  </div>
                {:else}
                  <span class="text-xs text-muted-foreground">Single Component</span>
                {/if}
              </Table.Cell>
              <Table.Cell class="text-center">
                <Badge variant={tax.isActive ? "default" : "destructive"}>
                  {tax.isActive ? "Active" : "Inactive"}
                </Badge>
              </Table.Cell>
              <Table.Cell class="text-right space-x-1 whitespace-nowrap">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="text-xs h-7 px-2"
                  onclick={() => startEditTax(tax)}
                >
                  Edit
                </Button>
                <form method="POST" action="?/deleteTax" use:enhance class="inline">
                  <input type="hidden" name="taxId" value={tax.id} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    class="text-destructive hover:bg-destructive/10 text-xs h-7 px-2"
                  >
                    Delete
                  </Button>
                </form>
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}
      </Table.Body>
    </Table.Root>
  </Card.Root>
</div>
