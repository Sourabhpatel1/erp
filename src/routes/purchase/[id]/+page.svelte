<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { Input } from "$lib/components/ui/input";
  import { Printer, Pencil, Ban } from "@lucide/svelte";
  import {
    computeLineTaxComponents,
    aggregateTaxComponents,
    type TaxComponentInfo,
  } from "$lib/utils/tax-breakdown";

  let { data, form } = $props();

  let isSubmitting = $state(false);
  let showVoidForm = $state(false);
  let voidReason = $state("");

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

  const componentsByTaxId = $derived.by(() => {
    const map = new Map<string, TaxComponentInfo[]>();
    for (const c of data.taxComponents ?? []) {
      const list = map.get(c.taxId) ?? [];
      list.push(c);
      map.set(c.taxId, list);
    }
    return map;
  });

  // Calculate row amounts with individual tax components
  const computedLines = $derived(
    data.lines.map((l: any) => {
      const gross = l.price * l.quantity;
      const net = gross - (l.discountAmount || 0);
      const taxRate = l.taxRateBps || 0;
      const lineComps = computeLineTaxComponents(
        net,
        taxRate,
        l.taxId ? componentsByTaxId.get(l.taxId) : undefined,
        data.isInterState
      );
      const taxAmt =
        lineComps.length > 0
          ? lineComps.reduce((sum, c) => sum + c.amount, 0)
          : Math.round((net * taxRate) / 10000);
      const total = net + taxAmt;
      return {
        ...l,
        gross,
        net,
        taxComponents: lineComps,
        taxAmt,
        total,
      };
    })
  );

  const aggregatedTaxComponents = $derived(
    aggregateTaxComponents(computedLines)
  );

  const subtotalNet = $derived(
    computedLines.reduce((sum: number, l: any) => sum + l.net, 0)
  );

  const totalTax = $derived(
    computedLines.reduce((sum: number, l: any) => sum + l.taxAmt, 0)
  );

  const grandTotal = $derived(subtotalNet + totalTax);
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <!-- Actions Bar (Hidden on print) -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
    <div class="flex items-center gap-3">
      <a href="/purchase" class="text-sm text-muted-foreground hover:underline">
        &larr; Back to Purchase Register
      </a>
      <span class="text-muted-foreground">|</span>
      <Badge variant="outline" class="font-mono text-xs">
        {data.doc.type}
      </Badge>
      {#if data.doc.status === "POSTED"}
        <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400">
          POSTED
        </Badge>
      {:else if data.doc.status === "VOID" || data.doc.status === "CANCELLED"}
        <Badge variant="destructive">{data.doc.status}</Badge>
      {:else}
        <Badge variant="secondary">{data.doc.status}</Badge>
      {/if}
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <a href="/purchase/{data.doc.id}/print">
        <Button variant="outline" class="flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-4 w-4" />
          <span>Print / PDF</span>
        </Button>
      </a>

      {#if data.doc.status === "DRAFT"}
        <a href="/purchase/{data.doc.id}/edit">
          <Button variant="outline" class="flex items-center gap-1.5 cursor-pointer">
            <Pencil class="h-4 w-4" />
            <span>Edit Draft</span>
          </Button>
        </a>
      {/if}

      {#if data.doc.type === "INVOICE" && data.doc.status === "DRAFT"}
        <form
          method="POST"
          action="?/postInvoice"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
            };
          }}
        >
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Posting..." : "Confirm & Post GL Voucher"}
          </Button>
        </form>
      {/if}

      {#if data.doc.status !== "VOID" && data.doc.status !== "CANCELLED"}
        <Button
          variant="destructive"
          onclick={() => (showVoidForm = !showVoidForm)}
          class="flex items-center gap-1.5 cursor-pointer"
        >
          <Ban class="h-4 w-4" />
          <span>{data.doc.status === "DRAFT" ? "Cancel Draft" : "Void Document"}</span>
        </Button>
      {/if}

      {#if data.doc.journalId}
        <a href="/accounting/journals/{data.doc.journalId}">
          <Button variant="outline" class="text-primary font-mono text-xs">
            View Voucher #{data.doc.journalNumber}
          </Button>
        </a>
      {/if}
    </div>
  </div>

  {#if showVoidForm && data.doc.status !== "VOID" && data.doc.status !== "CANCELLED"}
    <form
      method="POST"
      action="?/cancelOrVoid"
      use:enhance={() => {
        isSubmitting = true;
        return async ({ update }) => {
          isSubmitting = false;
          showVoidForm = false;
          await update();
        };
      }}
      class="rounded-md border border-destructive/30 bg-destructive/5 p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-3 print:hidden"
    >
      <div class="flex-1 space-y-1">
        <label for="voidReason" class="text-xs font-semibold text-destructive">
          {data.doc.status === "DRAFT"
            ? "Reason for cancelling this draft document"
            : "Reason for voiding (reverses GL journal & inward inventory stock)"}
        </label>
        <Input
          id="voidReason"
          name="reason"
          bind:value={voidReason}
          placeholder="e.g. Duplicate entry / Cancelled with vendor"
        />
      </div>
      <div class="flex gap-2">
        <Button type="button" variant="outline" onclick={() => (showVoidForm = false)}>
          Keep Document
        </Button>
        <Button type="submit" variant="destructive" disabled={isSubmitting}>
          {isSubmitting ? "Processing..." : data.doc.status === "DRAFT" ? "Confirm Cancel" : "Confirm Void"}
        </Button>
      </div>
    </form>
  {/if}

  {#if data.doc.status === "VOID" || data.doc.status === "CANCELLED"}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20 print:hidden">
      This document has been marked <strong>{data.doc.status}</strong>{data.doc.voidReason ? `: ${data.doc.voidReason}` : "."}
    </div>
  {/if}

  <!-- Messages -->
  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20 print:hidden">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20 print:hidden">
      {form.message || "Purchase invoice posted to General Ledger and stock inward recorded."}
    </div>
  {/if}

  <!-- Document Card / Printable Invoice -->
  <Card.Root class="p-8 border shadow-sm print:shadow-none print:border-none">
    <!-- Header -->
    <div class="flex justify-between items-start border-b pb-6">
      <div>
        <h2 class="text-2xl font-bold tracking-tight text-primary">
          {data.organization.name}
        </h2>
        <div class="text-xs text-muted-foreground mt-2 space-y-0.5">
          {#if data.organization.gstin}
            <p><strong>GSTIN:</strong> {data.organization.gstin}</p>
          {/if}
          {#if data.orgBillingAddress}
            <p class="max-w-md">
              <strong>Office:</strong> {data.orgBillingAddress.title} — {data.orgBillingAddress.address}, {data.orgBillingAddress.city}, {data.orgBillingAddress.state} - {data.orgBillingAddress.postalCode}
            </p>
          {/if}
          {#if data.organization.emailAddress}
            <p><strong>Email:</strong> {data.organization.emailAddress}</p>
          {/if}
          {#if data.organization.contactNumber}
            <p><strong>Phone:</strong> {data.organization.contactNumber}</p>
          {/if}
        </div>
      </div>

      <div class="text-right">
        <h1 class="text-2xl font-bold uppercase tracking-wider text-muted-foreground">
          {data.doc.type === "INVOICE" ? "Purchase Bill" : data.doc.type === "ORDER" ? "Purchase Order" : "Quotation"}
        </h1>
        <p class="text-base font-mono font-bold mt-1">{data.doc.number}</p>
        <div class="text-xs text-muted-foreground mt-2 space-y-0.5">
          <p><strong>Date:</strong> {formatDate(data.doc.date)}</p>
          {#if data.doc.dueDate}
            <p><strong>Due Date:</strong> {formatDate(data.doc.dueDate)}</p>
          {/if}
          {#if data.doc.warehouseName}
            <p><strong>Receiving Warehouse:</strong> {data.doc.warehouseName}</p>
          {/if}
        </div>
      </div>
    </div>

    <!-- Vendor & Organization Addresses -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 py-6 border-b text-sm">
      <div>
        <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          Vendor / Supplier (Bill From)
        </h3>
        <p class="font-bold text-base">{data.doc.vendorName}</p>
        <div class="text-xs text-muted-foreground space-y-0.5 mt-1">
          {#if data.doc.vendorGstin}
            <p><strong>GSTIN:</strong> <span class="font-mono">{data.doc.vendorGstin}</span></p>
          {/if}
          {#if data.doc.vendorCode}
            <p><strong>Code:</strong> {data.doc.vendorCode}</p>
          {/if}
          {#if data.vendorBillingAddress}
            <p class="font-medium text-foreground pt-1">{data.vendorBillingAddress.title}</p>
            <p>{data.vendorBillingAddress.address}</p>
            <p>{data.vendorBillingAddress.city}, {data.vendorBillingAddress.district}, {data.vendorBillingAddress.state} - {data.vendorBillingAddress.postalCode}</p>
            {#if data.vendorBillingAddress.contactNumber}
              <p>Tel: {data.vendorBillingAddress.contactNumber}</p>
            {/if}
          {/if}
          {#if data.vendorShippingAddress && data.vendorShippingAddress.id !== data.vendorBillingAddress?.id}
            <p class="font-medium text-foreground pt-1.5">Dispatched From:</p>
            <p>{data.vendorShippingAddress.title} — {data.vendorShippingAddress.address}, {data.vendorShippingAddress.city}, {data.vendorShippingAddress.state} - {data.vendorShippingAddress.postalCode}</p>
          {/if}
        </div>
      </div>

      <div>
        <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          Bill To & Ship To (Organization)
        </h3>
        <p class="font-bold text-base">{data.organization.name}</p>
        <div class="text-xs text-muted-foreground space-y-0.5 mt-1">
          {#if data.orgBillingAddress}
            <p class="font-medium text-foreground">Bill To: {data.orgBillingAddress.title}</p>
            <p>{data.orgBillingAddress.address}, {data.orgBillingAddress.city}, {data.orgBillingAddress.state} - {data.orgBillingAddress.postalCode}</p>
          {/if}
          {#if data.orgShippingAddress}
            <p class="font-medium text-foreground pt-1.5">Ship To (Receiving): {data.orgShippingAddress.title}</p>
            <p>{data.orgShippingAddress.address}, {data.orgShippingAddress.city}, {data.orgShippingAddress.state} - {data.orgShippingAddress.postalCode}</p>
          {/if}
        </div>
      </div>

      <div>
        <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          Reference & Statutory Details
        </h3>
        <div class="text-xs text-muted-foreground space-y-1">
          <p><strong>Supply Type:</strong> {data.isInterState ? "Inter-State (IGST)" : "Intra-State (CGST + SGST)"}</p>
          <p><strong>Reverse Charge (RCM):</strong> {data.doc.isReverseCharge ? "Yes" : "No"}</p>
          <p><strong>ITC Eligible:</strong> {data.doc.isItcEligible ? "Yes" : "No"}</p>
          {#if data.doc.referenceNum}
            <p><strong>Supplier Ref / Bill #:</strong> {data.doc.referenceNum}</p>
          {/if}
          {#if data.doc.postedAt}
            <p><strong>Posted to GL:</strong> {formatDate(data.doc.postedAt)}</p>
          {/if}
        </div>
      </div>
    </div>

    <!-- Line items table -->
    <div class="py-6">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head class="w-10">#</Table.Head>
            <Table.Head>Item / Description</Table.Head>
            <Table.Head class="text-right">Qty</Table.Head>
            <Table.Head class="text-right">Unit Price</Table.Head>
            <Table.Head class="text-right">Taxable Amt</Table.Head>
            <Table.Head class="text-right">Tax Rate</Table.Head>
            <Table.Head class="text-right">Tax Amt</Table.Head>
            <Table.Head class="text-right">Total (₹)</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each computedLines as line, i}
            <Table.Row>
              <Table.Cell class="font-mono text-xs">{i + 1}</Table.Cell>
              <Table.Cell>
                <div class="font-medium text-sm">
                  {line.productName || line.serviceName || "Service / Direct Expense"}
                </div>
                {#if line.productSku || line.serviceSac}
                  <span class="text-xs font-mono text-muted-foreground">
                    Code: {line.productSku || line.serviceSac}
                  </span>
                {/if}
                {#if line.description}
                  <p class="text-xs text-muted-foreground mt-0.5">{line.description}</p>
                {/if}
              </Table.Cell>
              <Table.Cell class="text-right font-mono">
                {line.quantity} {line.unitAbbr || ""}
              </Table.Cell>
              <Table.Cell class="text-right font-mono">
                {formatCurrency(line.price)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono">
                {formatCurrency(line.net)}
              </Table.Cell>
              <Table.Cell class="text-right text-xs">
                {#if line.taxComponents.length > 1}
                  <div class="space-y-0.5">
                    {#each line.taxComponents as comp}
                      <div class="text-[11px] text-muted-foreground whitespace-nowrap">
                        {comp.name} ({(comp.rateBps / 100).toFixed(1)}%)
                      </div>
                    {/each}
                  </div>
                {:else}
                  {line.taxRateBps ? `${(line.taxRateBps / 100).toFixed(1)}%` : "0%"}
                {/if}
              </Table.Cell>
              <Table.Cell class="text-right font-mono">
                {#if line.taxComponents.length > 1}
                  <div class="space-y-0.5">
                    {#each line.taxComponents as comp}
                      <div class="text-[11px] text-muted-foreground">
                        {formatCurrency(comp.amount)}
                      </div>
                    {/each}
                    <div class="text-xs font-semibold border-t pt-0.5">
                      {formatCurrency(line.taxAmt)}
                    </div>
                  </div>
                {:else}
                  {formatCurrency(line.taxAmt)}
                {/if}
              </Table.Cell>
              <Table.Cell class="text-right font-mono font-semibold">
                {formatCurrency(line.total)}
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </div>

    <!-- Totals & Notes -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t">
      <div>
        {#if data.doc.remarks}
          <div class="text-xs text-muted-foreground space-y-1">
            <h4 class="font-semibold text-foreground">Remarks / Terms:</h4>
            <p class="whitespace-pre-wrap">{data.doc.remarks}</p>
          </div>
        {/if}
      </div>

      <div class="space-y-2 text-sm">
        <div class="flex justify-between py-1 border-b text-muted-foreground">
          <span>Taxable Subtotal:</span>
          <span class="font-mono font-medium text-foreground">{formatCurrency(subtotalNet)}</span>
        </div>
        {#if aggregatedTaxComponents.length > 0}
          {#each aggregatedTaxComponents as comp}
            <div class="flex justify-between py-1 border-b text-muted-foreground">
              <span>{comp.name} ({(comp.rateBps / 100).toFixed(1)}%):</span>
              <span class="font-mono font-medium text-foreground">{formatCurrency(comp.amount)}</span>
            </div>
          {/each}
        {:else}
          <div class="flex justify-between py-1 border-b text-muted-foreground">
            <span>Total Tax:</span>
            <span class="font-mono font-medium text-foreground">{formatCurrency(totalTax)}</span>
          </div>
        {/if}
        <div class="flex justify-between py-2 text-base font-bold">
          <span>Grand Total:</span>
          <span class="font-mono text-primary text-lg">{formatCurrency(grandTotal)}</span>
        </div>
      </div>
    </div>
  </Card.Root>
</div>
