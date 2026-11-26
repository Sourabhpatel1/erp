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
  title="BALANCE SHEET STATEMENT"
  backHref="/accounting/reports/balance-sheet?asOf={data.asOfDate}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title="STATEMENT OF FINANCIAL POSITION"
    subtitle="BALANCE SHEET"
    docDetails={[
      { label: "As of Date", value: formatDate(data.asOfDate) },
      { label: "Accounting Equation", value: data.isBalanced ? "BALANCED (A = L + E)" : "OUT OF EQUILIBRIUM" },
      { label: "Total Assets", value: formatCurrency(data.totalAssets) },
      { label: "Print Date", value: formatDate(new Date()) },
    ]}
  />

  <!-- Top Invariant Banner -->
  <div class="mt-3 p-2 bg-gray-100 border border-black flex justify-between items-center text-xs">
    <div class="font-bold uppercase tracking-wider text-black">
      Status: {data.isBalanced ? "✓ Fundamental Balance Invariant Holds (Assets = Liabilities + Equity)" : "⚠ Discrepancy Found"}
    </div>
    <div class="font-mono text-[11px] text-gray-700 font-semibold">
      Assets: {formatCurrency(data.totalAssets)} | Liab + Eq: {formatCurrency(data.totalLiabilitiesAndEquity)}
    </div>
  </div>

  <!-- Dual-Column or Tabular Presentation -->
  <div class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
    <!-- Assets Side -->
    <div class="border border-black rounded-xs overflow-hidden flex flex-col justify-between">
      <div>
        <div class="bg-gray-100 p-2 border-b border-black font-bold uppercase text-xs flex justify-between">
          <span>Assets (Application of Funds)</span>
          <span class="font-mono">{formatCurrency(data.totalAssets)}</span>
        </div>
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-gray-50 border-b border-gray-300 text-[10px] uppercase font-bold text-gray-600">
              <th class="p-1.5 w-20 border-r border-gray-300">Code</th>
              <th class="p-1.5 border-r border-gray-300">Account Particulars</th>
              <th class="p-1.5 w-28 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            {#each data.assetRows as row}
              <tr>
                <td class="p-1.5 font-mono text-gray-600 border-r border-gray-300">{row.code || "—"}</td>
                <td class="p-1.5 text-gray-900 border-r border-gray-300">
                  <div class="font-medium">{row.name}</div>
                  <div class="text-[9px] text-gray-500">{row.subType.replace(/_/g, " ")}</div>
                </td>
                <td class="p-1.5 text-right font-mono font-semibold">{formatCurrency(row.amount)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div class="p-2 border-t-2 border-black bg-gray-100 font-bold text-xs flex justify-between">
        <span class="uppercase tracking-wider">Total Assets</span>
        <span class="font-mono font-black">{formatCurrency(data.totalAssets)}</span>
      </div>
    </div>

    <!-- Liabilities & Equity Side -->
    <div class="border border-black rounded-xs overflow-hidden flex flex-col justify-between">
      <div>
        <div class="bg-gray-100 p-2 border-b border-black font-bold uppercase text-xs flex justify-between">
          <span>Liabilities & Equity (Sources of Funds)</span>
          <span class="font-mono">{formatCurrency(data.totalLiabilitiesAndEquity)}</span>
        </div>
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-gray-50 border-b border-gray-300 text-[10px] uppercase font-bold text-gray-600">
              <th class="p-1.5 w-20 border-r border-gray-300">Code</th>
              <th class="p-1.5 border-r border-gray-300">Account Particulars</th>
              <th class="p-1.5 w-28 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            <!-- Liabilities -->
            <tr class="bg-gray-50/70 font-bold text-[10px] text-gray-700">
              <td colspan="3" class="p-1.5 uppercase tracking-wider">Liabilities</td>
            </tr>
            {#each data.liabilityRows as row}
              <tr>
                <td class="p-1.5 font-mono text-gray-600 border-r border-gray-300">{row.code || "—"}</td>
                <td class="p-1.5 text-gray-900 border-r border-gray-300">
                  <div class="font-medium">{row.name}</div>
                  <div class="text-[9px] text-gray-500">{row.subType.replace(/_/g, " ")}</div>
                </td>
                <td class="p-1.5 text-right font-mono font-semibold">{formatCurrency(row.amount)}</td>
              </tr>
            {/each}

            <!-- Equity -->
            <tr class="bg-gray-50/70 font-bold text-[10px] text-gray-700">
              <td colspan="3" class="p-1.5 uppercase tracking-wider">Shareholders' Equity & Reserves</td>
            </tr>
            {#each data.equityRows as row}
              <tr>
                <td class="p-1.5 font-mono text-gray-600 border-r border-gray-300">{row.code || "—"}</td>
                <td class="p-1.5 text-gray-900 border-r border-gray-300">{row.name}</td>
                <td class="p-1.5 text-right font-mono font-semibold">{formatCurrency(row.amount)}</td>
              </tr>
            {/each}

            <!-- Retained Earnings -->
            <tr>
              <td class="p-1.5 font-mono text-gray-600 border-r border-gray-300">—</td>
              <td class="p-1.5 text-gray-900 border-r border-gray-300">
                <div class="font-medium">Retained Earnings (Period Net Profit)</div>
                <div class="text-[9px] text-gray-500">Transferred from Income Statement</div>
              </td>
              <td class="p-1.5 text-right font-mono font-semibold">{formatCurrency(data.retainedEarningsCurrentPeriod)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="p-2 border-t-2 border-black bg-gray-100 font-bold text-xs flex justify-between">
        <span class="uppercase tracking-wider">Total Liabilities & Equity</span>
        <span class="font-mono font-black">{formatCurrency(data.totalLiabilitiesAndEquity)}</span>
      </div>
    </div>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Statutory Auditor / CA</span>
      <span class="text-[10px] text-gray-500">Chartered Accountants</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Board of Directors / Partners</span>
      <span class="text-[10px] text-gray-500">For {data.org.name}</span>
    </div>
  </div>
</PrintContainer>
