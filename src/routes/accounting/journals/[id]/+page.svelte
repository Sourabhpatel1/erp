<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { Printer } from "@lucide/svelte";

  let { data, form } = $props();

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
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-3">
      <a href="/accounting/journals">
        <Button variant="ghost" size="sm">← Back</Button>
      </a>
      <h1 class="text-2xl font-bold tracking-tight">Voucher #{data.journal.number}</h1>
      {#if data.journal.status === "POSTED"}
        <Badge variant="default">POSTED</Badge>
      {:else if data.journal.status === "DRAFT"}
        <Badge variant="secondary">DRAFT</Badge>
      {:else}
        <Badge variant="destructive">VOID</Badge>
      {/if}
    </div>

    <div class="flex items-center gap-2">
      <a href="/accounting/journals/{data.journal.id}/print">
        <Button variant="outline" size="sm" class="flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-4 w-4" />
          <span>Print Voucher</span>
        </Button>
      </a>

      {#if data.journal.status === "DRAFT"}
        <a href="/accounting/journals/{data.journal.id}/edit">
          <Button variant="outline" size="sm">Edit Draft</Button>
        </a>
        <form method="POST" action="?/post" use:enhance>
          <Button type="submit">Post Voucher</Button>
        </form>
        <form method="POST" action="?/void" use:enhance>
          <Button type="submit" variant="destructive" size="sm">Cancel Draft</Button>
        </form>
      {:else if data.journal.status === "POSTED"}
        <form method="POST" action="?/void" use:enhance>
          <Button type="submit" variant="destructive">Void & Reverse</Button>
        </form>
      {/if}
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if data.reversedBy}
    <div class="rounded-lg border p-4 bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-300 text-sm flex items-center justify-between">
      <span>
        ⚠ This voucher was voided and reversed by voucher
        <a href={`/accounting/journals/${data.reversedBy.id}`} class="font-bold underline ml-1 font-mono">
          {data.reversedBy.number}
        </a>.
      </span>
    </div>
  {/if}

  {#if data.journal.reversesJournalId}
    <div class="rounded-lg border p-4 bg-muted/40 text-sm">
      ℹ This is an automated reversal voucher for voucher
      <a href={`/accounting/journals/${data.journal.reversesJournalId}`} class="font-bold underline ml-1">
        previous voucher
      </a>.
    </div>
  {/if}

  <Card.Root class="p-6 space-y-6">
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
      <div>
        <span class="text-xs text-muted-foreground uppercase font-semibold">Voucher Type</span>
        <div class="font-medium">{data.journal.type.replace(/_/g, " ")}</div>
      </div>
      <div>
        <span class="text-xs text-muted-foreground uppercase font-semibold">Voucher Date</span>
        <div class="font-medium">{new Date(data.journal.date).toLocaleDateString()}</div>
      </div>
      <div>
        <span class="text-xs text-muted-foreground uppercase font-semibold">Posting Timestamp</span>
        <div class="font-medium text-xs">
          {data.journal.postedAt ? new Date(data.journal.postedAt).toLocaleString() : "Not posted"}
        </div>
      </div>
      <div>
        <span class="text-xs text-muted-foreground uppercase font-semibold">Reference Document</span>
        <div class="font-medium font-mono text-xs">{data.journal.referenceDoc ?? "—"}</div>
      </div>
    </div>

    <div class="pt-2 border-t">
      <span class="text-xs text-muted-foreground uppercase font-semibold">Narration</span>
      <p class="text-sm font-medium mt-0.5">{data.journal.narration}</p>
    </div>

    <!-- Line items table -->
    <div class="pt-2 border-t space-y-2">
      <h3 class="text-sm font-bold uppercase tracking-wider text-muted-foreground">Entries Breakdown</h3>
      <div class="rounded-lg border overflow-hidden">
        <Table.Root>
          <Table.Header>
            <Table.Row class="bg-muted/40">
              <Table.Head class="w-28">Code</Table.Head>
              <Table.Head>Account</Table.Head>
              <Table.Head>Remarks</Table.Head>
              <Table.Head class="text-right w-36">Debit (Dr)</Table.Head>
              <Table.Head class="text-right w-36">Credit (Cr)</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.lines as line}
              <Table.Row>
                <Table.Cell class="font-mono text-xs">{line.accountCode ?? "—"}</Table.Cell>
                <Table.Cell class="font-medium">{line.accountName}</Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">{line.remarks ?? "—"}</Table.Cell>
                <Table.Cell class="text-right font-mono text-xs font-semibold text-blue-600">
                  {line.entryType === "DEBIT" ? formatCurrency(line.amount) : "—"}
                </Table.Cell>
                <Table.Cell class="text-right font-mono text-xs font-semibold text-amber-600">
                  {line.entryType === "CREDIT" ? formatCurrency(line.amount) : "—"}
                </Table.Cell>
              </Table.Row>
            {/each}
          </Table.Body>
          <Table.Footer>
            <Table.Row class="font-bold bg-muted/60 text-sm">
              <Table.Cell colspan={3} class="text-right">Grand Total</Table.Cell>
              <Table.Cell class="text-right font-mono text-blue-700">{formatCurrency(totalDebits)}</Table.Cell>
              <Table.Cell class="text-right font-mono text-amber-700">{formatCurrency(totalCredits)}</Table.Cell>
            </Table.Row>
          </Table.Footer>
        </Table.Root>
      </div>
    </div>
  </Card.Root>
</div>
