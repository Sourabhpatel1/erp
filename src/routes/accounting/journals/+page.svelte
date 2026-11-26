<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { toast } from "svelte-sonner";
  import { ReceiptText, PlusCircle, FileText, Search, CheckCircle2 } from "@lucide/svelte";

  let { data, form } = $props();

  let statusFilter = $state<string>("ALL");
  let typeFilter = $state<string>("ALL");
  let searchQuery = $state("");

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
    if (form?.success) {
      toast.success("Journal voucher updated successfully.");
    }
  });

  const filteredJournals = $derived(
    data.journals.filter((j) => {
      const matchesStatus = statusFilter === "ALL" || j.status === statusFilter;
      const matchesType = typeFilter === "ALL" || j.type === typeFilter;
      const matchesQuery =
        !searchQuery ||
        j.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        j.narration.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesType && matchesQuery;
    })
  );

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">General Journal Vouchers</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Double-entry bookkeeping vouchers: Payments, Receipts, Contra, and General Adjustments.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/accounting/reports">
        <Button variant="outline" class="flex items-center gap-1.5">
          <FileText class="h-4 w-4" />
          <span>Financial Reports</span>
        </Button>
      </a>
      <a href="/accounting/journals/new">
        <Button class="flex items-center gap-1.5">
          <PlusCircle class="h-4 w-4" />
          <span>New Voucher</span>
        </Button>
      </a>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20 flex items-center gap-2">
      <CheckCircle2 class="h-4 w-4" />
      <span>Journal updated successfully.</span>
    </div>
  {/if}

  <!-- Filters Bar -->
  <Card.Root class="p-4">
    <div class="flex flex-col sm:flex-row gap-4">
      <div class="relative flex-1">
        <Search class="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search voucher number or narration..."
          bind:value={searchQuery}
          class="pl-9 h-9"
        />
      </div>

      <div class="flex gap-2">
        <select
          bind:value={typeFilter}
          class="h-9 px-3 rounded-md border border-input bg-background text-sm cursor-pointer"
        >
          <option value="ALL">All Voucher Types</option>
          <option value="JOURNAL">Standard Journal (JV)</option>
          <option value="PAYMENT">Payment Voucher (PV)</option>
          <option value="RECEIPT">Receipt Voucher (RV)</option>
          <option value="CONTRA">Contra Entry (CV)</option>
        </select>

        <select
          bind:value={statusFilter}
          class="h-9 px-3 rounded-md border border-input bg-background text-sm cursor-pointer"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="POSTED">Posted</option>
          <option value="VOID">Voided</option>
        </select>
      </div>
    </div>
  </Card.Root>

  <!-- Journals Table -->
  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.Head class="w-36">Voucher #</Table.Head>
          <Table.Head class="w-28">Date</Table.Head>
          <Table.Head class="w-28">Type</Table.Head>
          <Table.Head>Narration / Description</Table.Head>
          <Table.Head class="text-right w-36">Total Amount</Table.Head>
          <Table.Head class="text-center w-24">Status</Table.Head>
          <Table.Head class="text-right w-24">Actions</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#if filteredJournals.length === 0}
          <Table.Row>
            <Table.Cell colspan={7} class="text-center py-8 text-muted-foreground">
              No journal vouchers found.
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each filteredJournals as j}
            <Table.Row>
              <Table.Cell class="font-mono text-xs font-bold">
                <a href="/accounting/journals/{j.id}" class="hover:underline text-primary flex items-center gap-1.5">
                  <ReceiptText class="h-3.5 w-3.5" />
                  <span>{j.number}</span>
                </a>
              </Table.Cell>
              <Table.Cell class="text-xs text-muted-foreground">
                {new Date(j.date).toLocaleDateString("en-IN", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </Table.Cell>
              <Table.Cell>
                <Badge variant="outline" class="text-[10px]">
                  {j.type}
                </Badge>
              </Table.Cell>
              <Table.Cell class="text-sm">
                <div class="line-clamp-1">{j.narration}</div>
                {#if j.referenceDoc}
                  <div class="text-[11px] text-muted-foreground">Ref: {j.referenceDoc}</div>
                {/if}
              </Table.Cell>
              <Table.Cell class="text-right font-mono font-bold text-sm">
                {formatCurrency(j.totalAmount)}
              </Table.Cell>
              <Table.Cell class="text-center">
                {#if j.status === "POSTED"}
                  <Badge variant="default">POSTED</Badge>
                {:else if j.status === "DRAFT"}
                  <Badge variant="secondary">DRAFT</Badge>
                {:else}
                  <Badge variant="destructive">VOID</Badge>
                {/if}
              </Table.Cell>
              <Table.Cell class="text-right space-x-1">
                {#if j.status === "DRAFT"}
                  <form method="POST" action="?/postJournal" use:enhance class="inline">
                    <input type="hidden" name="journalId" value={j.id} />
                    <Button type="submit" size="sm" class="h-7 text-xs px-2 cursor-pointer">Post</Button>
                  </form>
                {:else if j.status === "POSTED"}
                  <form method="POST" action="?/voidJournal" use:enhance class="inline">
                    <input type="hidden" name="journalId" value={j.id} />
                    <Button type="submit" variant="ghost" size="sm" class="text-destructive hover:bg-destructive/10 h-7 text-xs px-2 cursor-pointer">
                      Void
                    </Button>
                  </form>
                {/if}
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}
      </Table.Body>
    </Table.Root>
  </Card.Root>
</div>
