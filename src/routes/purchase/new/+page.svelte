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
  import {
    Plus,
    Trash2,
    ArrowLeft,
    Check,
    ShoppingBag,
    MapPin,
    UserCheck,
    Building2,
  } from "@lucide/svelte";

  let { data, form } = $props();

  let docType = $state<PurchaseAndSaleDocType>("INVOICE");
  let selectedVendorId = $state("");
  let selectedWarehouseId = $state("");
  let docNumber = $state("");
  let docDate = $state(new Date().toISOString().split("T")[0]);
  let dueDate = $state("");
  let referenceDoc = $state("");
  let remarks = $state("");
  let isReverseCharge = $state(false);
  let isItcEligible = $state(true);
  let isSubmitting = $state(false);
  let postImmediatelyFlag = $state(false);

  // Address and Contact selection states
  let vendorBillingAddressId = $state("");
  let vendorShippingAddressId = $state("");
  let sameShippingAddress = $state(true);
  let selectedContactId = $state("");
  let orgBillingAddressId = $state("");
  let orgShippingAddressId = $state("");
  let sameOrgShippingAddress = $state(true);

  interface PurchaseLine {
    itemKind: "PRODUCT" | "SERVICE";
    itemId: string;
    quantity: number;
    price: number;
    taxId: string;
    discountPercent: number;
    description: string;
  }

  let lines = $state<PurchaseLine[]>([
    {
      itemKind: "PRODUCT",
      itemId: "",
      quantity: 1,
      price: 0,
      taxId: "",
      discountPercent: 0,
      description: "",
    },
  ]);

  const selectedVendor = $derived(
    data.vendors.find((v: any) => v.id === selectedVendorId) || null
  );

  const vendorAddresses = $derived(selectedVendor?.addresses ?? []);
  const vendorContacts = $derived(selectedVendor?.contacts ?? []);

  const vendorOptions = $derived<ComboboxOption[]>(
    data.vendors.map((v: any) => ({
      value: v.id,
      label: v.name,
      badge: v.gstin || "Unregistered",
    }))
  );

  const warehouseOptions = $derived<ComboboxOption[]>([
    { value: "", label: "No stock inward (Expense or Drop)" },
    ...data.warehouses.map((wh: any) => ({
      value: wh.id,
      label: wh.name,
    })),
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
    if (form?.error) {
      toast.error(form.error);
    }
  });

  // Default initializations
  $effect(() => {
    if (!selectedVendorId && data.vendors[0]?.id) {
      selectedVendorId = data.vendors[0].id;
    }
    if (!selectedWarehouseId && data.warehouses[0]?.id) {
      selectedWarehouseId = data.warehouses[0].id;
    }
    if (!orgBillingAddressId && data.orgAddresses[0]?.id) {
      orgBillingAddressId = data.orgAddresses[0].id;
    }
    if (lines.length === 1 && !lines[0].itemId && data.products[0]?.id) {
      lines[0].itemId = data.products[0].id;
      lines[0].taxId = data.taxes[0]?.id ?? "";
    }
  });

  // When vendor changes, automatically preselect DEFAULT address and DEFAULT contact
  $effect(() => {
    if (selectedVendor) {
      const defaultAddr =
        selectedVendor.addresses.find((a: any) => a.isDefault) ??
        selectedVendor.addresses[0];
      if (defaultAddr) {
        vendorBillingAddressId = defaultAddr.id;
        vendorShippingAddressId = defaultAddr.id;
      } else {
        vendorBillingAddressId = "";
        vendorShippingAddressId = "";
      }

      const defaultCont =
        selectedVendor.contacts.find((c: any) => c.isDefault) ??
        selectedVendor.contacts[0];
      selectedContactId = defaultCont ? defaultCont.id : "";
    }
  });

  $effect(() => {
    if (sameShippingAddress) {
      vendorShippingAddressId = vendorBillingAddressId;
    }
    if (sameOrgShippingAddress) {
      orgShippingAddressId = orgBillingAddressId;
    }
  });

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
    toast.info("Line item added");
  }

  function removeLine(index: number) {
    if (lines.length > 1) {
      lines.splice(index, 1);
    }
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
      const total = net + tax;
      return { gross, discount, net, taxComponents: lineComps, tax, total };
    })
  );

  const aggregatedTaxComponents = $derived(
    aggregateTaxComponents(lineCalculations)
  );

  const subtotalNet = $derived(
    lineCalculations.reduce((sum, c) => sum + c.net, 0)
  );
  const totalTax = $derived(
    lineCalculations.reduce((sum, c) => sum + c.tax, 0)
  );
  const grandTotal = $derived(subtotalNet + totalTax);
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a href="/purchase" class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft class="h-3.5 w-3.5" />
          <span>Back to Purchase Register</span>
        </a>
      </div>
      <h1 class="text-3xl font-bold tracking-tight">Record Purchase Document</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Log vendor purchase bills, purchase orders, or material inward notes with preselected default addresses.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/purchase">
        <Button variant="outline" class="flex items-center gap-1.5">
          <ArrowLeft class="h-3.5 w-3.5" />
          <span>Back to Purchases</span>
        </Button>
      </a>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-4 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <form
    method="POST"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ result, update }) => {
        isSubmitting = false;
        await update();
        if (result.type === "failure" && result.data && "error" in result.data) {
          toast.error(String(result.data.error));
        } else if (result.type === "error") {
          toast.error("An unexpected error occurred while saving the bill.");
        }
      };
    }}
    class="space-y-6"
  >
    <input type="hidden" name="linesJson" value={JSON.stringify(lines)} />

    <!-- Document Header Details Card -->
    <Card.Root>
      <Card.Header class="pb-3">
        <Card.Title class="text-base font-semibold">Bill & Vendor Credentials</Card.Title>
        <Card.Description>Select document type, vendor, receiving location, and statutory parameters.</Card.Description>
      </Card.Header>
      <Card.Content class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="space-y-2">
            <Label for="docType">Document Type *</Label>
            <select
              id="docType"
              name="type"
              bind:value={docType}
              required
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm font-medium"
            >
              <option value="INVOICE">Vendor Purchase Bill / Invoice</option>
              <option value="ORDER">Purchase Order (PO)</option>
              <option value="QUOTATION">Vendor Quotation (RFQ)</option>
              <option value="RETURN">Purchase Return (Debit Note)</option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="vendorId">Vendor / Supplier *</Label>
            <Combobox
              id="vendorId"
              name="vendorId"
              options={vendorOptions}
              bind:value={selectedVendorId}
              placeholder="Select vendor..."
              searchPlaceholder="Search vendor or GSTIN..."
              class="h-10 font-medium"
            />
          </div>

          <div class="space-y-2">
            <Label for="warehouseId">Receiving Warehouse</Label>
            <Combobox
              id="warehouseId"
              name="warehouseId"
              options={warehouseOptions}
              bind:value={selectedWarehouseId}
              placeholder="Select warehouse..."
              searchPlaceholder="Search warehouse..."
              class="h-10"
            />
          </div>

          <div class="space-y-2">
            <Label for="docNumber">Vendor Bill / Ref Number *</Label>
            <Input
              id="docNumber"
              name="number"
              placeholder="e.g. INV-2024-8991"
              bind:value={docNumber}
              required
              class="h-10 font-mono text-xs"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div class="space-y-2">
            <Label for="docDate">Bill Date *</Label>
            <Input
              id="docDate"
              name="date"
              type="date"
              bind:value={docDate}
              required
              class="h-10"
            />
          </div>

          <div class="space-y-2">
            <Label for="dueDate">Payment Due Date</Label>
            <Input
              id="dueDate"
              name="dueDate"
              type="date"
              bind:value={dueDate}
              class="h-10"
            />
          </div>

          <div class="space-y-2">
            <Label for="refDoc">Original PO / Reference</Label>
            <Input
              id="refDoc"
              name="referenceDoc"
              placeholder="Internal PO or Delivery Challan"
              bind:value={referenceDoc}
              class="h-10"
            />
          </div>
        </div>

        <div class="space-y-2">
          <Label for="remarks">Notes & Payment Instructions</Label>
          <Input
            id="remarks"
            name="remarks"
            placeholder="e.g. Advance paid via RTGS; balance upon inspection"
            bind:value={remarks}
            class="h-10"
          />
        </div>

        <!-- Statutory & Inwarding Callout -->
        <div class="flex flex-wrap items-center gap-6 p-3 rounded-lg border bg-muted/20 mt-2">
          <label class="flex items-center gap-2.5 text-xs font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              name="isReverseCharge"
              bind:checked={isReverseCharge}
              class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            <span>Subject to Reverse Charge Mechanism (RCM)</span>
          </label>

          <label class="flex items-center gap-2.5 text-xs font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              name="isItcEligible"
              bind:checked={isItcEligible}
              class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            <span>Eligible for Input Tax Credit (ITC)</span>
          </label>

          {#if docType === "INVOICE"}
            <label class="flex items-center gap-2.5 text-xs font-semibold cursor-pointer select-none text-primary">
              <input
                type="checkbox"
                name="postImmediately"
                value="true"
                bind:checked={postImmediatelyFlag}
                class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
              />
              <span>Post to GL & Inward Warehouse Stock Immediately</span>
            </label>
          {/if}
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Address & Contact Person Preselection Card -->
    <Card.Root class="border-primary/20 bg-muted/10">
      <Card.Header class="pb-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <MapPin class="h-4 w-4 text-primary" />
            <Card.Title class="text-base font-semibold">Vendor Addresses & Coordinates (Default Preselected)</Card.Title>
          </div>
          <span class="text-xs text-muted-foreground">Default address & contact preselected based on partner setup</span>
        </div>
      </Card.Header>
      <Card.Content class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Vendor Billing Address -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label for="vendorBillingAddressId" class="text-xs font-semibold">
                Vendor Billing Address *
              </Label>
              {#if vendorAddresses.find((a: any) => a.id === vendorBillingAddressId)?.isDefault}
                <Badge variant="outline" class="text-[9px] px-1 py-0 bg-primary/10 text-primary border-primary/30">
                  Preselected Default
                </Badge>
              {/if}
            </div>
            <select
              id="vendorBillingAddressId"
              name="vendorBillingAddressId"
              bind:value={vendorBillingAddressId}
              required
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-xs"
            >
              {#if vendorAddresses.length === 0}
                <option value="">No addresses registered (Will use primary placeholder)</option>
              {:else}
                {#each vendorAddresses as addr}
                  <option value={addr.id}>
                    {addr.title} {addr.isDefault ? "★ (Default)" : ""} — {addr.city}, {addr.state}
                  </option>
                {/each}
              {/if}
            </select>
          </div>

          <!-- Vendor Shipping / Dispatch Address -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label for="vendorShippingAddressId" class="text-xs font-semibold">
                Vendor Dispatch / Shipping Location *
              </Label>
              <label class="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  bind:checked={sameShippingAddress}
                  class="h-3.5 w-3.5 rounded border-input text-primary"
                />
                <span>Same as billing</span>
              </label>
            </div>
            <select
              id="vendorShippingAddressId"
              name="vendorShippingAddressId"
              bind:value={vendorShippingAddressId}
              disabled={sameShippingAddress}
              required
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-xs disabled:opacity-70 disabled:bg-muted"
            >
              {#if vendorAddresses.length === 0}
                <option value="">No addresses registered</option>
              {:else}
                {#each vendorAddresses as addr}
                  <option value={addr.id}>
                    {addr.title} {addr.isDefault ? "★ (Default)" : ""} — {addr.city}, {addr.state}
                  </option>
                {/each}
              {/if}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <!-- Vendor Contact Person -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label for="contactPersonId" class="text-xs font-semibold">
                Vendor Account Executive / Contact Person
              </Label>
              {#if vendorContacts.find((c: any) => c.id === selectedContactId)?.isDefault}
                <Badge variant="outline" class="text-[9px] px-1 py-0 bg-primary/10 text-primary border-primary/30">
                  Preselected Default
                </Badge>
              {/if}
            </div>
            <select
              id="contactPersonId"
              name="contactPersonId"
              bind:value={selectedContactId}
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-xs"
            >
              {#if vendorContacts.length === 0}
                <option value="">No specific contact person linked</option>
              {:else}
                {#each vendorContacts as cont}
                  <option value={cont.id}>
                    {cont.salutation} {cont.name} ({cont.designation || "Sales Exec"}) {cont.isDefault ? "★ (Default)" : ""}
                  </option>
                {/each}
              {/if}
            </select>
          </div>

          <!-- Company Billing Address -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label for="orgBillingAddressId" class="text-xs font-semibold">
                Company Billing Address *
              </Label>
              {#if data.orgAddresses.find((a: any) => a.id === orgBillingAddressId)?.isDefault}
                <Badge variant="outline" class="text-[9px] px-1 py-0 bg-primary/10 text-primary border-primary/30">
                  Preselected Default
                </Badge>
              {/if}
            </div>
            <select
              id="orgBillingAddressId"
              name="orgBillingAddressId"
              bind:value={orgBillingAddressId}
              required
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-xs"
            >
              {#if data.orgAddresses.length === 0}
                <option value="">Corporate Headquarters (Default)</option>
              {:else}
                {#each data.orgAddresses as orgAddr}
                  <option value={orgAddr.id}>
                    {orgAddr.title} {orgAddr.isDefault ? "★ (Default)" : ""} — {orgAddr.city}, {orgAddr.state}
                  </option>
                {/each}
              {/if}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <Label for="orgShippingAddressId" class="text-xs font-semibold">
                Company Ship-To / Receiving Address *
              </Label>
              <label class="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  bind:checked={sameOrgShippingAddress}
                  class="h-3.5 w-3.5 rounded border-input text-primary"
                />
                <span>Same as company billing</span>
              </label>
            </div>
            <input type="hidden" name="orgShippingAddressId" value={orgShippingAddressId} />
            <select
              id="orgShippingAddressId"
              bind:value={orgShippingAddressId}
              disabled={sameOrgShippingAddress}
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-xs disabled:opacity-70 disabled:bg-muted"
            >
              {#if data.orgAddresses.length === 0}
                <option value="">Corporate Headquarters (Default)</option>
              {:else}
                {#each data.orgAddresses as orgAddr}
                  <option value={orgAddr.id}>
                    {orgAddr.title} {orgAddr.isDefault ? "★ (Default)" : ""} — {orgAddr.city}, {orgAddr.state}
                  </option>
                {/each}
              {/if}
            </select>
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Line Items Table Card -->
    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between pb-3">
        <div>
          <Card.Title class="text-base font-semibold">Procurement Line Items & Services</Card.Title>
          <Card.Description>Specify raw materials, goods, or expenses with purchase rates and GST codes.</Card.Description>
        </div>
        <Button type="button" variant="outline" size="sm" onclick={addLine} class="flex items-center gap-1.5 cursor-pointer">
          <Plus class="h-3.5 w-3.5" />
          <span>Add Item</span>
        </Button>
      </Card.Header>
      <Card.Content class="p-0">
        <!-- Overflow Container to prevent column overlapping -->
        <div class="overflow-x-auto border-t">
          <table class="w-full min-w-[980px] text-sm text-left">
            <thead class="bg-muted/40 text-xs font-semibold uppercase text-muted-foreground border-b">
              <tr>
                <th class="p-3 w-12 text-center">#</th>
                <th class="p-3 w-32">Kind</th>
                <th class="p-3 min-w-[280px]">Item / Service Description</th>
                <th class="p-3 w-24 text-right">Qty</th>
                <th class="p-3 w-32 text-right">Unit Price (₹)</th>
                <th class="p-3 w-24 text-right">Disc %</th>
                <th class="p-3 w-44">Tax Rate (GST)</th>
                <th class="p-3 w-32 text-right">Line Total (₹)</th>
                <th class="p-3 w-12 text-center"></th>
              </tr>
            </thead>
            <tbody class="divide-y">
              {#each lines as line, i}
                {@const calc = lineCalculations[i]}
                <tr class="hover:bg-muted/10 transition-colors">
                  <td class="p-3 text-center align-top">
                    <div class="h-9 flex items-center justify-center font-mono text-xs text-muted-foreground">
                      {i + 1}
                    </div>
                  </td>

                  <td class="p-3 align-top">
                    <select
                      bind:value={line.itemKind}
                      onchange={() => {
                        line.itemId =
                          line.itemKind === "PRODUCT"
                            ? data.products[0]?.id ?? ""
                            : data.services[0]?.id ?? "";
                      }}
                      class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs font-medium cursor-pointer"
                    >
                      <option value="PRODUCT">Product</option>
                      <option value="SERVICE">Service</option>
                    </select>
                  </td>

                  <td class="p-3 space-y-1.5 align-top">
                    {#if line.itemKind === "PRODUCT"}
                      <Combobox
                        options={productOptions}
                        bind:value={line.itemId}
                        placeholder="Select product..."
                        searchPlaceholder="Search product or SKU..."
                        class="h-9 text-xs font-medium"
                      />
                    {:else}
                      <Combobox
                        options={serviceOptions}
                        bind:value={line.itemId}
                        placeholder="Select service..."
                        searchPlaceholder="Search service or SAC..."
                        class="h-9 text-xs font-medium"
                      />
                    {/if}
                    <Input
                      placeholder="Optional batch, lot or line notes..."
                      bind:value={line.description}
                      class="h-8 text-xs"
                    />
                  </td>

                  <td class="p-3 align-top">
                    <Input
                      type="number"
                      min="1"
                      bind:value={line.quantity}
                      class="h-9 text-right font-mono text-xs"
                    />
                  </td>

                  <td class="p-3 align-top">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      bind:value={line.price}
                      class="h-9 text-right font-mono text-xs"
                    />
                  </td>

                  <td class="p-3 align-top">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      bind:value={line.discountPercent}
                      class="h-9 text-right font-mono text-xs"
                    />
                  </td>

                  <td class="p-3 align-top">
                    <select
                      bind:value={line.taxId}
                      class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs cursor-pointer"
                    >
                      <option value="">Exempt (0%)</option>
                      {#each data.taxes as t}
                        <option value={t.id}>
                          {t.name} ({(t.rateBps / 100).toFixed(1)}%)
                        </option>
                      {/each}
                    </select>
                  </td>

                  <td class="p-3 text-right align-top">
                    <div class="h-9 flex items-center justify-end font-mono text-xs font-bold text-primary">
                      {formatCurrency(calc.total)}
                    </div>
                  </td>

                  <td class="p-3 text-center align-top">
                    <div class="h-9 flex items-center justify-center">
                      {#if lines.length > 1}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          class="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          onclick={() => removeLine(i)}
                          title="Remove line"
                        >
                          <Trash2 class="h-3.5 w-3.5" />
                        </Button>
                      {/if}
                    </div>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Totals Summary & Submit Card -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 pt-4 border-t">
      <div class="space-y-1 text-sm text-muted-foreground">
        <div>Total line items: <span class="font-medium text-foreground">{lines.length}</span></div>
        <div class="text-xs">GST ITC is calculated in accordance with statutory rules.</div>
      </div>

      <div class="w-full sm:w-80 space-y-2 p-4 rounded-lg border bg-card shadow-xs">
        <div class="flex justify-between text-sm">
          <span class="text-muted-foreground">Taxable Net Amount:</span>
          <span class="font-mono font-medium">{formatCurrency(subtotalNet)}</span>
        </div>
        {#if aggregatedTaxComponents.length > 0}
          {#each aggregatedTaxComponents as comp}
            <div class="flex justify-between text-sm">
              <span class="text-muted-foreground">{comp.name} ({(comp.rateBps / 100).toFixed(1)}%):</span>
              <span class="font-mono font-medium">{formatCurrency(comp.amount)}</span>
            </div>
          {/each}
        {:else}
          <div class="flex justify-between text-sm">
            <span class="text-muted-foreground">Total Input GST:</span>
            <span class="font-mono font-medium">{formatCurrency(totalTax)}</span>
          </div>
        {/if}
        <div class="flex justify-between text-base font-bold pt-2 border-t">
          <span>Grand Total:</span>
          <span class="font-mono text-primary text-xl">{formatCurrency(grandTotal)}</span>
        </div>

        <div class="pt-3 flex gap-3">
          <a href="/purchase" class="w-1/2">
            <Button type="button" variant="outline" class="w-full">
              Cancel
            </Button>
          </a>
          <Button type="submit" class="w-1/2 flex items-center justify-center gap-1.5" disabled={isSubmitting}>
            <Check class="h-4 w-4" />
            <span>{isSubmitting ? "Saving..." : "Record Bill"}</span>
          </Button>
        </div>
      </div>
    </div>
  </form>
</div>
