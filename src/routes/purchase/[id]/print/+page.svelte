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
        return "PURCHASE BILL / INVOICE";
      case "ORDER":
        return "PURCHASE ORDER (PO)";
      case "QUOTATION":
        return "REQUEST FOR QUOTATION (RFQ)";
      case "RETURN":
        return "PURCHASE DEBIT NOTE";
      default:
        return "PURCHASE DOCUMENT";
    }
  });
</script>

<PrintContainer
  title={docTitle}
  docNumber={data.doc.number}
  backHref="/purchase/{data.doc.id}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title={docTitle}
    subtitle="OFFICIAL PROCUREMENT VOUCHER"
    docDetails={[
      { label: "Document / Ref #", value: data.doc.number },
      { label: "Document Date", value: formatDate(data.doc.date) },
      { label: "Payment Due Date", value: formatDate(data.doc.dueDate) },
      { label: "Vendor Ref / PO", value: data.doc.referenceDoc || "N/A" },
    ]}
  />

  <!-- Parties & Coordinates (Vendor / Supplier vs Receiving / Delivery Site) -->
  <div class="mt-3 grid grid-cols-2 gap-3 text-xs">
    <!-- Vendor Credentials -->
    <div class="p-2.5 border border-black rounded-xs">
      <div class="font-bold text-gray-500 uppercase tracking-wide text-[10px] pb-1 border-b border-gray-300">
        Vendor / Supplier Credentials
      </div>
      <div class="mt-1.5 space-y-0.5">
        <div class="font-bold text-black text-sm">{data.vendor.name}</div>
        {#if data.vendor.gstin}
          <div class="font-mono font-bold text-black text-[11px]">GSTIN: {data.vendor.gstin}</div>
        {:else}
          <div class="text-[10px] text-gray-600">Unregistered Vendor</div>
        {/if}
        {#if data.vendor.billingAddress}
          <div class="text-gray-700 text-[11px] mt-1">
            <span class="font-semibold text-black">{data.vendor.billingAddress.title}:</span>
            {data.vendor.billingAddress.address}, {data.vendor.billingAddress.city}, {data.vendor.billingAddress.state} - {data.vendor.billingAddress.postalCode}
          </div>
          {#if data.vendor.billingAddress.contactNumber}
            <div class="text-[10px] text-gray-600">Tel: {data.vendor.billingAddress.contactNumber}</div>
          {/if}
        {/if}
        {#if data.vendor.shippingAddress && data.vendor.shippingAddress.id !== data.vendor.billingAddress?.id}
          <div class="text-gray-700 text-[10px] mt-1">
            <span class="font-semibold text-black">Dispatched From:</span>
            {data.vendor.shippingAddress.title} — {data.vendor.shippingAddress.address}, {data.vendor.shippingAddress.city}, {data.vendor.shippingAddress.state} - {data.vendor.shippingAddress.postalCode}
          </div>
        {/if}
      </div>
    </div>

    <!-- Receiving / Delivery Destination (Org Bill To & Ship To) -->
    <div class="p-2.5 border border-black rounded-xs">
      <div class="font-bold text-gray-500 uppercase tracking-wide text-[10px] pb-1 border-b border-gray-300">
        Bill To & Ship To (Organization)
      </div>
      <div class="mt-1.5 space-y-0.5">
        <div class="font-bold text-black text-sm">{data.org.name}</div>
        {#if data.org.billingAddress}
          <div class="text-gray-700 text-[11px] mt-1">
            <span class="font-semibold text-black">Bill To:</span>
            {data.org.billingAddress.title} — {data.org.billingAddress.address}, {data.org.billingAddress.city}, {data.org.billingAddress.state} - {data.org.billingAddress.postalCode}
          </div>
        {/if}
        {#if data.org.shippingAddress}
          <div class="text-gray-700 text-[11px] mt-0.5">
            <span class="font-semibold text-black">Ship To:</span>
            {data.org.shippingAddress.title} — {data.org.shippingAddress.address}, {data.org.shippingAddress.city}, {data.org.shippingAddress.state} - {data.org.shippingAddress.postalCode}
          </div>
        {:else if data.org.address}
          <div class="text-gray-700 text-[11px] mt-1">
            {data.org.address}
          </div>
        {/if}
        {#if data.doc.warehouseName}
          <div class="text-[11px] text-black font-semibold mt-1">
            Designated Warehouse: <span class="font-bold">{data.doc.warehouseName}</span>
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
          <th class="px-1.5 py-1.5 w-[26%] border-r border-gray-300">Description of Materials / Supplies</th>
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
            Grand Totals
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

  <!-- Statutory & Tax Credit Attributes -->
  <div class="mt-3 grid grid-cols-2 gap-3 text-xs">
    <!-- Statutory Declarations -->
    <div class="p-3 border border-gray-300 rounded-xs space-y-2 bg-gray-50/50">
      <div class="font-bold uppercase tracking-wider text-[10px] text-gray-600">Statutory Tax Parameters:</div>
      <div class="text-[11px] space-y-1">
        <div>Reverse Charge Mechanism (RCM): <span class="font-bold">{data.doc.isReverseCharge ? "YES" : "NO"}</span></div>
        <div>Input Tax Credit (ITC) Claimable: <span class="font-bold text-green-700">{data.doc.isItcEligible ? "ELIGIBLE" : "INELIGIBLE"}</span></div>
        {#if data.doc.remarks}
          <div class="pt-1 text-gray-700 italic">{data.doc.remarks}</div>
        {/if}
      </div>
    </div>

    <!-- Final Numerical Totals -->
    <div class="p-3 border border-black bg-gray-100 rounded-xs space-y-1.5 font-mono">
      <div class="flex justify-between text-xs">
        <span class="text-gray-700">Taxable Net Procurement:</span>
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
          <span class="text-gray-700">Total Inward GST:</span>
          <span class="font-bold">{formatCurrency(totalTax)}</span>
        </div>
      {/if}
      <div class="flex justify-between text-sm font-black border-t-2 border-black pt-1.5 text-black">
        <span class="uppercase">Net Payable Amount:</span>
        <span>{formatCurrency(grandTotal)}</span>
      </div>
    </div>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Warehouse Store Keeper / Inspector</span>
      <span class="text-[10px] text-gray-500">Material Inward Receipt</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Purchasing Manager / Approver</span>
      <span class="text-[10px] text-gray-500">For {data.org.name}</span>
    </div>
  </div>
</PrintContainer>
