<script lang="ts">
  import PrintContainer from "$lib/components/print/PrintContainer.svelte";
  import PrintLetterhead from "$lib/components/print/PrintLetterhead.svelte";

  let { data } = $props();

  const totalDebits = $derived(
    data.lines.reduce((sum, l) => (l.entryType === "DEBIT" ? sum + l.amount : sum), 0)
  );

  const totalCredits = $derived(
    data.lines.reduce((sum, l) => (l.entryType === "CREDIT" ? sum + l.amount : sum), 0)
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
  title="JOURNAL VOUCHER"
  docNumber={data.journal.number}
  backHref="/accounting/journals/{data.journal.id}"
  defaultPaperSize="voucher"
  defaultOrientation="portrait"
>
  <!-- Letterhead -->
  <PrintLetterhead
    org={data.org}
    title="JOURNAL VOUCHER"
    subtitle="{data.journal.type} ENTRY"
    docDetails={[
      { label: "Voucher Number", value: data.journal.number },
      { label: "Voucher Date", value: formatDate(data.journal.date) },
      { label: "Status", value: data.journal.status },
      { label: "Reference Doc", value: data.journal.referenceDoc || "None" },
    ]}
  />

  <!-- Tabular Journal Entries Table -->
  <div class="mt-4 border border-black rounded-xs overflow-hidden">
    <table class="w-full text-left text-xs border-collapse">
      <thead>
        <tr class="bg-gray-100 border-b border-black text-[11px] font-bold uppercase">
          <th class="p-2 w-10 text-center border-r border-gray-300">#</th>
          <th class="p-2 w-28 border-r border-gray-300">Account Code</th>
          <th class="p-2 border-r border-gray-300">Account Title & Classification</th>
          <th class="p-2 border-r border-gray-300">Line Remarks</th>
          <th class="p-2 w-28 text-right border-r border-gray-300">Debit (₹)</th>
          <th class="p-2 w-28 text-right">Credit (₹)</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-gray-300">
        {#each data.lines as line, index}
          <tr class="hover:bg-gray-50/50">
            <td class="p-2 text-center text-gray-500 font-mono border-r border-gray-300">
              {index + 1}
            </td>
            <td class="p-2 font-mono font-bold text-gray-900 border-r border-gray-300">
              {line.accountCode || "—"}
            </td>
            <td class="p-2 border-r border-gray-300">
              <div class="font-bold text-black">{line.accountName}</div>
              <div class="text-[10px] text-gray-500">{line.accountType}</div>
            </td>
            <td class="p-2 text-gray-700 italic border-r border-gray-300">
              {line.remarks || "—"}
            </td>
            <td class="p-2 text-right font-mono font-bold text-black border-r border-gray-300">
              {line.entryType === "DEBIT" ? formatCurrency(line.amount) : "—"}
            </td>
            <td class="p-2 text-right font-mono font-bold text-black">
              {line.entryType === "CREDIT" ? formatCurrency(line.amount) : "—"}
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
            {formatCurrency(totalDebits)}
          </td>
          <td class="p-2 text-right font-mono">
            {formatCurrency(totalCredits)}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Narration / Memo Block -->
  {#if data.journal.narration}
    <div class="mt-4 p-3 border border-gray-300 bg-gray-50 rounded-xs text-xs">
      <span class="font-bold uppercase tracking-wider text-[10px] text-gray-500 block mb-1">
        General Narration / Transaction Memo:
      </span>
      <div class="text-gray-800 font-medium whitespace-pre-wrap">
        {data.journal.narration}
      </div>
    </div>
  {/if}

  <!-- Signatures Block -->
  <div class="mt-12 pt-4 grid grid-cols-3 gap-6 text-center text-xs">
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Prepared By</span>
      <span class="text-[10px] text-gray-500">Accounts Assistant</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Checked & Verified By</span>
      <span class="text-[10px] text-gray-500">Finance Controller</span>
    </div>
    <div class="border-t border-black pt-2">
      <span class="font-bold text-gray-700 block">Authorized Signatory</span>
      <span class="text-[10px] text-gray-500">Managing Director / Partner</span>
    </div>
  </div>
</PrintContainer>
