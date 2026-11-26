<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { Badge } from "$lib/components/ui/badge";
  import { toast } from "svelte-sonner";
  import {
    PlusCircle,
    Search,
    Trash2,
    BookOpen,
    Pencil,
    FileSpreadsheet,
    Power,
    MoreHorizontal,
  } from "@lucide/svelte";

  let { data, form } = $props();

  let selectedFilter = $state<string>("ALL");
  let searchQuery = $state<string>("");

  const filteredAccounts = $derived(
    data.accounts.filter((acc) => {
      const matchesType = selectedFilter === "ALL" || acc.type === selectedFilter;
      const matchesQuery =
        !searchQuery ||
        acc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (acc.code && acc.code.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesType && matchesQuery;
    })
  );

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
  });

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
      <h1 class="text-3xl font-bold tracking-tight">Chart of Accounts</h1>
      <p class="text-sm text-muted-foreground mt-1">
        General Ledger accounts structure and financial classification.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/accounting/accounts/new">
        <Button class="flex items-center gap-1.5 cursor-pointer">
          <PlusCircle class="h-4 w-4" />
          <span>New Account / Group</span>
        </Button>
      </a>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <!-- Filters & Search Toolbar -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <!-- Type Filter Pills -->
    <div class="flex items-center gap-1.5 flex-wrap">
      {#each ["ALL", ...data.rootAccountTypes] as typeOption}
        <button
          type="button"
          class="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer {selectedFilter === typeOption
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
          onclick={() => (selectedFilter = typeOption)}
        >
          {typeOption}
        </button>
      {/each}
    </div>

    <!-- Search Input -->
    <div class="w-full sm:w-64 relative">
      <Search class="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Search accounts or code..."
        bind:value={searchQuery}
        class="h-9 pl-9"
      />
    </div>
  </div>

  <!-- Accounts Table -->
  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.Head class="w-24">Code</Table.Head>
          <Table.Head>Account Name</Table.Head>
          <Table.Head>Type</Table.Head>
          <Table.Head>Category</Table.Head>
          <Table.Head class="text-center">Kind</Table.Head>
          <Table.Head class="text-center">Normal</Table.Head>
          <Table.Head class="text-right">Running Balance (₹)</Table.Head>
          <Table.Head class="text-center">Status</Table.Head>
          <Table.Head class="text-right">Actions</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#if filteredAccounts.length === 0}
          <Table.Row>
            <Table.Cell colspan={9} class="text-center py-10 text-muted-foreground">
              <div class="flex flex-col items-center gap-2">
                <BookOpen class="h-8 w-8 text-muted-foreground/50" />
                <p>No accounts match the selected filters.</p>
              </div>
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each filteredAccounts as acc}
            <Table.Row class={acc.isGroup ? "bg-muted/20 font-medium" : ""}>
              <Table.Cell class="font-mono text-xs">{acc.code ?? "—"}</Table.Cell>
              <Table.Cell>
                <div class="flex items-center gap-2">
                  {#if acc.isGroup}
                    <span class="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">GROUP</span>
                  {/if}
                  <span class={acc.isGroup ? "font-bold text-foreground" : "text-foreground"}>
                    {acc.name}
                  </span>
                </div>
                {#if acc.description}
                  <div class="text-[11px] text-muted-foreground mt-0.5">{acc.description}</div>
                {/if}
              </Table.Cell>
              <Table.Cell>
                <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {acc.type}
                </span>
              </Table.Cell>
              <Table.Cell class="text-xs text-muted-foreground">
                {acc.subType.replace(/_/g, " ")}
              </Table.Cell>
              <Table.Cell class="text-center">
                {#if acc.isGroup}
                  <Badge variant="secondary">Group</Badge>
                {:else}
                  <Badge variant="outline">Ledger</Badge>
                {/if}
              </Table.Cell>
              <Table.Cell class="text-center">
                <span class="text-xs font-mono font-semibold {acc.normalBalance === 'DEBIT' ? 'text-blue-600' : 'text-amber-600'}">
                  {acc.normalBalance}
                </span>
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-xs {acc.isGroup ? 'font-bold' : ''} {acc.balance === 0 ? 'text-muted-foreground' : acc.balance < 0 ? 'text-destructive font-semibold' : 'text-foreground font-semibold'}">
                {formatCurrency(acc.balance)}
              </Table.Cell>
              <Table.Cell class="text-center">
                <Badge variant={acc.isActive ? "default" : "destructive"}>
                  {acc.isActive ? "Active" : "Inactive"}
                </Badge>
              </Table.Cell>
              <Table.Cell class="text-right">
                <form
                  id="toggle-form-{acc.id}"
                  method="POST"
                  action="?/toggleActive"
                  use:enhance={() => {
                    return async ({ result, update }) => {
                      await update();
                      if (result.type === "success") {
                        toast.success(
                          acc.isActive ? "Account deactivated." : "Account activated."
                        );
                      }
                    };
                  }}
                  class="hidden"
                >
                  <input type="hidden" name="accountId" value={acc.id} />
                  <input type="hidden" name="nextActive" value={String(!acc.isActive)} />
                </form>

                <form
                  id="delete-form-{acc.id}"
                  method="POST"
                  action="?/deleteAccount"
                  use:enhance={() => {
                    return async ({ result, update }) => {
                      await update();
                      if (result.type === "success") {
                        toast.success("Account deleted.");
                      }
                    };
                  }}
                  class="hidden"
                >
                  <input type="hidden" name="accountId" value={acc.id} />
                </form>

                <DropdownMenu.Root>
                  <DropdownMenu.Trigger
                    class="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                    aria-label="Account actions"
                  >
                    <MoreHorizontal class="h-4 w-4" />
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Content align="end" class="w-48">
                    <DropdownMenu.Label class="text-xs font-semibold text-muted-foreground">
                      Actions
                    </DropdownMenu.Label>
                    <DropdownMenu.Separator />

                    {#if !acc.isGroup}
                      <DropdownMenu.Item class="p-0">
                        <a
                          href="/accounting/reports/ledger?accountId={acc.id}"
                          class="flex w-full items-center gap-2 px-2 py-1.5 text-xs cursor-pointer"
                        >
                          <FileSpreadsheet class="h-3.5 w-3.5 text-primary" />
                          <span>View General Ledger</span>
                        </a>
                      </DropdownMenu.Item>
                    {/if}

                    <DropdownMenu.Item class="p-0">
                      <a
                        href="/accounting/accounts/{acc.id}"
                        class="flex w-full items-center gap-2 px-2 py-1.5 text-xs cursor-pointer"
                      >
                        <Pencil class="h-3.5 w-3.5" />
                        <span>Edit Account Details</span>
                      </a>
                    </DropdownMenu.Item>

                    <DropdownMenu.Separator />

                    <DropdownMenu.Item
                      onSelect={() => {
                        const f = document.getElementById(`toggle-form-${acc.id}`) as HTMLFormElement | null;
                        f?.requestSubmit();
                      }}
                      class="flex items-center gap-2 text-xs cursor-pointer {acc.isActive
                        ? 'text-amber-600 focus:text-amber-600'
                        : 'text-green-600 focus:text-green-600'}"
                    >
                      <Power class="h-3.5 w-3.5" />
                      <span>{acc.isActive ? "Deactivate Account" : "Activate Account"}</span>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item
                      onSelect={() => {
                        const f = document.getElementById(`delete-form-${acc.id}`) as HTMLFormElement | null;
                        f?.requestSubmit();
                      }}
                      class="flex items-center gap-2 text-xs text-destructive focus:text-destructive cursor-pointer"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                      <span>Delete Account</span>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Root>
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}
      </Table.Body>
    </Table.Root>
  </Card.Root>
</div>
