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
  title="TRIAL BALANCE STATEMENT"
  backHref="/accounting/reports/trial-balance?asOf={data.asOfDate}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title="TRIAL BALANCE"
    subtitle="FINANCIAL LEDGER EQUILIBRIUM"
    docDetails={[
      { label: "As of Date", value: formatDate(data.asOfDate) },
      { label: "Equilibrium", value: data.isBalanced ? "MATCHED (BALANCED)" : "DISCREPANCY DETECTED" },
      { label: "Total Accounts", value: String(data.accounts.length) },
      { label: "Print Date", value: formatDate(new Date()) },
    ]}
  />

  <!-- Mathematical Equilibrium Indicator -->
  <div class="mt-3 p-2 bg-gray-100 border border-black flex justify-between items-center text-xs">
    <div class="font-bold uppercase tracking-wider text-black">
      Status: {data.isBalanced ? "✓ Equilibrium Established (Total Debits = Total Credits)" : "⚠ Out of Balance"}
    </div>
    <div class="font-mono text-[11px] text-gray-700 font-semibold">
      Debits: {formatCurrency(data.grandTotalDebit)} | Credits: {formatCurrency(data.grandTotalCredit)}
    </div>
  </div>

  <!-- Tabular Trial Balance Table -->
  <div class="mt-3 border border-black rounded-xs overflow-hidden">
    <table class="w-full text-left text-xs border-collapse">
      <thead>
        <tr class="bg-gray-100 border-b border-black text-[11px] font-bold uppercase">
          <th class="p-2 w-10 text-center border-r border-gray-300">#</th>
          <th class="p-2 w-28 border-r border-gray-300">Account Code</th>
          <th class="p-2 border-r border-gray-300">Account Name</th>
          <th class="p-2 w-32 border-r border-gray-300">Account Group / Type</th>
          <th class="p-2 w-32 text-right border-r border-gray-300">Debit Balance (₹)</th>
          <th class="p-2 w-32 text-right">Credit Balance (₹)</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-gray-300">
        {#each data.accounts as acc, index}
          <tr class="hover:bg-gray-50/50">
            <td class="p-2 text-center text-gray-500 font-mono border-r border-gray-300">
              {index + 1}
            </td>
            <td class="p-2 font-mono font-bold text-gray-900 border-r border-gray-300">
              {acc.code || "—"}
            </td>
            <td class="p-2 font-bold text-black border-r border-gray-300">
              {acc.name}
            </td>
            <td class="p-2 text-gray-600 text-[11px] border-r border-gray-300">
              {acc.type} ({acc.subType.replace(/_/g, " ")})
            </td>
            <td class="p-2 text-right font-mono font-semibold text-black border-r border-gray-300">
              {acc.debit > 0 ? formatCurrency(acc.debit) : "—"}
            </td>
            <td class="p-2 text-right font-mono font-semibold text-black">
              {acc.credit > 0 ? formatCurrency(acc.credit) : "—"}
            </td>
          </tr>
        {/each}
      </tbody>
      <tfoot>
        <tr class="border-t-2 border-black bg-gray-100 font-bold text-xs">
          <td colspan="4" class="p-2 text-right uppercase tracking-wider border-r border-gray-300">
            Grand Totals
          </td>
          <td class="p-2 text-right font-mono border-r border-gray-300">
            {formatCurrency(data.grandTotalDebit)}
          </td>
          <td class="p-2 text-right font-mono">
            {formatCurrency(data.grandTotalCredit)}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Chief Financial Officer / Auditor</span>
      <span class="text-[10px] text-gray-500">Chartered Accountant</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Authorized Director / Partner</span>
      <span class="text-[10px] text-gray-500">For {data.org.name}</span>
    </div>
  </div>
</PrintContainer>
