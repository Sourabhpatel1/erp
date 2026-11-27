<script lang="ts">
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { toast } from "svelte-sonner";
  import {
    Users,
    Building,
    PlusCircle,
    MapPin,
    UserCheck,
    Trash2,
    SlidersHorizontal,
    Search,
    ExternalLink,
    Star,
  } from "@lucide/svelte";

  let { data, form } = $props();

  const activeTab = $derived(
    page.url.searchParams.get("tab") === "vendors" ? "vendors" : "customers"
  );

  let searchQuery = $state("");

  const displayedList = $derived(
    activeTab === "customers" ? data.customers : data.vendors
  );

  const filteredList = $derived(
    displayedList.filter((item) => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(query) ||
        (item.code && item.code.toLowerCase().includes(query)) ||
        (item.gstin && item.gstin.toLowerCase().includes(query))
      );
    })
  );

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
  });
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Top Header Section -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Parties & Business Partners</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Manage customer accounts, approved vendors, multiple billing/shipping addresses, and contact persons.
      </p>
    </div>
    <div class="flex items-center gap-3">
      {#if activeTab === "customers"}
        <a href="/parties/customers/new">
          <Button class="flex items-center gap-1.5 cursor-pointer">
            <PlusCircle class="h-4 w-4" />
            <span>Add New Customer</span>
          </Button>
        </a>
      {:else}
        <a href="/parties/vendors/new">
          <Button class="flex items-center gap-1.5 cursor-pointer">
            <PlusCircle class="h-4 w-4" />
            <span>Add New Vendor</span>
          </Button>
        </a>
      {/if}
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <!-- Tab Bar & Search -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div class="flex items-center gap-2">
      <a
        href="?tab=customers"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer {activeTab === 'customers'
          ? 'bg-primary text-primary-foreground shadow-xs'
          : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
      >
        <Users class="h-4 w-4" />
        <span>Customers Directory ({data.customers.length})</span>
      </a>
      <a
        href="?tab=vendors"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer {activeTab === 'vendors'
          ? 'bg-primary text-primary-foreground shadow-xs'
          : 'bg-muted text-muted-foreground hover:bg-muted/80'}"
      >
        <Building class="h-4 w-4" />
        <span>Vendors Directory ({data.vendors.length})</span>
      </a>
    </div>

    <div class="w-full sm:w-72 relative">
      <Search class="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
      <Input
        type="search"
        placeholder={`Search ${activeTab}...`}
        bind:value={searchQuery}
        class="h-9 pl-9"
      />
    </div>
  </div>

  <!-- Parties Table -->
  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.Head class="w-24">Code</Table.Head>
          <Table.Head>Legal Business Name</Table.Head>
          <Table.Head>GST Registration</Table.Head>
          <Table.Head>Default Address & Locations</Table.Head>
          <Table.Head>Default Contact Person</Table.Head>
          <Table.Head class="text-right">Balance (₹)</Table.Head>
          <Table.Head class="text-right w-52">Actions</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#if filteredList.length === 0}
          <Table.Row>
            <Table.Cell colspan={7} class="text-center py-12 text-muted-foreground">
              <div class="flex flex-col items-center justify-center gap-2">
                {#if activeTab === "customers"}
                  <Users class="h-8 w-8 text-muted-foreground/60" />
                  <p class="text-sm font-medium">No customers registered yet</p>
                  <a href="/parties/customers/new" class="mt-2">
                    <Button size="sm">Register First Customer</Button>
                  </a>
                {:else}
                  <Building class="h-8 w-8 text-muted-foreground/60" />
                  <p class="text-sm font-medium">No vendors registered yet</p>
                  <a href="/parties/vendors/new" class="mt-2">
                    <Button size="sm">Register First Vendor</Button>
                  </a>
                {/if}
              </div>
            </Table.Cell>
          </Table.Row>
        {:else}
          {#each filteredList as item}
            {@const defaultAddr = item.addresses.find((a: any) => a.isDefault) ?? item.addresses[0]}
            {@const defaultCont = item.contacts.find((c: any) => c.isDefault) ?? item.contacts[0]}
            {@const profileHref = activeTab === "customers" ? `/parties/customers/${item.id}` : `/parties/vendors/${item.id}`}
            <Table.Row class="hover:bg-muted/40 transition-colors">
              <Table.Cell class="font-mono text-xs">{item.code ?? "—"}</Table.Cell>

              <Table.Cell>
                <a href={profileHref} class="group inline-flex flex-col">
                  <div class="font-bold text-foreground text-sm flex items-center gap-1.5 group-hover:text-primary transition-colors">
                    {#if activeTab === "customers"}
                      <Users class="h-3.5 w-3.5 text-primary shrink-0" />
                    {:else}
                      <Building class="h-3.5 w-3.5 text-primary shrink-0" />
                    {/if}
                    <span>{item.name}</span>
                  </div>
                  <div class="text-xs text-muted-foreground">{item.type.replace(/_/g, " ")}</div>
                </a>
              </Table.Cell>

              <Table.Cell>
                {#if item.gstRegistration && item.gstin}
                  <Badge variant="outline" class="font-mono text-xs font-semibold bg-muted/50">
                    {item.gstin}
                  </Badge>
                {:else}
                  <span class="text-xs text-muted-foreground">Unregistered</span>
                {/if}
              </Table.Cell>

              <!-- Addresses Column -->
              <Table.Cell class="text-xs">
                {#if defaultAddr}
                  <div class="space-y-0.5">
                    <div class="flex items-center gap-1.5">
                      <span class="font-semibold text-foreground truncate max-w-[180px]">{defaultAddr.title}</span>
                      {#if defaultAddr.isDefault}
                        <Badge variant="outline" class="text-[9px] px-1 py-0 bg-primary/10 text-primary border-primary/30 font-medium">Default</Badge>
                      {/if}
                    </div>
                    <div class="text-muted-foreground text-[11px] truncate max-w-[200px]">
                      {defaultAddr.city}, {defaultAddr.state}
                    </div>
                    <a
                      href="{profileHref}#addresses"
                      class="text-[11px] text-primary hover:underline inline-flex items-center gap-1 font-medium pt-0.5"
                    >
                      <MapPin class="h-3 w-3" />
                      <span>{item.addresses.length > 1 ? `Manage all ${item.addresses.length} addresses` : "Manage address"}</span>
                    </a>
                  </div>
                {:else}
                  <a
                    href="{profileHref}#addresses"
                    class="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    <MapPin class="h-3 w-3" />
                    <span>+ Add Address</span>
                  </a>
                {/if}
              </Table.Cell>

              <!-- Contacts Column -->
              <Table.Cell class="text-xs">
                {#if defaultCont}
                  <div class="space-y-0.5">
                    <div class="flex items-center gap-1.5">
                      <span class="font-semibold text-foreground">{defaultCont.salutation} {defaultCont.name}</span>
                      {#if defaultCont.isDefault}
                        <Badge variant="outline" class="text-[9px] px-1 py-0 bg-primary/10 text-primary border-primary/30 font-medium">Default</Badge>
                      {/if}
                    </div>
                    {#if defaultCont.designation}
                      <span class="text-[11px] text-muted-foreground block truncate max-w-[180px]">{defaultCont.designation}</span>
                    {/if}
                    {#if defaultCont.contactNumber || defaultCont.emailAddress}
                      <span class="text-[10px] text-muted-foreground font-mono block truncate max-w-[180px]">{defaultCont.contactNumber || defaultCont.emailAddress}</span>
                    {/if}
                    <a
                      href="{profileHref}#contacts"
                      class="text-[11px] text-primary hover:underline inline-flex items-center gap-1 font-medium pt-0.5"
                    >
                      <UserCheck class="h-3 w-3" />
                      <span>{item.contacts.length > 1 ? `Manage all ${item.contacts.length} contacts` : "Manage contact"}</span>
                    </a>
                  </div>
                {:else}
                  <a
                    href="{profileHref}#contacts"
                    class="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    <UserCheck class="h-3 w-3" />
                    <span>+ Add Contact</span>
                  </a>
                {/if}
              </Table.Cell>

              <!-- Balance Column -->
              <Table.Cell class="text-right font-mono text-xs font-semibold whitespace-nowrap">
                {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format((item.balance || 0) / 100)}
              </Table.Cell>

              <!-- Actions Column -->
              <Table.Cell class="text-right">
                <div class="flex items-center justify-end gap-1.5">
                  <a href="{profileHref}#ledger">
                    <Button type="button" variant="ghost" size="sm" class="text-xs h-7 px-2 text-primary cursor-pointer">
                      Ledger
                    </Button>
                  </a>
                  <a href={profileHref}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      class="text-xs h-7 px-2.5 flex items-center gap-1.5 cursor-pointer"
                      title="Manage details, addresses, and contacts"
                    >
                      <SlidersHorizontal class="h-3 w-3" />
                      <span>Manage</span>
                    </Button>
                  </a>

                  <form
                    method="POST"
                    action={activeTab === "customers" ? "?/deleteCustomer" : "?/deleteVendor"}
                    use:enhance={() => {
                      return async ({ result, update }) => {
                        await update();
                        if (result.type === "success") {
                          toast.success(`${activeTab === "customers" ? "Customer" : "Vendor"} deleted.`);
                        }
                      };
                    }}
                    class="inline"
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      class="text-destructive hover:bg-destructive/10 text-xs h-7 px-2 cursor-pointer"
                      title="Delete partner"
                    >
                      <Trash2 class="h-3 w-3 mr-0.5" />
                      <span>Delete</span>
                    </Button>
                  </form>
                </div>
              </Table.Cell>
            </Table.Row>
          {/each}
        {/if}
      </Table.Body>
    </Table.Root>
  </Card.Root>
</div>
