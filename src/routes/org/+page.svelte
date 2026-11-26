<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { toast } from "svelte-sonner";
  import {
    Building2,
    PlusCircle,
    CheckCircle2,
    ArrowRight,
    MapPin,
    UserCheck,
    SlidersHorizontal,
    Building,
  } from "@lucide/svelte";

  let { data, form } = $props();

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
  });

  function formatDate(d: Date | string | null): string {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function formatOrgType(type: string): string {
    return type.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Organizations Directory</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Manage corporate entities, statutory GST credentials, registered addresses, and key contact persons.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/org/new">
        <Button class="flex items-center gap-1.5 cursor-pointer">
          <PlusCircle class="h-4 w-4" />
          <span>Create New Organization</span>
        </Button>
      </a>
    </div>
  </div>

  <Card.Root>
    <Card.Content class="p-0">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Organization Name</Table.Head>
            <Table.Head>Legal Entity Type</Table.Head>
            <Table.Head>GSTIN / Tax ID</Table.Head>
            <Table.Head>Default Address & Locations</Table.Head>
            <Table.Head>Default Contact Person</Table.Head>
            <Table.Head>Created</Table.Head>
            <Table.Head class="text-center">Status</Table.Head>
            <Table.Head class="text-right">Actions</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#if data.organizations.length === 0}
            <Table.Row>
              <Table.Cell colspan={8} class="text-center py-12 text-muted-foreground">
                <div class="flex flex-col items-center justify-center gap-2">
                  <Building2 class="h-8 w-8 text-muted-foreground/60" />
                  <p class="text-sm font-medium">No organizations found</p>
                  <a href="/org/new" class="mt-2">
                    <Button size="sm">Create New Organization</Button>
                  </a>
                </div>
              </Table.Cell>
            </Table.Row>
          {:else}
            {#each data.organizations as org}
              {@const isActive = org.id === data.activeOrgId}
              {@const defaultAddr = org.addresses.find((a: any) => a.isDefault) ?? org.addresses[0]}
              {@const defaultCont = org.contacts.find((c: any) => c.isDefault) ?? org.contacts[0]}
              <Table.Row class={isActive ? "bg-primary/5 font-medium" : "hover:bg-muted/40 transition-colors"}>
                <Table.Cell>
                  <a href="/org/{org.id}" class="group inline-flex flex-col">
                    <div class="font-bold text-base flex items-center gap-2 group-hover:text-primary transition-colors">
                      <Building2 class="h-4 w-4 text-primary shrink-0" />
                      <span>{org.name}</span>
                      {#if isActive}
                        <Badge variant="outline" class="bg-primary/10 text-primary border-primary/30 text-[10px] flex items-center gap-1">
                          <CheckCircle2 class="h-3 w-3" />
                          <span>Active</span>
                        </Badge>
                      {/if}
                    </div>
                    <span class="text-xs text-muted-foreground">ID: {org.id.slice(0, 8)}...</span>
                  </a>
                </Table.Cell>

                <Table.Cell class="text-sm text-muted-foreground">
                  {formatOrgType(org.type)}
                </Table.Cell>

                <Table.Cell class="font-mono text-xs">
                  {#if org.gstin}
                    <Badge variant="outline" class="font-mono text-xs font-semibold bg-muted/50">
                      {org.gstin}
                    </Badge>
                  {:else}
                    <span class="text-muted-foreground">Not Registered</span>
                  {/if}
                </Table.Cell>

                <!-- Addresses Column with direct manage link -->
                <Table.Cell class="text-xs">
                  {#if defaultAddr}
                    <div class="space-y-0.5">
                      <div class="flex items-center gap-1.5">
                        <span class="font-semibold text-foreground truncate max-w-[160px]">{defaultAddr.title}</span>
                        {#if defaultAddr.isDefault}
                          <Badge variant="outline" class="text-[9px] px-1 py-0 bg-primary/10 text-primary border-primary/30 font-medium">Default</Badge>
                        {/if}
                      </div>
                      <span class="text-muted-foreground text-[11px] block truncate max-w-[180px]">{defaultAddr.city}, {defaultAddr.state}</span>
                      <a
                        href="/org/{org.id}#addresses"
                        class="text-[11px] text-primary hover:underline inline-flex items-center gap-1 font-medium pt-0.5"
                      >
                        <MapPin class="h-3 w-3" />
                        <span>{org.addresses.length > 1 ? `Manage all ${org.addresses.length} addresses` : "Manage address"}</span>
                      </a>
                    </div>
                  {:else}
                    <a
                      href="/org/{org.id}#addresses"
                      class="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      <MapPin class="h-3 w-3" />
                      <span>+ Add Address</span>
                    </a>
                  {/if}
                </Table.Cell>

                <!-- Contacts Column with direct manage link -->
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
                        <span class="text-[11px] text-muted-foreground block truncate max-w-[160px]">{defaultCont.designation}</span>
                      {/if}
                      <a
                        href="/org/{org.id}#contacts"
                        class="text-[11px] text-primary hover:underline inline-flex items-center gap-1 font-medium pt-0.5"
                      >
                        <UserCheck class="h-3 w-3" />
                        <span>{org.contacts.length > 1 ? `Manage all ${org.contacts.length} contacts` : "Manage contact"}</span>
                      </a>
                    </div>
                  {:else}
                    <a
                      href="/org/{org.id}#contacts"
                      class="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      <UserCheck class="h-3 w-3" />
                      <span>+ Add Contact</span>
                    </a>
                  {/if}
                </Table.Cell>

                <Table.Cell class="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDate(org.createdAt)}
                </Table.Cell>

                <Table.Cell class="text-center">
                  {#if isActive}
                    <Badge class="bg-green-600 text-white font-mono text-[10px]">CURRENT</Badge>
                  {:else}
                    <Badge variant="secondary" class="font-mono text-[10px]">AVAILABLE</Badge>
                  {/if}
                </Table.Cell>

                <Table.Cell class="text-right">
                  <div class="flex items-center justify-end gap-2">
                    <a href="/org/{org.id}">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        class="text-xs h-7 px-2.5 flex items-center gap-1 cursor-pointer"
                        title="Manage organization profile, addresses and contacts"
                      >
                        <SlidersHorizontal class="h-3 w-3" />
                        <span>Manage</span>
                      </Button>
                    </a>

                    {#if isActive}
                      <Button variant="ghost" size="sm" disabled class="text-xs h-7 px-2">
                        Active
                      </Button>
                    {:else}
                      <a href="/org/switch?id={org.id}&redirectTo=/org">
                        <Button variant="default" size="sm" class="text-xs h-7 px-2 flex items-center gap-1 cursor-pointer">
                          <span>Switch</span>
                          <ArrowRight class="h-3 w-3" />
                        </Button>
                      </a>
                    {/if}
                  </div>
                </Table.Cell>
              </Table.Row>
            {/each}
          {/if}
        </Table.Body>
      </Table.Root>
    </Card.Content>
  </Card.Root>
</div>
