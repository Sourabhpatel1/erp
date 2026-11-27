<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Badge } from "$lib/components/ui/badge";
  import { Combobox, type ComboboxOption } from "$lib/components/ui/combobox";
  import {
    computeLineTaxComponents,
    aggregateTaxComponents,
    type TaxComponentInfo,
  } from "$lib/utils/tax-breakdown";
  import type { PurchaseAndSaleDocType } from "$lib/enums/documents";
  import { toast } from "svelte-sonner";
  import { Plus, Trash2, ArrowLeft, Check, Save } from "@lucide/svelte";

  let { data, form } = $props();

  function toInputDate(d: Date | string | null): string {
    if (!d) return "";
    return new Date(d).toISOString().split("T")[0];
  }

  let docType = $state<PurchaseAndSaleDocType>(data.doc.type as PurchaseAndSaleDocType);
  let selectedVendorId = $state(data.doc.vendorId);
  let selectedWarehouseId = $state(data.doc.warehouseId ?? "");
  let docDate = $state(toInputDate(data.doc.date));
  let dueDate = $state(toInputDate(data.doc.dueDate));
  let referenceNum = $state(data.doc.referenceNum ?? "");
  let remarks = $state(data.doc.remarks ?? "");
  let isReverseCharge = $state(Boolean(data.doc.isReverseCharge));
  let isItcEligible = $state(data.doc.isItcEligible !== false);
  let isSubmitting = $state(false);
  let postImmediatelyFlag = $state(false);

  let vendorBillingAddressId = $state(data.doc.vendorBillingAddressId);
  let vendorShippingAddressId = $state(data.doc.vendorShippingAddressId);
  let orgBillingAddressId = $state(data.doc.billingAddressId);
  let orgShippingAddressId = $state(data.doc.shippingAddressId);

  interface PurchaseLine {
    itemKind: "PRODUCT" | "SERVICE";
    itemId: string;
    quantity: number;
    price: number;
    taxId: string;
    discountPercent: number;
    description: string;
  }

  let lines = $state<PurchaseLine[]>(
    data.docLines.map((l: any) => ({
      itemKind: l.productId ? "PRODUCT" : "SERVICE",
      itemId: l.productId || l.serviceId || "",
      quantity: l.quantity,
      price: (l.price || 0) / 100,
      taxId: l.taxId ?? "",
      discountPercent: (l.discountPercent || 0) / 100,
      description: l.description ?? "",
    }))
  );

  const selectedVendor = $derived(
    data.vendors.find((v: any) => v.id === selectedVendorId) || null
  );
  const vendorAddresses = $derived(selectedVendor?.addresses ?? []);

  const vendorOptions = $derived<ComboboxOption[]>(
    data.vendors.map((v: any) => ({
      value: v.id,
      label: v.name,
      badge: v.gstin || "Unregistered",
    }))
  );

  const warehouseOptions = $derived<ComboboxOption[]>([
    { value: "", label: "No stock inward (Service / Expense)" },
    ...data.warehouses.map((wh: any) => ({ value: wh.id, label: wh.name })),
  ]);

  const productOptions = $derived<ComboboxOption[]>(
    data.products.map((p: any) => ({
      value: p.id,
      label: p.name,
      badge: p.sku || undefined,
    }))
  );

  const serviceOptions = $derived<ComboboxOption[]>(
    data.services.map((s: any) => ({
      value: s.id,
      label: s.name,
      badge: s.sacCode || undefined,
    }))
  );

  $effect(() => {
    if (form?.error) toast.error(form.error);
  });

  function onVendorChange(newVendorId: string) {
    selectedVendorId = newVendorId;
    const vend = data.vendors.find((v: any) => v.id === newVendorId);
    if (vend) {
      const def = vend.addresses.find((a: any) => a.isDefault) ?? vend.addresses[0];
      vendorBillingAddressId = def?.id ?? "";
      vendorShippingAddressId = def?.id ?? "";
    }
  }

  function addLine() {
    lines.push({
      itemKind: "PRODUCT",
      itemId: data.products[0]?.id ?? "",
      quantity: 1,
      price: 0,
      taxId: data.taxes[0]?.id ?? "",
      discountPercent: 0,
      description: "",
    });
  }

  function removeLine(index: number) {
    if (lines.length > 1) lines.splice(index, 1);
  }

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }

  const taxRateMap = $derived(
    new Map(data.taxes.map((t: any) => [t.id, t.rateBps]))
  );

  const componentsByTaxId = $derived.by(() => {
    const map = new Map<string, TaxComponentInfo[]>();
    for (const c of data.taxComponents ?? []) {
      const list = map.get(c.taxId) ?? [];
      list.push(c);
      map.set(c.taxId, list);
    }
    return map;
  });

  const isInterState = $derived.by(() => {
    const vendAddr = vendorAddresses.find((a: any) => a.id === vendorBillingAddressId);
    const orgAddr = data.orgAddresses.find((a: any) => a.id === orgBillingAddressId);
    return Boolean(vendAddr?.state && orgAddr?.state && vendAddr.state !== orgAddr.state);
  });

  const lineCalculations = $derived(
    lines.map((l) => {
      const gross = (Number(l.price) || 0) * (Number(l.quantity) || 1) * 100;
      const discount = Math.round((gross * (Number(l.discountPercent) || 0)) / 100);
      const net = gross - discount;
      const rateBps = taxRateMap.get(l.taxId) || 0;
      const lineComps = computeLineTaxComponents(
        net,
        rateBps,
        l.taxId ? componentsByTaxId.get(l.taxId) : undefined,
        isInterState
      );
      const tax =
        lineComps.length > 0
          ? lineComps.reduce((sum, c) => sum + c.amount, 0)
          : Math.round((net * rateBps) / 10000);
      return { gross, discount, net, taxComponents: lineComps, tax, total: net + tax };
    })
  );

  const aggregatedTaxComponents = $derived(aggregateTaxComponents(lineCalculations));
  const subtotalNet = $derived(lineCalculations.reduce((sum, c) => sum + c.net, 0));
  const totalTax = $derived(lineCalculations.reduce((sum, c) => sum + c.tax, 0));
  const grandTotal = $derived(subtotalNet + totalTax);
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <a
        href="/purchase/{data.doc.id}"
        class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-1"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        <span>Back to {data.doc.number}</span>
      </a>
      <div class="flex items-center gap-2">
        <h1 class="text-3xl font-bold tracking-tight">Edit Draft {data.doc.number}</h1>
        <Badge variant="secondary">DRAFT</Badge>
      </div>
    </div>
  </div>

  <form
    method="POST"
    action="?/update"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ update }) => {
        isSubmitting = false;
        await update();
      };
    }}
    class="space-y-6"
  >
    <input type="hidden" name="lines" value={JSON.stringify(lines)} />
    <input type="hidden" name="isReverseCharge" value={String(isReverseCharge)} />
    <input type="hidden" name="isItcEligible" value={String(isItcEligible)} />
    <input type="hidden" name="postImmediately" value={String(postImmediatelyFlag)} />

    <Card.Root>
      <Card.Header>
        <Card.Title>Document Header & Vendor</Card.Title>
      </Card.Header>
      <Card.Content class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <Label for="type">Document Type</Label>
          <select
            id="type"
            name="type"
            bind:value={docType}
            class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
          >
            <option value="ORDER">Purchase Order</option>
            <option value="INVOICE">Purchase Bill / Invoice</option>
            <option value="RETURN">Purchase Return</option>
          </select>
        </div>

        <div class="space-y-1.5">
          <Label>Vendor</Label>
          <Combobox
            name="vendorId"
            options={vendorOptions}
            bind:value={selectedVendorId}
            onchange={onVendorChange}
            placeholder="Select vendor..."
          />
        </div>

        <div class="space-y-1.5">
          <Label>Receiving Warehouse</Label>
          <Combobox
            name="warehouseId"
            options={warehouseOptions}
            bind:value={selectedWarehouseId}
            placeholder="Select warehouse..."
          />
        </div>

        <div class="space-y-1.5">
          <Label for="date">Document Date</Label>
          <Input id="date" name="date" type="date" bind:value={docDate} required />
        </div>

        <div class="space-y-1.5">
          <Label for="dueDate">Due Date</Label>
          <Input id="dueDate" name="dueDate" type="date" bind:value={dueDate} />
        </div>

        <div class="space-y-1.5">
          <Label for="referenceNum">Vendor Ref / Bill #</Label>
          <Input id="referenceNum" name="referenceNum" bind:value={referenceNum} placeholder="Optional" />
        </div>

        <div class="space-y-1.5">
          <Label for="vendorBillingAddressId">Vendor Bill From</Label>
          <select
            id="vendorBillingAddressId"
            name="vendorBillingAddressId"
            bind:value={vendorBillingAddressId}
            class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
          >
            {#each vendorAddresses as addr}
              <option value={addr.id}>{addr.title} — {addr.city}, {addr.state}</option>
            {/each}
          </select>
        </div>

        <div class="space-y-1.5">
          <Label for="vendorShippingAddressId">Vendor Ship From</Label>
          <select
            id="vendorShippingAddressId"
            name="vendorShippingAddressId"
            bind:value={vendorShippingAddressId}
            class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
          >
            {#each vendorAddresses as addr}
              <option value={addr.id}>{addr.title} — {addr.city}, {addr.state}</option>
            {/each}
          </select>
        </div>

        <div class="space-y-1.5">
          <Label for="orgBillingAddressId">Organization Address</Label>
          <select
            id="orgBillingAddressId"
            name="orgBillingAddressId"
            bind:value={orgBillingAddressId}
            class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
          >
            {#each data.orgAddresses as addr}
              <option value={addr.id}>{addr.title} — {addr.city}, {addr.state}</option>
            {/each}
          </select>
        </div>

        <input type="hidden" name="orgShippingAddressId" value={orgShippingAddressId} />

        <div class="md:col-span-2 space-y-1.5">
          <Label for="remarks">Remarks / Terms</Label>
          <Input id="remarks" name="remarks" bind:value={remarks} placeholder="Optional notes..." />
        </div>

        <div class="flex items-end gap-4 pb-2">
          <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" bind:checked={isReverseCharge} class="rounded border-input" />
            <span>RCM</span>
          </label>
          <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" bind:checked={isItcEligible} class="rounded border-input" />
            <span>ITC Eligible</span>
          </label>
        </div>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between">
        <Card.Title>Line Items</Card.Title>
        <Button type="button" variant="outline" size="sm" onclick={addLine} class="gap-1.5">
          <Plus class="h-4 w-4" />
          Add Line
        </Button>
      </Card.Header>
      <Card.Content class="space-y-3">
        {#each lines as line, idx}
          <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-end border rounded-md p-3 bg-muted/20">
            <div class="md:col-span-2 space-y-1">
              <Label class="text-xs">Kind</Label>
              <select
                bind:value={line.itemKind}
                onchange={() => {
                  line.itemId =
                    line.itemKind === "PRODUCT"
                      ? (data.products[0]?.id ?? "")
                      : (data.services[0]?.id ?? "");
                }}
                class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="PRODUCT">Product</option>
                <option value="SERVICE">Service</option>
              </select>
            </div>
            <div class="md:col-span-3 space-y-1">
              <Label class="text-xs">Item</Label>
              <Combobox
                options={line.itemKind === "PRODUCT" ? productOptions : serviceOptions}
                bind:value={line.itemId}
                placeholder="Select item..."
              />
            </div>
            <div class="md:col-span-1 space-y-1">
              <Label class="text-xs">Qty</Label>
              <Input type="number" min="1" bind:value={line.quantity} />
            </div>
            <div class="md:col-span-2 space-y-1">
              <Label class="text-xs">Rate (₹)</Label>
              <Input type="number" step="0.01" min="0" bind:value={line.price} />
            </div>
            <div class="md:col-span-1 space-y-1">
              <Label class="text-xs">Disc %</Label>
              <Input type="number" step="0.1" min="0" max="100" bind:value={line.discountPercent} />
            </div>
            <div class="md:col-span-2 space-y-1">
              <Label class="text-xs">Tax</Label>
              <select
                bind:value={line.taxId}
                class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">No Tax (0%)</option>
                {#each data.taxes as t}
                  <option value={t.id}>{t.name}</option>
                {/each}
              </select>
            </div>
            <div class="md:col-span-1 flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={lines.length <= 1}
                onclick={() => removeLine(idx)}
              >
                <Trash2 class="h-4 w-4 text-destructive" />
              </Button>
            </div>
            <div class="md:col-span-9 space-y-1">
              <Input bind:value={line.description} placeholder="Line description / batch notes (optional)" class="text-xs h-8" />
            </div>
            <div class="md:col-span-3 text-right text-xs font-mono">
              Line Total: <strong>{formatCurrency(lineCalculations[idx]?.total ?? 0)}</strong>
            </div>
          </div>
        {/each}

        <div class="border-t pt-4 flex flex-col items-end space-y-1 text-sm">
          <div>Taxable Subtotal: <span class="font-mono font-semibold">{formatCurrency(subtotalNet)}</span></div>
          {#each aggregatedTaxComponents as comp}
            <div class="text-muted-foreground text-xs">
              {comp.componentType} {(comp.rateBps / 100).toFixed(1)}%: <span class="font-mono">{formatCurrency(comp.amount)}</span>
            </div>
          {/each}
          <div class="text-base font-bold">
            Grand Total: <span class="font-mono">{formatCurrency(grandTotal)}</span>
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <div class="flex justify-end gap-3">
      <a href="/purchase/{data.doc.id}">
        <Button type="button" variant="outline">Cancel</Button>
      </a>
      <Button
        type="submit"
        variant="outline"
        disabled={isSubmitting}
        onclick={() => (postImmediatelyFlag = false)}
        class="gap-1.5"
      >
        <Save class="h-4 w-4" />
        {isSubmitting && !postImmediatelyFlag ? "Saving..." : "Save Draft Changes"}
      </Button>
      {#if docType === "INVOICE"}
        <Button
          type="submit"
          disabled={isSubmitting}
          onclick={() => (postImmediatelyFlag = true)}
          class="gap-1.5"
        >
          <Check class="h-4 w-4" />
          {isSubmitting && postImmediatelyFlag ? "Saving & Posting..." : "Save & Post Invoice"}
        </Button>
      {/if}
    </div>
  </form>
</div>
