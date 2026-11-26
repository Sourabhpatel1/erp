<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { Combobox, type ComboboxOption } from "$lib/components/ui/combobox";
  import { Printer } from "@lucide/svelte";

  let { data } = $props();

  let selectedAccountId = $state("");

  $effect(() => {
    selectedAccountId = data.selectedAccountId;
  });

  const accountOptions = $derived<ComboboxOption[]>(
    data.accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      sublabel: acc.type,
      badge: acc.code ?? undefined,
    }))
  );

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
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2">
        <a href="/accounting/reports" class="text-sm text-muted-foreground hover:underline">Reports</a>
        <span class="text-muted-foreground">/</span>
        <h1 class="text-2xl font-bold tracking-tight">General Ledger Statement</h1>
      </div>
      <p class="text-xs text-muted-foreground mt-0.5">
        Detailed chronological transaction ledger for a specific account.
      </p>
    </div>
    {#if data.selectedAccount}
      <a href="/accounting/reports/ledger/print?accountId={data.selectedAccountId}&from={data.fromDate}&to={data.toDate}">
        <Button variant="outline" size="sm" class="flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-4 w-4" />
          <span>Print Statement</span>
        </Button>
      </a>
    {/if}
  </div>

  <!-- Account & Date Range Filter Bar -->
  <Card.Root class="p-4 bg-muted/20">
    <form method="GET" class="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
      <div class="space-y-1">
        <label for="accountId" class="text-xs font-semibold text-muted-foreground">Select Ledger Account:</label>
        <Combobox
          id="accountId"
          name="accountId"
          options={accountOptions}
          bind:value={selectedAccountId}
          placeholder="Select ledger account..."
          searchPlaceholder="Search account or code..."
          class="h-9 text-xs font-semibold"
        />
      </div>

      <div class="space-y-1">
        <label for="from" class="text-xs font-semibold text-muted-foreground">From Date:</label>
        <Input id="from" type="date" name="from" value={data.fromDate} class="h-9 text-xs" />
      </div>

      <div class="space-y-1">
        <label for="to" class="text-xs font-semibold text-muted-foreground">To Date:</label>
        <Input id="to" type="date" name="to" value={data.toDate} class="h-9 text-xs" />
      </div>

      <div>
        <Button type="submit" class="w-full h-9 text-xs font-medium">Generate Statement</Button>
      </div>
    </form>
  </Card.Root>

  {#if data.selectedAccount}
    <!-- Account Summary Stats -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <Card.Root class="p-4">
        <span class="text-xs text-muted-foreground uppercase font-semibold">Opening Balance</span>
        <div class="text-lg font-mono font-bold mt-1">
          {formatCurrency(data.openingBalance)}
        </div>
      </Card.Root>
      <Card.Root class="p-4">
        <span class="text-xs text-muted-foreground uppercase font-semibold">Period Debits</span>
        <div class="text-lg font-mono font-bold text-blue-600 mt-1">
          {formatCurrency(totalDebits)}
        </div>
      </Card.Root>
      <Card.Root class="p-4">
        <span class="text-xs text-muted-foreground uppercase font-semibold">Period Credits</span>
        <div class="text-lg font-mono font-bold text-amber-600 mt-1">
          {formatCurrency(totalCredits)}
        </div>
      </Card.Root>
      <Card.Root class="p-4">
        <span class="text-xs text-muted-foreground uppercase font-semibold">Closing Balance</span>
        <div class="text-lg font-mono font-bold text-primary mt-1">
          {formatCurrency(closingBalance)}
        </div>
      </Card.Root>
    </div>

    <!-- Ledger Entries Table -->
    <Card.Root>
      <Table.Root>
        <Table.Header>
          <Table.Row class="bg-muted/40">
            <Table.Head class="w-28">Date</Table.Head>
            <Table.Head class="w-36">Voucher</Table.Head>
            <Table.Head class="w-24">Type</Table.Head>
            <Table.Head>Narration / Particulars</Table.Head>
            <Table.Head class="text-right w-32">Debit (Dr)</Table.Head>
            <Table.Head class="text-right w-32">Credit (Cr)</Table.Head>
            <Table.Head class="text-right w-36">Running Balance</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          <!-- Opening Balance Row -->
          <Table.Row class="bg-muted/15 font-medium">
            <Table.Cell class="text-xs">{data.fromDate}</Table.Cell>
            <Table.Cell colspan={3} class="italic text-muted-foreground text-xs">
              Opening Balance Brought Forward
            </Table.Cell>
            <Table.Cell class="text-right font-mono text-xs">—</Table.Cell>
            <Table.Cell class="text-right font-mono text-xs">—</Table.Cell>
            <Table.Cell class="text-right font-mono text-xs font-bold">
              {formatCurrency(data.openingBalance)}
            </Table.Cell>
          </Table.Row>

          {#if data.ledgerEntries.length === 0}
            <Table.Row>
              <Table.Cell colspan={7} class="text-center py-8 text-muted-foreground text-xs">
                No posted transactions for this account in the specified date range.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.ledgerEntries as entry}
              <Table.Row>
                <Table.Cell class="text-xs font-medium">
                  {new Date(entry.date).toLocaleDateString()}
                </Table.Cell>
                <Table.Cell class="font-mono text-xs">
                  <a href={`/accounting/journals/${entry.journalId}`} class="text-primary hover:underline font-bold">
                    {entry.voucherNumber}
                  </a>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant="outline" class="text-[10px]">
                    {entry.voucherType.replace(/_/g, " ")}
                  </Badge>
                </Table.Cell>
                <Table.Cell class="text-xs">
                  <div>{entry.narration}</div>
                  {#if entry.remarks}
                    <div class="text-[11px] text-muted-foreground">{entry.remarks}</div>
                  {/if}
                </Table.Cell>
                <Table.Cell class="text-right font-mono text-xs text-blue-600 font-semibold">
                  {entry.debit > 0 ? formatCurrency(entry.debit) : "—"}
                </Table.Cell>
                <Table.Cell class="text-right font-mono text-xs text-amber-600 font-semibold">
                  {entry.credit > 0 ? formatCurrency(entry.credit) : "—"}
                </Table.Cell>
                <Table.Cell class="text-right font-mono text-xs font-bold text-foreground">
                  {formatCurrency(entry.runningBalance)}
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
        <Table.Footer>
          <Table.Row class="bg-muted/70 font-bold text-sm">
            <Table.Cell colspan={4} class="text-right uppercase">Closing Position</Table.Cell>
            <Table.Cell class="text-right font-mono text-blue-700">{formatCurrency(totalDebits)}</Table.Cell>
            <Table.Cell class="text-right font-mono text-amber-700">{formatCurrency(totalCredits)}</Table.Cell>
            <Table.Cell class="text-right font-mono text-primary">{formatCurrency(closingBalance)}</Table.Cell>
          </Table.Row>
        </Table.Footer>
      </Table.Root>
    </Card.Root>
  {/if}
</div>
