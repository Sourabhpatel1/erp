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
  title="CASH FLOW STATEMENT"
  backHref="/accounting/reports/cash-flow?from={data.fromDate}&to={data.toDate}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <PrintLetterhead
    org={data.org}
    title="STATEMENT OF CASH FLOWS"
    subtitle="INDIRECT METHOD"
    docDetails={[
      { label: "Statement Period", value: `${formatDate(data.fromDate)} to ${formatDate(data.toDate)}` },
      { label: "Opening Cash", value: formatCurrency(data.openingCash) },
      { label: "Closing Cash", value: formatCurrency(data.closingCash) },
      { label: "Print Date", value: formatDate(new Date()) },
    ]}
  />

  <!-- Summary Highlights -->
  <div class="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
    <div class="p-2 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[9px] text-gray-500 uppercase font-semibold block">Operating (A)</span>
      <span class="font-mono font-bold text-black text-xs block mt-0.5">{formatCurrency(data.netCashFromOperating)}</span>
    </div>
    <div class="p-2 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[9px] text-gray-500 uppercase font-semibold block">Investing (B)</span>
      <span class="font-mono font-bold text-black text-xs block mt-0.5">{formatCurrency(data.netCashFromInvesting)}</span>
    </div>
    <div class="p-2 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[9px] text-gray-500 uppercase font-semibold block">Financing (C)</span>
      <span class="font-mono font-bold text-black text-xs block mt-0.5">{formatCurrency(data.netCashFromFinancing)}</span>
    </div>
    <div class="p-2 border border-black bg-gray-100 rounded-xs">
      <span class="text-[9px] text-black uppercase font-bold block">Closing Cash</span>
      <span class="font-mono font-black text-black text-xs block mt-0.5">{formatCurrency(data.closingCash)}</span>
    </div>
  </div>

  <!-- Tabular Cash Flow Table -->
  <div class="mt-4 border border-black rounded-xs">
    <table class="w-full text-left text-xs border-collapse">
      <thead>
        <tr class="bg-gray-100 border-b border-black text-[10px] font-bold uppercase">
          <th class="p-2 w-24 border-r border-gray-300">Code</th>
          <th class="p-2 border-r border-gray-300">Particulars</th>
          <th class="p-2 w-36 text-right">Amount (₹)</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-gray-300">
        <!-- A. Operating -->
        <tr class="bg-gray-100 font-bold text-[11px]">
          <td colspan="2" class="p-2 uppercase tracking-wider border-r border-gray-300">
            A. Cash Flows from Operating Activities
          </td>
          <td class="p-2 text-right font-mono">{formatCurrency(data.netCashFromOperating)}</td>
        </tr>
        <tr>
          <td class="p-2 font-mono text-gray-600 pl-4 border-r border-gray-300">—</td>
          <td class="p-2 text-gray-900 border-r border-gray-300">Net Profit / (Loss) for the Period</td>
          <td class="p-2 text-right font-mono">{formatCurrency(data.netProfit)}</td>
        </tr>
        {#each data.operatingNonCashItems as item}
          <tr>
            <td class="p-2 font-mono text-gray-600 pl-4 border-r border-gray-300">{item.code || "—"}</td>
            <td class="p-2 text-gray-900 border-r border-gray-300">{item.name} (Non-Cash)</td>
            <td class="p-2 text-right font-mono">{formatCurrency(item.amount)}</td>
          </tr>
        {/each}
        {#each data.workingCapitalItems as item}
          <tr>
            <td class="p-2 font-mono text-gray-600 pl-4 border-r border-gray-300">{item.code || "—"}</td>
            <td class="p-2 text-gray-900 border-r border-gray-300">{item.name}</td>
            <td class="p-2 text-right font-mono">{formatCurrency(item.amount)}</td>
          </tr>
        {/each}

        <!-- B. Investing -->
        <tr class="bg-gray-100 font-bold text-[11px]">
          <td colspan="2" class="p-2 uppercase tracking-wider border-r border-gray-300">
            B. Cash Flows from Investing Activities
          </td>
          <td class="p-2 text-right font-mono">{formatCurrency(data.netCashFromInvesting)}</td>
        </tr>
        {#if data.investingItems.length === 0}
          <tr>
            <td colspan="3" class="p-2 text-gray-500 italic pl-4">No investing cash flows in this period.</td>
          </tr>
        {:else}
          {#each data.investingItems as item}
            <tr>
              <td class="p-2 font-mono text-gray-600 pl-4 border-r border-gray-300">{item.code || "—"}</td>
              <td class="p-2 text-gray-900 border-r border-gray-300">{item.name}</td>
              <td class="p-2 text-right font-mono">{formatCurrency(item.amount)}</td>
            </tr>
          {/each}
        {/if}

        <!-- C. Financing -->
        <tr class="bg-gray-100 font-bold text-[11px]">
          <td colspan="2" class="p-2 uppercase tracking-wider border-r border-gray-300">
            C. Cash Flows from Financing Activities
          </td>
          <td class="p-2 text-right font-mono">{formatCurrency(data.netCashFromFinancing)}</td>
        </tr>
        {#if data.financingItems.length === 0}
          <tr>
            <td colspan="3" class="p-2 text-gray-500 italic pl-4">No financing cash flows in this period.</td>
          </tr>
        {:else}
          {#each data.financingItems as item}
            <tr>
              <td class="p-2 font-mono text-gray-600 pl-4 border-r border-gray-300">{item.code || "—"}</td>
              <td class="p-2 text-gray-900 border-r border-gray-300">{item.name}</td>
              <td class="p-2 text-right font-mono">{formatCurrency(item.amount)}</td>
            </tr>
          {/each}
        {/if}

        <!-- Summary Reconciliation -->
        <tr class="bg-gray-50 font-bold border-t-2 border-black">
          <td colspan="2" class="p-2 text-right uppercase tracking-wider border-r border-gray-300">
            Net Increase / (Decrease) in Cash (A + B + C)
          </td>
          <td class="p-2 text-right font-mono">{formatCurrency(data.computedNetCashChange)}</td>
        </tr>
        <tr>
          <td colspan="2" class="p-2 text-right text-gray-700 border-r border-gray-300">
            Add: Opening Cash & Cash Equivalents
          </td>
          <td class="p-2 text-right font-mono">{formatCurrency(data.openingCash)}</td>
        </tr>
        <tr class="bg-gray-100 font-black border-t-2 border-black text-xs">
          <td colspan="2" class="p-2.5 text-right uppercase tracking-wider border-r border-gray-300">
            Closing Cash & Cash Equivalents
          </td>
          <td class="p-2.5 text-right font-mono text-sm">{formatCurrency(data.closingCash)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Signatures Block -->
  <div class="mt-10 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Finance Head / Controller</span>
      <span class="text-[10px] text-gray-500">Chartered Accountant</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Authorized Director / Partner</span>
      <span class="text-[10px] text-gray-500">For {data.org.name}</span>
    </div>
  </div>
</PrintContainer>
