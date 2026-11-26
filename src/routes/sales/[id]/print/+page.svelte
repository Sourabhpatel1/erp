<script lang="ts">
  import PrintContainer from "$lib/components/print/PrintContainer.svelte";
  import PrintLetterhead from "$lib/components/print/PrintLetterhead.svelte";
  import {
    computeLineTaxComponents,
    aggregateTaxComponents,
    type TaxComponentInfo,
  } from "$lib/utils/tax-breakdown";

  let { data } = $props();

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

  const docTitle = $derived.by(() => {
    switch (data.doc.type) {
      case "INVOICE":
        return "TAX INVOICE";
      case "ORDER":
        return "SALES ORDER";
      case "QUOTATION":
        return "PROFORMA QUOTATION";
      case "RETURN":
        return "CREDIT NOTE";
      default:
        return "SALES DOCUMENT";
    }
  });
</script>

<PrintContainer
  title={docTitle}
  docNumber={data.doc.number}
  backHref="/sales/{data.doc.id}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title={docTitle}
    subtitle="ORIGINAL FOR RECIPIENT"
    docDetails={[
      { label: "Invoice / Document #", value: data.doc.number },
      { label: "Date of Issue", value: formatDate(data.doc.date) },
      { label: "Payment Due Date", value: formatDate(data.doc.dueDate) },
      { label: "Cust Ref / PO #", value: data.doc.referenceNum || "N/A" },
    ]}
  />

  <!-- Parties & Addresses Grid (Billed To vs Shipped To) -->
  <div class="mt-3 grid grid-cols-2 gap-3 text-xs">
    <!-- Billed To -->
    <div class="p-2.5 border border-black rounded-xs">
      <div class="font-bold text-gray-500 uppercase tracking-wide text-[10px] pb-1 border-b border-gray-300">
        Billed To (Customer Details)
      </div>
      <div class="mt-1.5 space-y-0.5">
        <div class="font-bold text-black text-sm">{data.customer.name}</div>
        {#if data.customer.gstin}
          <div class="font-mono font-bold text-black text-[11px]">GSTIN: {data.customer.gstin}</div>
        {:else}
          <div class="text-[10px] text-gray-600">Unregistered Business Partner</div>
        {/if}
        {#if data.customer.billingAddress}
          <div class="text-gray-700 text-[11px] mt-1">
            {data.customer.billingAddress.address}, {data.customer.billingAddress.city}, {data.customer.billingAddress.state} - {data.customer.billingAddress.postalCode}
          </div>
          {#if data.customer.billingAddress.contactNumber}
            <div class="text-[10px] text-gray-600">Tel: {data.customer.billingAddress.contactNumber}</div>
          {/if}
        {/if}
      </div>
    </div>

    <!-- Shipped To -->
    <div class="p-2.5 border border-black rounded-xs">
      <div class="font-bold text-gray-500 uppercase tracking-wide text-[10px] pb-1 border-b border-gray-300">
        Shipped / Consigned To (Delivery Address)
      </div>
      <div class="mt-1.5 space-y-0.5">
        <div class="font-bold text-black text-sm">{data.customer.name}</div>
        {#if data.customer.shippingAddress}
          <div class="text-gray-700 text-[11px] mt-1">
            {data.customer.shippingAddress.address}, {data.customer.shippingAddress.city}, {data.customer.shippingAddress.state} - {data.customer.shippingAddress.postalCode}
          </div>
          <div class="text-[10px] text-gray-600 font-mono">
            State Code: {data.customer.shippingAddress.state}
          </div>
        {:else}
          <div class="text-gray-600 italic">Same as Billing Address</div>
        {/if}
        {#if data.org.shippingAddress && data.org.shippingAddress.id !== data.org.billingAddress?.id}
          <div class="text-[10px] text-gray-700 mt-1">
            Dispatched From: <span class="font-semibold">{data.org.shippingAddress.title}</span> — {data.org.shippingAddress.address}, {data.org.shippingAddress.city}, {data.org.shippingAddress.state} - {data.org.shippingAddress.postalCode}
          </div>
        {/if}
        {#if data.doc.warehouseName}
          <div class="text-[10px] text-gray-700 mt-1">
            Dispatched From Warehouse: <span class="font-bold">{data.doc.warehouseName}</span>
          </div>
        {/if}
      </div>
    </div>
  </div>

  <!-- Tabular Line Items Table -->
  <div class="mt-3 border border-black rounded-xs">
    <table class="w-full text-left text-[10px] border-collapse">
      <thead>
        <tr class="bg-gray-100 border-b border-black text-[9px] font-bold uppercase">
          <th class="px-1.5 py-1.5 w-6 text-center border-r border-gray-300">#</th>
          <th class="px-1.5 py-1.5 w-[26%] border-r border-gray-300">Description of Goods / Services</th>
          <th class="px-1.5 py-1.5 border-r border-gray-300 whitespace-nowrap">HSN/SAC</th>
          <th class="px-1.5 py-1.5 text-right border-r border-gray-300 whitespace-nowrap">Qty</th>
          <th class="px-1.5 py-1.5 text-right border-r border-gray-300 whitespace-nowrap">Rate (₹)</th>
          <th class="px-1.5 py-1.5 text-right border-r border-gray-300 whitespace-nowrap">Disc (₹)</th>
          <th class="px-1.5 py-1.5 text-right border-r border-gray-300 whitespace-nowrap">Taxable (₹)</th>
          <th class="px-1.5 py-1.5 text-right border-r border-gray-300 whitespace-nowrap">GST %</th>
          <th class="px-1.5 py-1.5 text-right border-r border-gray-300 whitespace-nowrap">Tax (₹)</th>
          <th class="px-1.5 py-1.5 text-right whitespace-nowrap">Total (₹)</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-gray-300">
        {#each computedLines as line, index}
          <tr>
            <td class="px-1.5 py-1.5 text-center text-gray-500 font-mono border-r border-gray-300">{index + 1}</td>
            <td class="px-1.5 py-1.5 border-r border-gray-300">
              <div class="font-bold text-black">{line.productName || line.serviceName}</div>
              {#if line.productSku}
                <div class="text-[9px] text-gray-500 font-mono">SKU: {line.productSku}</div>
              {/if}
              {#if line.description}
                <div class="text-[9px] text-gray-700 italic">{line.description}</div>
              {/if}
            </td>
            <td class="px-1.5 py-1.5 font-mono text-[9px] text-gray-700 border-r border-gray-300 whitespace-nowrap">{line.hsnOrSacCode || line.serviceSac || "—"}</td>
            <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">{line.quantity} {line.unitAbbr || ""}</td>
            <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">{formatCurrency(line.price)}</td>
            <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">{line.discountAmount ? formatCurrency(line.discountAmount) : "—"}</td>
            <td class="px-1.5 py-1.5 text-right font-mono font-medium border-r border-gray-300 whitespace-nowrap">{formatCurrency(line.net)}</td>
            <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">
              {#if line.taxComponents.length > 1}
                {#each line.taxComponents as comp}
                  <div class="text-[9px] text-gray-600 leading-tight whitespace-nowrap">
                    {comp.componentType} {(comp.rateBps / 100).toFixed(1)}%
                  </div>
                {/each}
              {:else}
                {((line.taxRateBps || 0) / 100).toFixed(1)}%
              {/if}
            </td>
            <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">
              {#if line.taxComponents.length > 1}
                {#each line.taxComponents as comp}
                  <div class="text-[9px] text-gray-600 leading-tight whitespace-nowrap">
                    {formatCurrency(comp.amount)}
                  </div>
                {/each}
              {:else}
                {formatCurrency(line.taxAmt)}
              {/if}
            </td>
            <td class="px-1.5 py-1.5 text-right font-mono font-bold text-black whitespace-nowrap">{formatCurrency(line.total)}</td>
          </tr>
        {/each}
        <tr class="border-t-2 border-black bg-gray-100 font-bold text-[10px]">
          <td colspan="6" class="px-1.5 py-1.5 text-right uppercase tracking-wider border-r border-gray-300">
            Total Taxable & Taxes
          </td>
          <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">
            {formatCurrency(subtotalNet)}
          </td>
          <td class="border-r border-gray-300"></td>
          <td class="px-1.5 py-1.5 text-right font-mono border-r border-gray-300 whitespace-nowrap">
            {formatCurrency(totalTax)}
          </td>
          <td class="px-1.5 py-1.5 text-right font-mono text-xs font-black whitespace-nowrap">
            {formatCurrency(grandTotal)}
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Summary & Statutory Tax Breakdown -->
  <div class="mt-3 grid grid-cols-2 gap-3 text-xs">
    <!-- Terms & Reverse Charge Notification -->
    <div class="p-3 border border-gray-300 rounded-xs space-y-2 bg-gray-50/50">
      <div class="font-bold uppercase tracking-wider text-[10px] text-gray-600">Declaration & Terms:</div>
      <div class="text-[11px] text-gray-700">
        {#if data.doc.remarks}
          <div>{data.doc.remarks}</div>
        {:else}
          <div>Goods once sold will not be taken back. Interest @ 18% p.a. applicable on overdue invoices.</div>
        {/if}
      </div>
      <div class="pt-1 text-[10px] text-gray-600">
        <span>Reverse Charge: </span>
        <span class="font-bold">{data.doc.isReverseCharge ? "YES (Recipient Liable to pay GST)" : "NO"}</span>
      </div>
    </div>

    <!-- Final Numerical Totals -->
    <div class="p-3 border border-black bg-gray-100 rounded-xs space-y-1.5 font-mono">
      <div class="flex justify-between text-xs">
        <span class="text-gray-700">Taxable Net Amount:</span>
        <span class="font-bold">{formatCurrency(subtotalNet)}</span>
      </div>
      {#if aggregatedTaxComponents.length > 0}
        {#each aggregatedTaxComponents as comp}
          <div class="flex justify-between text-xs">
            <span class="text-gray-700">{comp.name} ({(comp.rateBps / 100).toFixed(1)}%):</span>
            <span class="font-bold">{formatCurrency(comp.amount)}</span>
          </div>
        {/each}
      {:else}
        <div class="flex justify-between text-xs">
          <span class="text-gray-700">Total GST (Output Tax):</span>
          <span class="font-bold">{formatCurrency(totalTax)}</span>
        </div>
      {/if}
      <div class="flex justify-between text-sm font-black border-t-2 border-black pt-1.5 text-black">
        <span class="uppercase">Total Amount Payable:</span>
        <span>{formatCurrency(grandTotal)}</span>
      </div>
    </div>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Customer's Acceptance & Seal</span>
      <span class="text-[10px] text-gray-500">Authorized Receiver Signature</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">For {data.org.name}</span>
      <span class="text-[10px] text-gray-500">Authorized Signatory</span>
    </div>
  </div>
</PrintContainer>
