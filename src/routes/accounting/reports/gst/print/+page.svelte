<script lang="ts">
  import PrintContainer from "$lib/components/print/PrintContainer.svelte";
  import PrintLetterhead from "$lib/components/print/PrintLetterhead.svelte";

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
</script>

<PrintContainer
  title="GST STATUTORY SUMMARY"
  backHref="/accounting/reports/gst?from={data.period.from}&to={data.period.to}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title="GST RETURN SUMMARY"
    subtitle="GSTR-3B & GSTR-1 COMPLIANCE"
    docDetails={[
      { label: "Tax Filing Period", value: `${formatDate(data.period.from)} to ${formatDate(data.period.to)}` },
      { label: "GSTIN", value: data.org.gstin || "NOT REGISTERED" },
      { label: "Net Tax Payable", value: formatCurrency(data.gstr3b.netPayable.total) },
      { label: "Print Date", value: formatDate(new Date()) },
    ]}
  />

  <!-- Section 1: GSTR-3B Summary Table -->
  <div class="mt-4">
    <div class="bg-gray-100 p-2 border border-black font-bold uppercase text-xs">
      1. GSTR-3B Tax Computation (Outward Liability vs Inward ITC)
    </div>
    <div class="border-x border-b border-black rounded-b-xs overflow-hidden">
      <table class="w-full text-left text-xs border-collapse">
        <thead>
          <tr class="bg-gray-50 border-b border-gray-300 text-[10px] uppercase font-bold text-gray-600">
            <th class="p-2 border-r border-gray-300">Nature of Supplies / Tax Head</th>
            <th class="p-2 w-28 text-right border-r border-gray-300">Taxable (₹)</th>
            <th class="p-2 w-24 text-right border-r border-gray-300">CGST (₹)</th>
            <th class="p-2 w-24 text-right border-r border-gray-300">SGST (₹)</th>
            <th class="p-2 w-24 text-right border-r border-gray-300">IGST (₹)</th>
            <th class="p-2 w-28 text-right">Total Tax (₹)</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr>
            <td class="p-2 font-semibold text-black border-r border-gray-300">
              3.1 (a) Outward Taxable Supplies (Output Tax Liability)
            </td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.outward.taxable)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.outward.cgst)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.outward.sgst)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.outward.igst)}</td>
            <td class="p-2 text-right font-mono font-bold">{formatCurrency(data.gstr3b.outward.totalTax)}</td>
          </tr>
          <tr>
            <td class="p-2 font-semibold text-black border-r border-gray-300">
              4. (A) Eligible Input Tax Credit (ITC Available on Inward Supplies)
            </td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.itc.taxable)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.itc.cgst)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.itc.sgst)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.itc.igst)}</td>
            <td class="p-2 text-right font-mono font-bold text-green-800">{formatCurrency(data.gstr3b.itc.totalItc)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="border-t-2 border-black bg-gray-100 font-bold text-xs">
            <td class="p-2 uppercase tracking-wider border-r border-gray-300">
              5. Net GST Payable in Cash (Liability minus ITC)
            </td>
            <td class="p-2 text-right font-mono border-r border-gray-300">—</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.netPayable.cgst)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.netPayable.sgst)}</td>
            <td class="p-2 text-right font-mono border-r border-gray-300">{formatCurrency(data.gstr3b.netPayable.igst)}</td>
            <td class="p-2 text-right font-mono font-black text-sm">{formatCurrency(data.gstr3b.netPayable.total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>

  <!-- Section 2: GSTR-1 B2B Outward Invoices Table -->
  <div class="mt-6">
    <div class="bg-gray-100 p-2 border border-black font-bold uppercase text-xs flex justify-between">
      <span>2. GSTR-1 Table 4A: B2B Registered Outward Invoices ({data.gstr1.b2b.length} Invoices)</span>
      <span class="font-mono">{formatCurrency(data.gstr1.totalTaxable)} Taxable</span>
    </div>
    <div class="border-x border-b border-black rounded-b-xs overflow-hidden">
      <table class="w-full text-left text-xs border-collapse">
        <thead>
          <tr class="bg-gray-50 border-b border-gray-300 text-[10px] uppercase font-bold text-gray-600">
            <th class="p-1.5 w-24 border-r border-gray-300">Inv #</th>
            <th class="p-1.5 w-20 border-r border-gray-300">Date</th>
            <th class="p-1.5 border-r border-gray-300">Buyer Name & Legal Identity</th>
            <th class="p-1.5 w-28 border-r border-gray-300">Buyer GSTIN</th>
            <th class="p-1.5 w-24 text-right border-r border-gray-300">Taxable (₹)</th>
            <th class="p-1.5 w-24 text-right border-r border-gray-300">Tax (₹)</th>
            <th class="p-1.5 w-28 text-right">Invoice Value (₹)</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          {#if data.gstr1.b2b.length === 0}
            <tr>
              <td colspan="7" class="p-3 text-center text-gray-500 italic">
                No B2B invoices recorded in this filing period.
              </td>
            </tr>
          {:else}
            {#each data.gstr1.b2b as inv}
              <tr>
                <td class="p-1.5 font-mono font-bold text-gray-900 border-r border-gray-300">{inv.number}</td>
                <td class="p-1.5 text-gray-700 font-mono text-[11px] border-r border-gray-300">{formatDate(inv.date)}</td>
                <td class="p-1.5 font-medium text-black border-r border-gray-300">{inv.customerName}</td>
                <td class="p-1.5 font-mono text-[11px] font-bold text-gray-800 border-r border-gray-300">{inv.customerGstin}</td>
                <td class="p-1.5 text-right font-mono border-r border-gray-300">{formatCurrency(inv.taxableValue)}</td>
                <td class="p-1.5 text-right font-mono border-r border-gray-300">{formatCurrency(inv.cgst + inv.sgst + inv.igst)}</td>
                <td class="p-1.5 text-right font-mono font-bold">{formatCurrency(inv.grandTotal)}</td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Section 3: HSN Code Summary Table -->
  <div class="mt-6">
    <div class="bg-gray-100 p-2 border border-black font-bold uppercase text-xs">
      3. GSTR-1 Table 12: HSN / SAC Outward Summary
    </div>
    <div class="border-x border-b border-black rounded-b-xs overflow-hidden">
      <table class="w-full text-left text-xs border-collapse">
        <thead>
          <tr class="bg-gray-50 border-b border-gray-300 text-[10px] uppercase font-bold text-gray-600">
            <th class="p-1.5 w-24 border-r border-gray-300">HSN / SAC</th>
            <th class="p-1.5 border-r border-gray-300">Description</th>
            <th class="p-1.5 w-16 text-right border-r border-gray-300">Total Qty</th>
            <th class="p-1.5 w-24 text-right border-r border-gray-300">Taxable (₹)</th>
            <th class="p-1.5 w-20 text-right border-r border-gray-300">CGST (₹)</th>
            <th class="p-1.5 w-20 text-right border-r border-gray-300">SGST (₹)</th>
            <th class="p-1.5 w-20 text-right border-r border-gray-300">IGST (₹)</th>
            <th class="p-1.5 w-24 text-right">Total Tax (₹)</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          {#each data.gstr1.hsnSummary as hsn}
            <tr>
              <td class="p-1.5 font-mono font-bold text-black border-r border-gray-300">{hsn.code}</td>
              <td class="p-1.5 text-gray-900 border-r border-gray-300">{hsn.description}</td>
              <td class="p-1.5 text-right font-mono border-r border-gray-300">{hsn.quantity}</td>
              <td class="p-1.5 text-right font-mono border-r border-gray-300">{formatCurrency(hsn.taxableValue)}</td>
              <td class="p-1.5 text-right font-mono border-r border-gray-300">{formatCurrency(hsn.cgst)}</td>
              <td class="p-1.5 text-right font-mono border-r border-gray-300">{formatCurrency(hsn.sgst)}</td>
              <td class="p-1.5 text-right font-mono border-r border-gray-300">{formatCurrency(hsn.igst)}</td>
              <td class="p-1.5 text-right font-mono font-bold">{formatCurrency(hsn.totalTax)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">GST Practitioner / Tax Auditor</span>
      <span class="text-[10px] text-gray-500">Authorized GST Preparer</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Authorized Signatory</span>
      <span class="text-[10px] text-gray-500">For {data.org.name}</span>
    </div>
  </div>
</PrintContainer>
