<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { toast } from "svelte-sonner";
  import { Building2, Sparkles, ArrowLeft, Check, MapPin, UserCheck } from "@lucide/svelte";
  import type { StateName } from "$lib/validation-schemas/states";

  let { data, form } = $props();
  let hasGst = $state(false);
  let isSubmitting = $state(false);
  let showAddressSection = $state(false);
  let showContactSection = $state(false);
  let formState = $state<StateName>("Maharashtra");

  const stateNames = $derived(Object.keys(data.indiaStates ?? {}) as StateName[]);
  const districtOptions = $derived(
    data.indiaStates?.[formState]?.districts ?? []
  );

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
  });

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April (Standard India FY Start)" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];
</script>

<div class="max-w-3xl mx-auto py-8 px-4 space-y-4">
  <div class="flex items-center gap-2">
    <a href="/org" class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
      <ArrowLeft class="h-3.5 w-3.5" />
      <span>Back to Organizations</span>
    </a>
  </div>

  <Card.Root class="w-full shadow-lg border-border">
    <Card.Header class="space-y-1">
      <div class="flex items-center gap-2">
        <Building2 class="h-6 w-6 text-primary" />
        <Card.Title class="text-2xl font-bold tracking-tight">Create Organization</Card.Title>
      </div>
      <Card.Description>
        Set up a new company or legal entity in your ERP workspace.
      </Card.Description>
    </Card.Header>

    <form
      method="POST"
      use:enhance={() => {
        isSubmitting = true;
        return async ({ result, update }) => {
          isSubmitting = false;
          await update();
          if (result.type === "failure" && result.data && "error" in result.data) {
            toast.error(String(result.data.error));
          } else if (result.type === "error") {
            toast.error("Failed to create organization.");
          }
        };
      }}
    >
      <Card.Content class="space-y-4">
        {#if form?.error}
          <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
            {form.error}
          </div>
        {/if}

        <div class="space-y-2">
          <Label for="name">Company / Organization Legal Name *</Label>
          <Input
            id="name"
            name="name"
            type="text"
            placeholder="e.g. Acme Innovations Pvt Ltd"
            required
          />
        </div>

        <div class="space-y-2">
          <Label for="type">Entity Legal Constitution *</Label>
          <select
            id="type"
            name="type"
            required
            class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
          >
            {#each data.organizationTypes as orgType}
              <option value={orgType}>
                {orgType.replace(/_/g, " ")}
              </option>
            {/each}
          </select>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="emailAddress">Official Email Address</Label>
            <Input id="emailAddress" name="emailAddress" type="email" placeholder="accounts@company.com" />
          </div>
          <div class="space-y-2">
            <Label for="contactNumber">Contact Phone Number</Label>
            <Input id="contactNumber" name="contactNumber" type="tel" placeholder="+91 98765 43210" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="fyStartMonth">Financial Year Start Month</Label>
            <select
              id="fyStartMonth"
              name="fyStartMonth"
              class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
            >
              {#each months as m}
                <option value={m.value} selected={m.value === 4}>{m.label}</option>
              {/each}
            </select>
          </div>
          <div class="space-y-2">
            <Label for="fyEndMonth">Financial Year End Month</Label>
            <select
              id="fyEndMonth"
              name="fyEndMonth"
              class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
            >
              {#each months as m}
                <option value={m.value} selected={m.value === 3}>{m.label}</option>
              {/each}
            </select>
          </div>
        </div>

        <!-- GST Section -->
        <div class="rounded-lg border p-4 space-y-3 bg-muted/30">
          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              name="hasGst"
              bind:checked={hasGst}
              class="rounded border-input text-primary focus:ring-primary h-4 w-4"
            />
            <span class="text-sm font-medium">This organization is registered under Indian GST</span>
          </label>

          {#if hasGst}
            <div class="space-y-2 pt-2">
              <Label for="gstin">15-Digit GSTIN Number *</Label>
              <Input
                id="gstin"
                name="gstin"
                type="text"
                placeholder="27AAAAA0000A1Z5"
                maxlength={15}
                required={hasGst}
                class="uppercase font-mono"
              />
            </div>
          {/if}
        </div>

        <!-- Collapsible Address Section -->
        <div class="rounded-lg border p-4 space-y-3 bg-muted/20">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <MapPin class="h-4 w-4 text-primary" />
              <span class="text-sm font-semibold">Registered Corporate Address (Optional)</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onclick={() => (showAddressSection = !showAddressSection)}
              class="text-xs h-7"
            >
              {showAddressSection ? "Hide Address" : "+ Add Address Details"}
            </Button>
          </div>

          {#if showAddressSection}
            <div class="space-y-3 pt-2 border-t border-border">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="space-y-1">
                  <Label for="addressTitle" class="text-xs">Address Label / Title</Label>
                  <Input id="addressTitle" name="addressTitle" placeholder="e.g. Registered Head Office" class="h-8 text-xs" />
                </div>
                <div class="space-y-1">
                  <Label for="address" class="text-xs">Street Address</Label>
                  <Input id="address" name="address" placeholder="Premises, Street, Area" class="h-8 text-xs" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div class="space-y-1">
                  <Label for="state" class="text-xs">State / UT</Label>
                  <select id="state" name="state" bind:value={formState} class="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs">
                    {#each stateNames as st}
                      <option value={st}>{st}</option>
                    {/each}
                  </select>
                </div>
                <div class="space-y-1">
                  <Label for="district" class="text-xs">District</Label>
                  <select id="district" name="district" class="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs">
                    {#each districtOptions as dist}
                      <option value={dist}>{dist}</option>
                    {/each}
                  </select>
                </div>
                <div class="space-y-1">
                  <Label for="city" class="text-xs">City</Label>
                  <Input id="city" name="city" placeholder="e.g. Mumbai" class="h-8 text-xs" />
                </div>
                <div class="space-y-1">
                  <Label for="postalCode" class="text-xs">PIN Code</Label>
                  <Input id="postalCode" name="postalCode" placeholder="400001" class="h-8 text-xs" />
                </div>
              </div>
            </div>
          {/if}
        </div>

        <!-- Collapsible Contact Person Section -->
        <div class="rounded-lg border p-4 space-y-3 bg-muted/20">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <UserCheck class="h-4 w-4 text-primary" />
              <span class="text-sm font-semibold">Primary Contact Person (Optional)</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onclick={() => (showContactSection = !showContactSection)}
              class="text-xs h-7"
            >
              {showContactSection ? "Hide Contact" : "+ Add Contact Person"}
            </Button>
          </div>

          {#if showContactSection}
            <div class="space-y-3 pt-2 border-t border-border">
              <div class="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div class="space-y-1">
                  <Label for="contactSalutation" class="text-xs">Salutation</Label>
                  <select id="contactSalutation" name="contactSalutation" class="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs">
                    {#each data.salutations as sal}
                      <option value={sal}>{sal}</option>
                    {/each}
                  </select>
                </div>
                <div class="space-y-1 sm:col-span-2">
                  <Label for="contactName" class="text-xs">Full Name</Label>
                  <Input id="contactName" name="contactName" placeholder="e.g. Vikram Sharma" class="h-8 text-xs" />
                </div>
                <div class="space-y-1 sm:col-span-2">
                  <Label for="contactDesignation" class="text-xs">Designation</Label>
                  <Input id="contactDesignation" name="contactDesignation" placeholder="e.g. Managing Director" class="h-8 text-xs" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="space-y-1">
                  <Label for="contactEmail" class="text-xs">Email Address</Label>
                  <Input id="contactEmail" name="contactEmail" type="email" placeholder="vikram@company.com" class="h-8 text-xs" />
                </div>
                <div class="space-y-1">
                  <Label for="contactPhone" class="text-xs">Phone Number</Label>
                  <Input id="contactPhone" name="contactPhone" placeholder="+91 98765 43210" class="h-8 text-xs" />
                </div>
              </div>
            </div>
          {/if}
        </div>

        <!-- Optional Seeding Section -->
        <div class="rounded-lg border p-4 bg-primary/5 border-primary/20 space-y-2">
          <label class="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              name="seedTemplates"
              checked={true}
              class="rounded border-input text-primary focus:ring-primary h-4 w-4 mt-0.5"
            />
            <div>
              <div class="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Sparkles class="h-4 w-4 text-primary" />
                <span>Initialize with Standard Accounting & Indian GST Templates (Recommended)</span>
              </div>
              <div class="text-xs text-muted-foreground mt-0.5">
                Automatically provisions a complete double-entry Chart of Accounts (Cash, Bank, Debtors, Creditors, Sales, Purchases, P&L Ledgers), standard measurement units, and Indian GST tax masters (0%, 5%, 12%, 18%, 28%).
              </div>
            </div>
          </label>
        </div>
      </Card.Content>

      <Card.Footer class="pt-4 flex justify-end gap-3">
        <a href="/org">
          <Button type="button" variant="outline">Cancel</Button>
        </a>
        <Button type="submit" disabled={isSubmitting} class="flex items-center gap-1.5">
          <Check class="h-4 w-4" />
          <span>{isSubmitting ? "Creating..." : "Create Organization"}</span>
        </Button>
      </Card.Footer>
    </form>
  </Card.Root>
</div>
