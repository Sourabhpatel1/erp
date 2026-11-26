<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();

  let searchQuery = $state("");
  let selectedType = $state<string>("ALL");
  let selectedStatus = $state<string>("ALL");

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

  const filteredDocs = $derived(
    data.docs.filter((d: any) => {
      const matchesType = selectedType === "ALL" || d.type === selectedType;
      const matchesStatus = selectedStatus === "ALL" || d.status === selectedStatus;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        d.number.toLowerCase().includes(q) ||
        d.vendorName.toLowerCase().includes(q) ||
        (d.journalNumber && d.journalNumber.toLowerCase().includes(q));
      return matchesType && matchesStatus && matchesSearch;
    })
  );

  const totalPosted = $derived(
    filteredDocs
      .filter((d: any) => d.type === "INVOICE" && d.status === "POSTED")
      .reduce((sum: number, d: any) => sum + d.totalAmount, 0)
  );

  const totalDraft = $derived(
    filteredDocs
      .filter((d: any) => d.status === "DRAFT")
      .reduce((sum: number, d: any) => sum + d.totalAmount, 0)
  );
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Procurement & Purchases</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Manage purchase orders, vendor bills, input tax credits, and warehouse stock inward receipts.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/purchase/new">
        <Button class="cursor-pointer">+ New Purchase Document</Button>
      </a>
    </div>
  </div>

  <!-- Messages -->
  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Purchase invoice posted. Accounting ledger and inventory stock updated automatically.
    </div>
  {/if}

  <!-- KPI Cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Incurred (Posted Bills)</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">
          {formatCurrency(totalPosted)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Procurement posted to General Ledger</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Pending Orders & Drafts</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
          {formatCurrency(totalDraft)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Unbilled purchase orders & draft bills</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Documents</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono">{data.docs.length}</div>
        <p class="text-xs text-muted-foreground mt-1">Quotations, orders & bills</p>
      </Card.Content>
    </Card.Root>
  </div>

  <!-- Filters -->
  <Card.Root>
    <Card.Content class="p-4">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <Input
            placeholder="Search document #, vendor, voucher..."
            bind:value={searchQuery}
          />
        </div>

        <div>
          <select
            bind:value={selectedType}
            class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
          >
            <option value="ALL">All Document Types</option>
            <option value="INVOICE">Purchase Bills</option>
            <option value="ORDER">Purchase Orders</option>
            <option value="QUOTATION">Quotations</option>
            <option value="RETURN">Purchase Returns</option>
          </select>
        </div>

        <div>
          <select
            bind:value={selectedStatus}
            class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="POSTED">Posted to GL</option>
            <option value="VOID">Void</option>
          </select>
        </div>
      </div>
    </Card.Content>
  </Card.Root>

  <!-- Purchase Documents Table -->
  <Card.Root>
    <Card.Content class="p-0">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Document #</Table.Head>
            <Table.Head>Type</Table.Head>
            <Table.Head>Date</Table.Head>
            <Table.Head>Vendor / Supplier</Table.Head>
            <Table.Head>Warehouse</Table.Head>
            <Table.Head class="text-right">Total Amount (₹)</Table.Head>
            <Table.Head class="text-center">Status</Table.Head>
            <Table.Head class="text-right">Actions</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if filteredDocs.length === 0}
            <Table.Row>
              <Table.Cell colspan={8} class="text-center py-8 text-muted-foreground">
                No purchase documents found matching the current filters.
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each filteredDocs as doc}
              <Table.Row>
                <Table.Cell class="font-mono font-semibold">
                  <a href="/purchase/{doc.id}" class="text-primary hover:underline">
                    {doc.number}
                  </a>
                  {#if doc.journalNumber}
                    <span class="block text-xs font-mono text-muted-foreground">
                      JV: {doc.journalNumber}
                    </span>
                  {/if}
                </Table.Cell>
                <Table.Cell>
                  <Badge variant="outline" class="font-mono text-xs">
                    {doc.type}
                  </Badge>
                </Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDate(doc.date)}
                </Table.Cell>
                <Table.Cell>
                  <div class="font-medium text-sm">{doc.vendorName}</div>
                </Table.Cell>
                <Table.Cell class="text-sm text-muted-foreground">
                  {doc.warehouseName || "—"}
                </Table.Cell>
                <Table.Cell class="text-right font-mono font-semibold text-primary">
                  {formatCurrency(doc.totalAmount)}
                </Table.Cell>
                <Table.Cell class="text-center">
                  {#if doc.status === "POSTED"}
                    <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400 font-mono text-xs">
                      POSTED
                    </Badge>
                  {:else if doc.status === "DRAFT"}
                    <Badge variant="secondary" class="font-mono text-xs">DRAFT</Badge>
                  {:else}
                    <Badge variant="outline" class="font-mono text-xs">{doc.status}</Badge>
                  {/if}
                </Table.Cell>
                <Table.Cell class="text-right">
                  <a href="/purchase/{doc.id}">
                    <Button variant="ghost" size="sm" class="text-xs">
                      View &rarr;
                    </Button>
                  </a>
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    </Card.Content>
  </Card.Root>
</div>
