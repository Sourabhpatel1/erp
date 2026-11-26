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

  const grossMargin = $derived(
    data.totalRevenues > 0 ? ((data.grossProfit / data.totalRevenues) * 100).toFixed(1) : "0.0"
  );

  const netMargin = $derived(
    data.totalRevenues > 0 ? ((data.netProfit / data.totalRevenues) * 100).toFixed(1) : "0.0"
  );
</script>

<PrintContainer
  title="PROFIT & LOSS STATEMENT"
  backHref="/accounting/reports/profit-loss?from={data.fromDate}&to={data.toDate}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title="STATEMENT OF PROFIT & LOSS"
    subtitle="INCOME & EXPENSE STATEMENT"
    docDetails={[
      { label: "Accounting Period", value: `${formatDate(data.fromDate)} to ${formatDate(data.toDate)}` },
      { label: "Gross Margin", value: `${grossMargin}%` },
      { label: "Net Margin", value: `${netMargin}%` },
      { label: "Print Date", value: formatDate(new Date()) },
    ]}
  />

  <!-- Top KPI Highlights -->
  <div class="mt-3 grid grid-cols-4 gap-3 text-center text-xs">
    <div class="p-2 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[9px] text-gray-500 uppercase font-semibold block">Total Revenue</span>
      <span class="font-mono font-bold text-black text-sm block mt-0.5">{formatCurrency(data.totalRevenues)}</span>
    </div>
    <div class="p-2 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[9px] text-gray-500 uppercase font-semibold block">Cost of Goods Sold</span>
      <span class="font-mono font-bold text-gray-800 text-sm block mt-0.5">{formatCurrency(data.totalCogs)}</span>
    </div>
    <div class="p-2 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[9px] text-gray-500 uppercase font-semibold block">Gross Profit</span>
      <span class="font-mono font-bold text-black text-sm block mt-0.5">{formatCurrency(data.grossProfit)}</span>
    </div>
    <div class="p-2 border border-black bg-gray-100 rounded-xs">
      <span class="text-[9px] text-black uppercase font-bold block">Net Profit / (Loss)</span>
      <span class="font-mono font-black text-black text-sm block mt-0.5">{formatCurrency(data.netProfit)}</span>
    </div>
  </div>

  <!-- Tabular Income and Expense Sections -->
  <div class="mt-4 border border-black rounded-xs overflow-hidden">
    <table class="w-full text-left text-xs border-collapse">
      <thead>
        <tr class="bg-gray-100 border-b border-black text-[11px] font-bold uppercase">
          <th class="p-2 w-32 border-r border-gray-300">Account Code</th>
          <th class="p-2 border-r border-gray-300">Particulars / Account Description</th>
          <th class="p-2 w-40 text-right">Amount (₹)</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-gray-300">
        <!-- Revenue Section -->
        <tr class="bg-gray-50 font-bold text-[11px]">
          <td colspan="2" class="p-2 text-black uppercase tracking-wider border-r border-gray-300">
            I. Revenue from Operations & Sales
          </td>
          <td class="p-2 text-right font-mono text-black">
            {formatCurrency(data.totalRevenues)}
          </td>
        </tr>
        {#each data.revenueRows as row}
          <tr>
            <td class="p-2 font-mono text-gray-700 pl-4 border-r border-gray-300">{row.code || "—"}</td>
            <td class="p-2 text-gray-900 border-r border-gray-300">{row.name}</td>
            <td class="p-2 text-right font-mono">{formatCurrency(row.amount)}</td>
          </tr>
        {/each}

        <!-- COGS Section -->
        <tr class="bg-gray-50 font-bold text-[11px]">
          <td colspan="2" class="p-2 text-black uppercase tracking-wider border-r border-gray-300">
            II. Cost of Goods Sold (COGS) & Direct Materials
          </td>
          <td class="p-2 text-right font-mono text-gray-800">
            {formatCurrency(data.totalCogs)}
          </td>
        </tr>
        {#each data.cogsRows as row}
          <tr>
            <td class="p-2 font-mono text-gray-700 pl-4 border-r border-gray-300">{row.code || "—"}</td>
            <td class="p-2 text-gray-900 border-r border-gray-300">{row.name}</td>
            <td class="p-2 text-right font-mono">{formatCurrency(row.amount)}</td>
          </tr>
        {/each}

        <!-- Gross Profit Row -->
        <tr class="bg-gray-100 font-bold border-y-2 border-black text-xs">
          <td colspan="2" class="p-2 text-black uppercase tracking-wider border-r border-gray-300">
            Gross Profit (I - II)
          </td>
          <td class="p-2 text-right font-mono text-black font-black">
            {formatCurrency(data.grossProfit)}
          </td>
        </tr>

        <!-- Operating Expenses Section -->
        <tr class="bg-gray-50 font-bold text-[11px]">
          <td colspan="2" class="p-2 text-black uppercase tracking-wider border-r border-gray-300">
            III. Operating & Administrative Expenses
          </td>
          <td class="p-2 text-right font-mono text-gray-800">
            {formatCurrency(data.totalOpex)}
          </td>
        </tr>
        {#each data.opexRows as row}
          <tr>
            <td class="p-2 font-mono text-gray-700 pl-4 border-r border-gray-300">{row.code || "—"}</td>
            <td class="p-2 text-gray-900 border-r border-gray-300">{row.name}</td>
            <td class="p-2 text-right font-mono">{formatCurrency(row.amount)}</td>
          </tr>
        {/each}
      </tbody>
      <tfoot>
        <tr class="border-t-2 border-black bg-gray-100 font-bold text-xs">
          <td colspan="2" class="p-2.5 text-black uppercase tracking-wider border-r border-gray-300">
            Net Earnings for the Period (Gross Profit - Operating Expenses)
          </td>
          <td class="p-2.5 text-right font-mono text-sm text-black font-black">
            {formatCurrency(data.netProfit)}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Finance Head / Controller</span>
      <span class="text-[10px] text-gray-500">Chartered Accountant</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Managing Partner / Director</span>
      <span class="text-[10px] text-gray-500">For {data.org.name}</span>
    </div>
  </div>
</PrintContainer>
