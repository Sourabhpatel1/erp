<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Badge } from "$lib/components/ui/badge";
  import { Combobox, type ComboboxOption } from "$lib/components/ui/combobox";
  import { toast } from "svelte-sonner";
  import {
    Users,
    MapPin,
    UserCheck,
    Plus,
    Trash2,
    ArrowLeft,
    Check,
    CheckCircle2,
    Phone,
    Mail,
    Building2,
    PlusCircle,
    Star,
    FileText,
  } from "@lucide/svelte";
  import type { StateName, DistrictName } from "$lib/validation-schemas/states";

  let { data, form } = $props();

  let isUpdating = $state(false);
  let isAddingAddress = $state(false);
  let isAddingContact = $state(false);
  let showNewAddressForm = $state(false);
  let showNewContactForm = $state(false);

  let hasGst = $state(data.customer.gstRegistration);
  let selectedAccountId = $state(data.customer.accountId ?? "");
  let newAddressState = $state<StateName>("Maharashtra");
  const stateNames = $derived(Object.keys(data.indiaStates) as StateName[]);
  const newAddressDistricts = $derived(data.indiaStates[newAddressState]?.districts ?? []);
  let newAddressDistrict = $state<string>("");

  $effect(() => {
    if (!newAddressDistrict || !(newAddressDistricts as readonly string[]).includes(newAddressDistrict)) {
      newAddressDistrict = newAddressDistricts[0] ?? "";
    }
  });

  const stateOptions = $derived<ComboboxOption[]>(stateNames.map((st) => ({ value: st, label: st })));
  const districtOptions = $derived<ComboboxOption[]>(newAddressDistricts.map((d) => ({ value: d, label: d })));
  const accountOptions = $derived<ComboboxOption[]>(
    data.accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      sublabel: acc.subType.replace(/_/g, " "),
      badge: acc.code ?? undefined,
    }))
  );

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
    if (form?.message) {
      toast.success(form.message);
    }
  });
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto pb-24">
  <!-- Top Navigation Breadcrumbs -->
  <div class="flex items-center gap-2 text-xs text-muted-foreground">
    <a href="/parties?tab=customers" class="inline-flex items-center gap-1 hover:text-foreground transition-colors">
      <ArrowLeft class="h-3.5 w-3.5" />
      <span>Customers Directory</span>
    </a>
    <span>/</span>
    <span class="text-foreground font-semibold">{data.customer.name}</span>
  </div>

  <!-- Header Area -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-3">
        <div class="p-2.5 rounded-lg bg-primary/10 text-primary">
          <Users class="h-6 w-6" />
        </div>
        <div>
          <h1 class="text-3xl font-bold tracking-tight text-foreground">{data.customer.name}</h1>
          <div class="flex items-center gap-2 mt-1">
            <Badge variant="outline" class="text-xs">{data.customer.type.replace(/_/g, " ")}</Badge>
            {#if data.customer.code}
              <span class="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">Code: {data.customer.code}</span>
            {/if}
            {#if data.customer.gstin}
              <Badge class="font-mono text-xs">{data.customer.gstin}</Badge>
            {/if}
          </div>
        </div>
      </div>
    </div>

    <div class="flex items-center gap-3">
      <a href="/sales/new">
        <Button class="flex items-center gap-1.5 shadow-xs">
          <FileText class="h-4 w-4" />
          <span>Create New Invoice</span>
        </Button>
      </a>
    </div>
  </div>

  <!-- Section 1: Customer Profile Details Form -->
  <Card.Root>
    <Card.Header class="pb-4 border-b">
      <Card.Title class="text-lg">Commercial & Statutory Profile</Card.Title>
      <Card.Description>Update legal name, GST registration status, and Chart of Accounts mapping.</Card.Description>
    </Card.Header>
    <Card.Content class="pt-5">
      <form
        method="POST"
        action="?/updateCustomer"
        use:enhance={() => {
          isUpdating = true;
          return async ({ update }) => {
            isUpdating = false;
            await update();
          };
        }}
        class="space-y-4"
      >
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="space-y-1.5 md:col-span-2">
            <Label for="name" class="text-xs font-semibold">Legal Business Name *</Label>
            <Input id="name" name="name" value={data.customer.name} required class="h-9" />
          </div>
          <div class="space-y-1.5">
            <Label for="code" class="text-xs font-semibold">Customer Code</Label>
            <Input id="code" name="code" value={data.customer.code ?? ""} class="h-9 font-mono" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <Label for="type" class="text-xs font-semibold">Constitution Type *</Label>
            <select
              id="type"
              name="type"
              class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs font-medium cursor-pointer"
            >
              {#each data.organizationTypes as orgType}
                <option value={orgType} selected={orgType === data.customer.type}>{orgType.replace(/_/g, " ")}</option>
              {/each}
            </select>
          </div>

          <div class="space-y-1.5">
            <Label for="accountId" class="text-xs font-semibold">Linked Sub-Ledger Account</Label>
            <select
              id="accountId"
              name="accountId"
              class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs font-medium cursor-pointer"
            >
              {#each data.accounts as acc}
                <option value={acc.id} selected={acc.id === data.customer.accountId}>
                  {acc.code ? `${acc.code} - ` : ""}{acc.name} ({acc.subType.replace(/_/g, " ")})
                </option>
              {/each}
            </select>
          </div>
        </div>

        <!-- GST Box -->
        <div class="rounded-lg border p-3 bg-muted/20 space-y-3">
          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" name="hasGst" bind:checked={hasGst} class="rounded border-input text-primary h-4 w-4" />
            <span class="text-xs font-semibold">Registered under Indian GST</span>
          </label>
          {#if hasGst}
            <div class="space-y-1 pt-1">
              <Label for="gstin" class="text-[11px] font-semibold uppercase text-muted-foreground">15-Digit GSTIN Number *</Label>
              <Input
                id="gstin"
                name="gstin"
                value={data.customer.gstin ?? ""}
                placeholder="27AAAAA0000A1Z5"
                maxlength={15}
                class="uppercase font-mono text-xs h-9 max-w-sm tracking-wider"
              />
            </div>
          {/if}
        </div>

        <div class="flex justify-end pt-2">
          <Button type="submit" size="sm" disabled={isUpdating} class="flex items-center gap-1.5">
            <Check class="h-4 w-4" />
            <span>{isUpdating ? "Saving Profile..." : "Save Profile Changes"}</span>
          </Button>
        </div>
      </form>
    </Card.Content>
  </Card.Root>

  <!-- Section 2: Addresses Management (Full Page Space) -->
  <Card.Root>
    <Card.Header class="pb-4 border-b flex flex-row items-center justify-between">
      <div>
        <div class="flex items-center gap-2">
          <MapPin class="h-5 w-5 text-primary" />
          <Card.Title class="text-lg">Registered Addresses ({data.addresses.length})</Card.Title>
        </div>
        <Card.Description>Locations available for billing and shipping. The preselected default address is automatically loaded on new sales documents.</Card.Description>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onclick={() => (showNewAddressForm = !showNewAddressForm)}
        class="flex items-center gap-1.5 cursor-pointer"
      >
        <Plus class="h-4 w-4" />
        <span>{showNewAddressForm ? "Cancel" : "Add Address"}</span>
      </Button>
    </Card.Header>
    <Card.Content class="space-y-5 pt-5">
      <!-- Add New Address Panel -->
      {#if showNewAddressForm}
        <div class="rounded-xl border border-primary/30 bg-primary/2 p-5 space-y-4">
          <div class="flex items-center gap-2 text-sm font-bold text-foreground">
            <MapPin class="h-4 w-4 text-primary" />
            <span>Add Additional Address</span>
          </div>

          <form
            method="POST"
            action="?/addAddress"
            use:enhance={() => {
              isAddingAddress = true;
              return async ({ result, update }) => {
                isAddingAddress = false;
                await update();
                if (result.type === "success") {
                  showNewAddressForm = false;
                }
              };
            }}
            class="space-y-4"
          >
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1">
                <Label for="title" class="text-xs font-semibold">Location Title *</Label>
                <Input id="title" name="title" required placeholder="e.g. Registered Head Office, Warehouse B" class="h-9" />
              </div>
              <div class="space-y-1">
                <Label for="address" class="text-xs font-semibold">Street Address *</Label>
                <Input id="address" name="address" required placeholder="Premises, Street, Area" class="h-9" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div class="space-y-1">
                <Label for="state" class="text-xs font-semibold">State / UT *</Label>
                <Combobox
                  id="state"
                  name="state"
                  options={stateOptions}
                  bind:value={newAddressState}
                  placeholder="Select state..."
                  searchPlaceholder="Search state..."
                  class="h-9 text-xs font-medium"
                />
              </div>

              <div class="space-y-1">
                <Label for="district" class="text-xs font-semibold">District *</Label>
                <Combobox
                  id="district"
                  name="district"
                  options={districtOptions}
                  bind:value={newAddressDistrict}
                  placeholder="Select district..."
                  searchPlaceholder="Search district..."
                  class="h-9 text-xs font-medium"
                />
              </div>

              <div class="space-y-1">
                <Label for="city" class="text-xs font-semibold">City *</Label>
                <Input id="city" name="city" required placeholder="e.g. Pune" class="h-9" />
              </div>

              <div class="space-y-1">
                <Label for="postalCode" class="text-xs font-semibold">PIN Code *</Label>
                <Input id="postalCode" name="postalCode" required placeholder="411001" class="h-9 font-mono" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1">
                <Label for="emailAddress" class="text-xs font-semibold text-muted-foreground">Location Email (Optional)</Label>
                <Input id="emailAddress" name="emailAddress" type="email" placeholder="dispatch@client.com" class="h-9 text-xs" />
              </div>
              <div class="space-y-1">
                <Label for="contactNumber" class="text-xs font-semibold text-muted-foreground">Location Phone (Optional)</Label>
                <Input id="contactNumber" name="contactNumber" placeholder="+91 20 1234 5678" class="h-9 text-xs" />
              </div>
            </div>

            <!-- Checkable Default Option -->
            <label class="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold pt-1">
              <input type="checkbox" name="isDefault" class="rounded border-input text-primary h-4 w-4" />
              <span>Set as preselected default address for sales documents</span>
            </label>

            <div class="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" size="sm" onclick={() => (showNewAddressForm = false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={isAddingAddress}>
                {isAddingAddress ? "Saving..." : "Save Address"}
              </Button>
            </div>
          </form>
        </div>
      {/if}

      <!-- Address Cards Grid -->
      {#if data.addresses.length === 0}
        <div class="text-center py-8 border rounded-lg border-dashed text-muted-foreground text-xs">
          No addresses recorded. Click "Add Address" above to record a location for this customer.
        </div>
      {:else}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          {#each data.addresses as addr}
            <div class="rounded-xl border p-4 space-y-3 bg-card shadow-xs relative {addr.isDefault ? 'border-primary ring-1 ring-primary/20 bg-primary/2' : 'border-border'}">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-sm text-foreground">{addr.title}</span>
                    {#if addr.isDefault}
                      <Badge class="bg-primary text-primary-foreground text-[10px] flex items-center gap-1 font-semibold">
                        <CheckCircle2 class="h-3 w-3" />
                        <span>PRESELECTED DEFAULT</span>
                      </Badge>
                    {/if}
                  </div>
                  <div class="text-xs text-muted-foreground mt-1">{addr.address}</div>
                  <div class="text-xs font-medium text-foreground">{addr.city}, {addr.district}, {addr.state} - {addr.postalCode}</div>
                </div>

                <div class="flex items-center gap-1">
                  {#if !addr.isDefault}
                    <form method="POST" action="?/setDefaultAddress" use:enhance>
                      <input type="hidden" name="addressId" value={addr.id} />
                      <Button type="submit" variant="ghost" size="sm" class="text-xs h-7 px-2 text-primary hover:bg-primary/10 cursor-pointer" title="Set as default">
                        Make Default
                      </Button>
                    </form>
                  {/if}

                  {#if data.addresses.length > 1}
                    <form method="POST" action="?/deleteAddress" use:enhance>
                      <input type="hidden" name="addressId" value={addr.id} />
                      <Button type="submit" variant="ghost" size="sm" class="text-destructive hover:bg-destructive/10 text-xs h-7 w-7 p-0 cursor-pointer" title="Delete address">
                        <Trash2 class="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  {/if}
                </div>
              </div>

              {#if addr.emailAddress || addr.contactNumber}
                <div class="flex items-center gap-3 text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                  {#if addr.emailAddress}<span class="flex items-center gap-1"><Mail class="h-3 w-3" /> {addr.emailAddress}</span>{/if}
                  {#if addr.contactNumber}<span class="flex items-center gap-1"><Phone class="h-3 w-3" /> {addr.contactNumber}</span>{/if}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </Card.Content>
  </Card.Root>

  <!-- Section 3: Contact Persons Management (Full Page Space) -->
  <Card.Root>
    <Card.Header class="pb-4 border-b flex flex-row items-center justify-between">
      <div>
        <div class="flex items-center gap-2">
          <UserCheck class="h-5 w-5 text-primary" />
          <Card.Title class="text-lg">Contact Persons & Authorized Signatories ({data.contacts.length})</Card.Title>
        </div>
        <Card.Description>Personnel for invoice dispatch, purchase orders, account reconciliation, and statutory notices.</Card.Description>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onclick={() => (showNewContactForm = !showNewContactForm)}
        class="flex items-center gap-1.5 cursor-pointer"
      >
        <Plus class="h-4 w-4" />
        <span>{showNewContactForm ? "Cancel" : "Add Contact Person"}</span>
      </Button>
    </Card.Header>
    <Card.Content class="space-y-5 pt-5">
      <!-- Add New Contact Panel -->
      {#if showNewContactForm}
        <div class="rounded-xl border border-primary/30 bg-primary/2 p-5 space-y-4">
          <div class="flex items-center gap-2 text-sm font-bold text-foreground">
            <UserCheck class="h-4 w-4 text-primary" />
            <span>Add Additional Contact Person</span>
          </div>

          <form
            method="POST"
            action="?/addContact"
            use:enhance={() => {
              isAddingContact = true;
              return async ({ result, update }) => {
                isAddingContact = false;
                await update();
                if (result.type === "success") {
                  showNewContactForm = false;
                }
              };
            }}
            class="space-y-4"
          >
            <div class="grid grid-cols-1 sm:grid-cols-5 gap-4">
              <div class="space-y-1">
                <Label for="salutation" class="text-xs font-semibold">Salutation *</Label>
                <select id="salutation" name="salutation" class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-medium cursor-pointer">
                  {#each data.salutations as sal}
                    <option value={sal}>{sal}</option>
                  {/each}
                </select>
              </div>

              <div class="space-y-1 sm:col-span-2">
                <Label for="contactName" class="text-xs font-semibold">Full Name *</Label>
                <Input id="contactName" name="name" required placeholder="e.g. Rahul Sharma" class="h-9" />
              </div>

              <div class="space-y-1 sm:col-span-2">
                <Label for="contactDesignation" class="text-xs font-semibold">Designation / Role *</Label>
                <Input id="contactDesignation" name="designation" required placeholder="e.g. VP Finance, Taxation Head" class="h-9" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1">
                <Label for="contactEmail" class="text-xs font-semibold">Direct Email Address *</Label>
                <Input id="contactEmail" name="emailAddress" type="email" required placeholder="rahul@client.com" class="h-9 text-xs" />
              </div>

              <div class="space-y-1">
                <Label for="contactPhone" class="text-xs font-semibold">Direct Phone / Mobile *</Label>
                <Input id="contactPhone" name="contactNumber" required placeholder="+91 98765 43210" class="h-9 text-xs" />
              </div>
            </div>

            <div class="space-y-1">
              <Label for="contactComments" class="text-xs font-semibold text-muted-foreground">Notes / Scope of Responsibility</Label>
              <Input id="contactComments" name="comments" placeholder="e.g. Authorizes payments and receives monthly statements" class="h-9 text-xs" />
            </div>

            <label class="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold pt-1">
              <input type="checkbox" name="isDefault" class="rounded border-input text-primary h-4 w-4" />
              <span>Set as preselected primary contact person</span>
            </label>

            <div class="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" size="sm" onclick={() => (showNewContactForm = false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={isAddingContact}>
                {isAddingContact ? "Saving..." : "Save Contact Person"}
              </Button>
            </div>
          </form>
        </div>
      {/if}

      <!-- Contact Cards Grid -->
      {#if data.contacts.length === 0}
        <div class="text-center py-8 border rounded-lg border-dashed text-muted-foreground text-xs">
          No contact persons recorded. Click "Add Contact Person" above to record liaisons.
        </div>
      {:else}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          {#each data.contacts as cont}
            <div class="rounded-xl border p-4 space-y-3 bg-card shadow-xs {cont.isDefault ? 'border-primary ring-1 ring-primary/20 bg-primary/2' : 'border-border'}">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-sm text-foreground">{cont.salutation} {cont.name}</span>
                    {#if cont.isDefault}
                      <Badge class="bg-primary text-primary-foreground text-[10px] flex items-center gap-1 font-semibold">
                        <CheckCircle2 class="h-3 w-3" />
                        <span>PRESELECTED DEFAULT</span>
                      </Badge>
                    {/if}
                  </div>
                  <div class="text-xs font-medium text-muted-foreground mt-0.5">{cont.designation}</div>
                </div>

                <div class="flex items-center gap-1">
                  {#if !cont.isDefault}
                    <form method="POST" action="?/setDefaultContact" use:enhance>
                      <input type="hidden" name="contactId" value={cont.id} />
                      <Button type="submit" variant="ghost" size="sm" class="text-xs h-7 px-2 text-primary hover:bg-primary/10 cursor-pointer" title="Set as default">
                        Make Default
                      </Button>
                    </form>
                  {/if}

                  {#if data.contacts.length > 1}
                    <form method="POST" action="?/deleteContact" use:enhance>
                      <input type="hidden" name="contactId" value={cont.id} />
                      <Button type="submit" variant="ghost" size="sm" class="text-destructive hover:bg-destructive/10 text-xs h-7 w-7 p-0 cursor-pointer" title="Delete contact">
                        <Trash2 class="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  {/if}
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1 border-t border-border/60">
                <span class="flex items-center gap-1 font-mono"><Mail class="h-3 w-3" /> {cont.emailAddress}</span>
                <span class="flex items-center gap-1 font-mono"><Phone class="h-3 w-3" /> {cont.contactNumber}</span>
              </div>

              {#if cont.comments}
                <div class="text-[11px] text-muted-foreground/80 italic">Note: {cont.comments}</div>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </Card.Content>
  </Card.Root>

  <!-- Customer Ledger & Account Balance -->
  <Card.Root id="ledger">
    <Card.Header class="border-b">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <Card.Title class="text-base">Customer Ledger & Account Balance</Card.Title>
          <Card.Description>
            {#if data.ledger.linkedAccountName}
              Linked GL Account: <strong class="font-mono">{data.ledger.linkedAccountCode ? `${data.ledger.linkedAccountCode} — ` : ""}{data.ledger.linkedAccountName}</strong>
              ({data.ledger.isDedicatedAccount ? "Dedicated Sub-Ledger" : "Shared Control Account"})
            {:else}
              No GL account linked.
            {/if}
          </Card.Description>
        </div>
        <div class="text-right">
          <div class="text-[11px] uppercase text-muted-foreground font-semibold">Net Receivable Balance</div>
          <div class="text-xl font-bold font-mono text-primary">
            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(data.ledger.balance / 100)}
          </div>
        </div>
      </div>
    </Card.Header>
    <Card.Content class="p-0">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 border-b bg-muted/20 text-xs">
        <div>
          <span class="text-muted-foreground uppercase block">Total Billed (Dr)</span>
          <span class="font-mono font-bold text-sm">
            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(data.ledger.totalDebit / 100)}
          </span>
        </div>
        <div>
          <span class="text-muted-foreground uppercase block">Total Credits / Receipts (Cr)</span>
          <span class="font-mono font-bold text-sm">
            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(data.ledger.totalCredit / 100)}
          </span>
        </div>
        <div>
          <span class="text-muted-foreground uppercase block">Linked GL Account Balance</span>
          <span class="font-mono font-bold text-sm">
            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(data.ledger.linkedAccountBalance / 100)}
          </span>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-muted/40 border-b text-[11px] uppercase text-muted-foreground">
            <tr>
              <th class="p-3">Date</th>
              <th class="p-3">Doc / Voucher #</th>
              <th class="p-3">Type</th>
              <th class="p-3">Particulars</th>
              <th class="p-3 text-right">Debit (₹)</th>
              <th class="p-3 text-right">Credit (₹)</th>
              <th class="p-3 text-right">Balance (₹)</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            {#if data.ledger.entries.length === 0}
              <tr>
                <td colspan="7" class="p-6 text-center text-muted-foreground">
                  No posted transactions found for this customer.
                </td>
              </tr>
            {:else}
              {#each data.ledger.entries as entry}
                <tr class="hover:bg-muted/30">
                  <td class="p-3 whitespace-nowrap font-mono">
                    {new Date(entry.date).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" })}
                  </td>
                  <td class="p-3 font-mono font-semibold">
                    <a href={entry.href} class="text-primary hover:underline">{entry.number}</a>
                  </td>
                  <td class="p-3 text-[11px] uppercase text-muted-foreground">{entry.type}</td>
                  <td class="p-3">{entry.narration}</td>
                  <td class="p-3 text-right font-mono">
                    {entry.debit > 0 ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(entry.debit / 100) : "—"}
                  </td>
                  <td class="p-3 text-right font-mono">
                    {entry.credit > 0 ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(entry.credit / 100) : "—"}
                  </td>
                  <td class="p-3 text-right font-mono font-bold">
                    {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(entry.runningBalance / 100)}
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>
    </Card.Content>
  </Card.Root>
</div>
