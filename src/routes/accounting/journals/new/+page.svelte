<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Combobox, type ComboboxOption } from "$lib/components/ui/combobox";
  import type { VoucherType } from "$lib/enums/accounting";

  let { data, form } = $props();

  const accountOptions = $derived<ComboboxOption[]>(
    data.accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      badge: acc.code ?? undefined,
    }))
  );

  let selectedType = $state<VoucherType>("JOURNAL");
  let voucherDate = $state(new Date().toISOString().split("T")[0]);
  let isSubmitting = $state(false);
  let postImmediatelyFlag = $state(false);

  interface LineItem {
    accountId: string;
    entryType: "DEBIT" | "CREDIT";
    amount: number;
    remarks: string;
  }

  let lines = $state<LineItem[]>([]);

  $effect.pre(() => {
    if (lines.length === 0) {
      lines = [
        { accountId: data.accounts[0]?.id ?? "", entryType: "DEBIT", amount: 0, remarks: "" },
        { accountId: data.accounts[1]?.id ?? "", entryType: "CREDIT", amount: 0, remarks: "" },
      ];
    }
  });

  function addLine() {
    lines.push({
      accountId: data.accounts[0]?.id ?? "",
      entryType: "DEBIT",
      amount: 0,
      remarks: "",
    });
  }

  function removeLine(index: number) {
    if (lines.length > 2) {
      lines.splice(index, 1);
    }
  }

  const totalDebits = $derived(
    lines.reduce((sum, l) => (l.entryType === "DEBIT" ? sum + (Number(l.amount) || 0) : sum), 0)
  );

  const totalCredits = $derived(
    lines.reduce((sum, l) => (l.entryType === "CREDIT" ? sum + (Number(l.amount) || 0) : sum), 0)
  );

  const difference = $derived(Math.abs(totalDebits - totalCredits));
  const isBalanced = $derived(totalDebits > 0 && difference < 0.001);

  function formatCurrency(val: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val);
  }
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Record Journal Voucher</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Create balanced double-entry financial adjustments and payments.
      </p>
    </div>
    <a href="/accounting/journals">
      <Button variant="outline">Back to Journals</Button>
    </a>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <form
    method="POST"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ update }) => {
        isSubmitting = false;
        await update();
      };
    }}
  >
    <!-- Hidden input with serialized lines -->
    <input type="hidden" name="linesJson" value={JSON.stringify(lines)} />
    <input type="hidden" name="postImmediately" value={String(postImmediatelyFlag)} />

    <Card.Root class="space-y-6 p-6">
      <!-- Voucher Metadata Header -->
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div class="space-y-2">
          <Label for="type">Voucher Type *</Label>
          <select
            id="type"
            name="type"
            bind:value={selectedType}
            required
            class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
          >
            {#each data.voucherTypes as vType}
              <option value={vType}>{vType.replace(/_/g, " ")}</option>
            {/each}
          </select>
        </div>

        <div class="space-y-2">
          <Label for="number">Voucher Number</Label>
          <Input id="number" name="number" placeholder={data.suggestedNumber} class="font-mono" />
        </div>

        <div class="space-y-2">
          <Label for="date">Voucher Date *</Label>
          <Input id="date" name="date" type="date" bind:value={voucherDate} required />
        </div>

        <div class="space-y-2">
          <Label for="referenceDoc">Reference Document (Optional)</Label>
          <Input id="referenceDoc" name="referenceDoc" placeholder="Cheque / UTR / Inv No" />
        </div>
      </div>

      <div class="space-y-2">
        <Label for="narration">Narration / Memo *</Label>
        <Input
          id="narration"
          name="narration"
          required
          placeholder="e.g. Being payment made to vendor for raw materials against invoice #1024"
        />
      </div>

      <!-- Line Items Section -->
      <div class="space-y-3 pt-4">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-bold">Accounting Entries (Debits & Credits)</h2>
          <Button type="button" variant="outline" size="sm" onclick={addLine}>
            + Add Line
          </Button>
        </div>

        <div class="rounded-lg border overflow-hidden">
          <table class="w-full text-sm text-left">
            <thead class="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground border-b">
              <tr>
                <th class="p-3 w-72">Account</th>
                <th class="p-3 w-32">Dr / Cr</th>
                <th class="p-3 w-40 text-right">Amount (₹)</th>
                <th class="p-3">Line Remarks</th>
                <th class="p-3 w-16 text-center"></th>
              </tr>
            </thead>
            <tbody class="divide-y">
              {#each lines as line, index}
                <tr class="hover:bg-muted/20">
                  <td class="p-3">
                    <Combobox
                      options={accountOptions}
                      bind:value={line.accountId}
                      placeholder="Select account..."
                      searchPlaceholder="Search account or code..."
                      class="h-8 text-xs"
                    />
                  </td>
                  <td class="p-3">
                    <select
                      bind:value={line.entryType}
                      class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs font-semibold {line.entryType === 'DEBIT' ? 'text-blue-600' : 'text-amber-600'}"
                    >
                      <option value="DEBIT">DEBIT (Dr)</option>
                      <option value="CREDIT">CREDIT (Cr)</option>
                    </select>
                  </td>
                  <td class="p-3">
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      bind:value={line.amount}
                      required
                      class="h-8 text-right font-mono text-xs"
                      placeholder="0.00"
                    />
                  </td>
                  <td class="p-3">
                    <Input
                      type="text"
                      bind:value={line.remarks}
                      placeholder="Optional remarks"
                      class="h-8 text-xs"
                    />
                  </td>
                  <td class="p-3 text-center">
                    {#if lines.length > 2}
                      <button
                        type="button"
                        onclick={() => removeLine(index)}
                        class="text-destructive hover:bg-destructive/10 p-1 rounded text-xs"
                        title="Delete line"
                      >
                        ✕
                      </button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Real-time Balance Box -->
      <div class="rounded-lg border p-4 bg-muted/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-6">
          <div>
            <span class="text-xs text-muted-foreground uppercase font-semibold">Total Debits</span>
            <div class="text-lg font-mono font-bold text-blue-600">{formatCurrency(totalDebits)}</div>
          </div>
          <div class="h-8 w-px bg-border"></div>
          <div>
            <span class="text-xs text-muted-foreground uppercase font-semibold">Total Credits</span>
            <div class="text-lg font-mono font-bold text-amber-600">{formatCurrency(totalCredits)}</div>
          </div>
          <div class="h-8 w-px bg-border"></div>
          <div>
            <span class="text-xs text-muted-foreground uppercase font-semibold">Difference</span>
            <div class="text-lg font-mono font-bold {difference < 0.001 ? 'text-green-600' : 'text-destructive'}">
              {formatCurrency(difference)}
            </div>
          </div>
        </div>

        <div>
          {#if isBalanced}
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20">
              ✓ Balanced Voucher
            </span>
          {:else}
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-destructive/10 text-destructive border border-destructive/20">
              ⚠ Debits and Credits must balance to post
            </span>
          {/if}
        </div>
      </div>

      <div class="flex items-center justify-end gap-3 pt-4 border-t">
        <Button
          type="submit"
          variant="secondary"
          disabled={isSubmitting}
          onclick={() => (postImmediatelyFlag = false)}
        >
          Save as Draft
        </Button>
        <Button
          type="submit"
          disabled={!isBalanced || isSubmitting}
          onclick={() => (postImmediatelyFlag = true)}
        >
          {isSubmitting ? "Posting..." : "Post Voucher Immediately"}
        </Button>
      </div>
    </Card.Root>
  </form>
</div>
