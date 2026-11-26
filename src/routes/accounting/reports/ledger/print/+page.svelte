<script lang="ts">
  import PrintContainer from "$lib/components/print/PrintContainer.svelte";
  import PrintLetterhead from "$lib/components/print/PrintLetterhead.svelte";

  let { data } = $props();

  const totalDebits = $derived(
    data.ledgerEntries.reduce((sum, e) => sum + e.debit, 0)
  );

  const totalCredits = $derived(
    data.ledgerEntries.reduce((sum, e) => sum + e.credit, 0)
  );

  const closingBalance = $derived(
    data.ledgerEntries.length > 0
      ? data.ledgerEntries[data.ledgerEntries.length - 1].runningBalance
      : data.openingBalance
  );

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
  title="GENERAL LEDGER STATEMENT"
  docNumber={data.selectedAccount?.code ?? ""}
  backHref="/accounting/reports/ledger?accountId={data.selectedAccount?.id}&from={data.fromDate}&to={data.toDate}"
  defaultPaperSize="a4"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title="GENERAL LEDGER"
    subtitle="OFFICIAL ACCOUNT STATEMENT"
    docDetails={[
      { label: "Account Name", value: data.selectedAccount ? `${data.selectedAccount.name} (${data.selectedAccount.code || 'N/A'})` : "N/A" },
      { label: "Account Type", value: data.selectedAccount ? `${data.selectedAccount.type} (${data.selectedAccount.normalBalance} Dr/Cr)` : "N/A" },
      { label: "Statement Period", value: `${formatDate(data.fromDate)} to ${formatDate(data.toDate)}` },
      { label: "Generated Date", value: formatDate(new Date()) },
    ]}
  />

  <!-- Opening Balance Header -->
  <div class="mt-3 p-2.5 bg-gray-100 border border-black flex justify-between items-center text-xs">
    <div>
      <span class="font-bold text-gray-700 uppercase tracking-wide">Opening Balance as on {formatDate(data.fromDate)}:</span>
      <span class="ml-2 font-mono font-bold text-black text-sm">{formatCurrency(data.openingBalance)}</span>
    </div>
    <div class="text-[11px] text-gray-600 font-medium">
      Normal Balance: <span class="font-bold">{data.selectedAccount?.normalBalance}</span>
    </div>
  </div>

  <!-- Tabular Ledger Entries Table -->
  <div class="mt-3 border border-black rounded-xs overflow-hidden">
    <table class="w-full text-left text-xs border-collapse">
      <thead>
        <tr class="bg-gray-100 border-b border-black text-[11px] font-bold uppercase">
          <th class="p-2 w-20 border-r border-gray-300">Date</th>
          <th class="p-2 w-24 border-r border-gray-300">Voucher #</th>
          <th class="p-2 w-16 border-r border-gray-300">Type</th>
          <th class="p-2 border-r border-gray-300">Particulars / Narration</th>
          <th class="p-2 w-24 text-right border-r border-gray-300">Debit (₹)</th>
          <th class="p-2 w-24 text-right border-r border-gray-300">Credit (₹)</th>
          <th class="p-2 w-28 text-right">Balance (₹)</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-gray-300">
        {#if data.ledgerEntries.length === 0}
          <tr>
            <td colspan="7" class="p-4 text-center text-gray-500 italic">
              No posted transactions recorded during this period.
            </td>
          </tr>
        {:else}
          {#each data.ledgerEntries as entry}
            <tr class="hover:bg-gray-50/50">
              <td class="p-2 text-gray-700 font-mono text-[11px] border-r border-gray-300 whitespace-nowrap">
                {formatDate(entry.date)}
              </td>
              <td class="p-2 font-mono font-bold text-gray-900 border-r border-gray-300">
                {entry.voucherNumber}
              </td>
              <td class="p-2 text-[10px] uppercase font-semibold text-gray-600 border-r border-gray-300">
                {entry.voucherType}
              </td>
              <td class="p-2 text-gray-800 border-r border-gray-300">
                <div class="font-medium">{entry.narration || "General entry"}</div>
                {#if entry.remarks}
                  <div class="text-[10px] text-gray-500 italic">{entry.remarks}</div>
                {/if}
              </td>
              <td class="p-2 text-right font-mono font-semibold text-black border-r border-gray-300">
                {entry.debit > 0 ? formatCurrency(entry.debit) : "—"}
              </td>
              <td class="p-2 text-right font-mono font-semibold text-black border-r border-gray-300">
                {entry.credit > 0 ? formatCurrency(entry.credit) : "—"}
              </td>
              <td class="p-2 text-right font-mono font-bold text-black whitespace-nowrap">
                {formatCurrency(entry.runningBalance)}
              </td>
            </tr>
          {/each}
        {/if}
      </tbody>
      <tfoot>
        <tr class="border-t-2 border-black bg-gray-100 font-bold text-xs">
          <td colspan="4" class="p-2 text-right uppercase tracking-wider border-r border-gray-300">
            Total Period Movement
          </td>
          <td class="p-2 text-right font-mono border-r border-gray-300">
            {formatCurrency(totalDebits)}
          </td>
          <td class="p-2 text-right font-mono border-r border-gray-300">
            {formatCurrency(totalCredits)}
          </td>
          <td class="p-2 text-right font-mono">
            {formatCurrency(closingBalance)}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Summary Statistics Grid -->
  <div class="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
    <div class="p-2.5 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[10px] uppercase font-semibold text-gray-500 block">Opening Balance</span>
      <span class="font-mono font-bold text-black text-sm block mt-0.5">{formatCurrency(data.openingBalance)}</span>
    </div>
    <div class="p-2.5 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[10px] uppercase font-semibold text-gray-500 block">Total Debits</span>
      <span class="font-mono font-bold text-blue-900 text-sm block mt-0.5">{formatCurrency(totalDebits)}</span>
    </div>
    <div class="p-2.5 border border-gray-300 bg-gray-50 rounded-xs">
      <span class="text-[10px] uppercase font-semibold text-gray-500 block">Total Credits</span>
      <span class="font-mono font-bold text-amber-900 text-sm block mt-0.5">{formatCurrency(totalCredits)}</span>
    </div>
    <div class="p-2.5 border border-black bg-gray-100 rounded-xs">
      <span class="text-[10px] uppercase font-bold text-black block">Closing Balance</span>
      <span class="font-mono font-black text-black text-sm block mt-0.5">{formatCurrency(closingBalance)}</span>
    </div>
  </div>

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-2 gap-12 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Prepared By</span>
      <span class="text-[10px] text-gray-500">Accounts Officer</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Authorized Signatory</span>
      <span class="text-[10px] text-gray-500">Partner / Director</span>
    </div>
  </div>
</PrintContainer>
