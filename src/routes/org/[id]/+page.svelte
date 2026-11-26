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
    Building2,
    MapPin,
    UserCheck,
    Plus,
    Trash2,
    ArrowLeft,
    Check,
    CheckCircle2,
    Phone,
    Mail,
    ArrowRight,
    Globe,
  } from "@lucide/svelte";
  import type { StateName, DistrictName } from "$lib/validation-schemas/states";

  let { data, form } = $props();

  let isUpdating = $state(false);
  let isAddingAddress = $state(false);
  let isAddingContact = $state(false);
  let showNewAddressForm = $state(false);
  let showNewContactForm = $state(false);

  let hasGst = $state(data.organization.gstRegistration);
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

  function formatOrgType(type: string): string {
    return type.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }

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
    <a href="/org" class="inline-flex items-center gap-1 hover:text-foreground transition-colors">
      <ArrowLeft class="h-3.5 w-3.5" />
      <span>Organizations Directory</span>
    </a>
    <span>/</span>
    <span class="text-foreground font-semibold">{data.organization.name}</span>
  </div>

  <!-- Header Area -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <div class="p-2.5 rounded-lg bg-primary/10 text-primary">
        <Building2 class="h-6 w-6" />
      </div>
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-3xl font-bold tracking-tight text-foreground">{data.organization.name}</h1>
          {#if data.isActiveOrg}
            <Badge class="bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1">
              <CheckCircle2 class="h-3.5 w-3.5" />
              <span>Active Workspace</span>
            </Badge>
          {/if}
        </div>
        <div class="flex items-center gap-2 mt-1">
          <Badge variant="outline" class="text-xs">{formatOrgType(data.organization.type)}</Badge>
          {#if data.organization.registrationId}
            <span class="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">CIN/Reg: {data.organization.registrationId}</span>
          {/if}
          {#if data.organization.gstin}
            <Badge class="font-mono text-xs">{data.organization.gstin}</Badge>
          {/if}
        </div>
      </div>
    </div>

    <div class="flex items-center gap-3">
      {#if !data.isActiveOrg}
        <a href="/org/switch?id={data.organization.id}&redirectTo=/org/{data.organization.id}">
          <Button class="flex items-center gap-1.5 shadow-xs">
            <span>Switch to this Workspace</span>
            <ArrowRight class="h-4 w-4" />
          </Button>
        </a>
      {/if}
    </div>
  </div>

  <!-- Section 1: Organization Profile Details Form -->
  <Card.Root>
    <Card.Header class="pb-4 border-b">
      <Card.Title class="text-lg">Corporate Entity & Statutory Profile</Card.Title>
      <Card.Description>Legal name, corporate registration, GST credentials, and official communication channels.</Card.Description>
    </Card.Header>
    <Card.Content class="pt-5">
      <form
        method="POST"
        action="?/updateOrganization"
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
            <Label for="name" class="text-xs font-semibold">Legal Company Name *</Label>
            <Input id="name" name="name" value={data.organization.name} required class="h-9" />
          </div>
          <div class="space-y-1.5">
            <Label for="registrationId" class="text-xs font-semibold">Registration / CIN</Label>
            <Input id="registrationId" name="registrationId" value={data.organization.registrationId ?? ""} class="h-9 font-mono" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="space-y-1.5">
            <Label for="type" class="text-xs font-semibold">Constitution Type *</Label>
            <select
              id="type"
              name="type"
              class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs font-medium cursor-pointer"
            >
              {#each data.organizationTypes as orgType}
                <option value={orgType} selected={orgType === data.organization.type}>{orgType.replace(/_/g, " ")}</option>
              {/each}
            </select>
          </div>

          <div class="space-y-1.5">
            <Label for="emailAddress" class="text-xs font-semibold">Official Email</Label>
            <Input id="emailAddress" name="emailAddress" type="email" value={data.organization.emailAddress ?? ""} class="h-9 text-xs" />
          </div>

          <div class="space-y-1.5">
            <Label for="contactNumber" class="text-xs font-semibold">Official Phone</Label>
            <Input id="contactNumber" name="contactNumber" value={data.organization.contactNumber ?? ""} class="h-9 text-xs" />
          </div>
        </div>

        <div class="space-y-1.5">
          <Label for="websiteUrl" class="text-xs font-semibold">Website URL</Label>
          <Input id="websiteUrl" name="websiteUrl" value={data.organization.websiteUrl ?? ""} placeholder="https://www.company.com" class="h-9 text-xs" />
        </div>

        <!-- GST Box -->
        <div class="rounded-lg border p-3 bg-muted/20 space-y-3">
          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" name="hasGst" bind:checked={hasGst} class="rounded border-input text-primary h-4 w-4" />
            <span class="text-xs font-semibold">Company is registered under Indian GST</span>
          </label>
          {#if hasGst}
            <div class="space-y-1 pt-1">
              <Label for="gstin" class="text-[11px] font-semibold uppercase text-muted-foreground">15-Digit GSTIN Number *</Label>
              <Input
                id="gstin"
                name="gstin"
                value={data.organization.gstin ?? ""}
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
            <span>{isUpdating ? "Saving Details..." : "Save Details"}</span>
          </Button>
        </div>
      </form>
    </Card.Content>
  </Card.Root>

  <!-- Section 2: Registered Addresses Management (Full Page Space) -->
  <Card.Root>
    <Card.Header class="pb-4 border-b flex flex-row items-center justify-between">
      <div>
        <div class="flex items-center gap-2">
          <MapPin class="h-5 w-5 text-primary" />
          <Card.Title class="text-lg">Registered Corporate Addresses ({data.addresses.length})</Card.Title>
        </div>
        <Card.Description>Principal places of business, manufacturing units, and registered branch offices. The default address appears on invoices and tax vouchers.</Card.Description>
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
      {#if showNewAddressForm}
        <div class="rounded-xl border border-primary/30 bg-primary/2 p-5 space-y-4">
          <div class="flex items-center gap-2 text-sm font-bold text-foreground">
            <MapPin class="h-4 w-4 text-primary" />
            <span>Add Corporate Address</span>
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
                <Input id="title" name="title" required placeholder="e.g. Registered Head Office, Manufacturing Plant 1" class="h-9" />
              </div>
              <div class="space-y-1">
                <Label for="address" class="text-xs font-semibold">Street Address / Premises *</Label>
                <Input id="address" name="address" required placeholder="Floor, Building, Road, Area" class="h-9" />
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
                <Input id="city" name="city" required placeholder="e.g. Mumbai" class="h-9" />
              </div>

              <div class="space-y-1">
                <Label for="postalCode" class="text-xs font-semibold">PIN Code *</Label>
                <Input id="postalCode" name="postalCode" required placeholder="400001" class="h-9 font-mono" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1">
                <Label for="emailAddress" class="text-xs font-semibold text-muted-foreground">Location Email (Optional)</Label>
                <Input id="emailAddress" name="emailAddress" type="email" placeholder="ho@company.com" class="h-9 text-xs" />
              </div>
              <div class="space-y-1">
                <Label for="contactNumber" class="text-xs font-semibold text-muted-foreground">Location Phone (Optional)</Label>
                <Input id="contactNumber" name="contactNumber" placeholder="+91 22 1234 5678" class="h-9 text-xs" />
              </div>
            </div>

            <label class="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold pt-1">
              <input type="checkbox" name="isDefault" class="rounded border-input text-primary h-4 w-4" />
              <span>Set as preselected default corporate address for billing & invoices</span>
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
          No addresses recorded. Click "Add Address" above to record a corporate location.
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

  <!-- Section 3: Contact Persons Management -->
  <Card.Root>
    <Card.Header class="pb-4 border-b flex flex-row items-center justify-between">
      <div>
        <div class="flex items-center gap-2">
          <UserCheck class="h-5 w-5 text-primary" />
          <Card.Title class="text-lg">Key Officers & Authorized Signatories ({data.contacts.length})</Card.Title>
        </div>
        <Card.Description>Executive directors, CFOs, and tax officers authorized to sign documents and file statutory tax returns.</Card.Description>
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
      {#if showNewContactForm}
        <div class="rounded-xl border border-primary/30 bg-primary/2 p-5 space-y-4">
          <div class="flex items-center gap-2 text-sm font-bold text-foreground">
            <UserCheck class="h-4 w-4 text-primary" />
            <span>Add Authorized Officer / Representative</span>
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
                <Input id="contactName" name="name" required placeholder="e.g. Ramesh Patel" class="h-9" />
              </div>

              <div class="space-y-1 sm:col-span-2">
                <Label for="contactDesignation" class="text-xs font-semibold">Designation / Role *</Label>
                <Input id="contactDesignation" name="designation" required placeholder="e.g. Managing Director, CFO" class="h-9" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1">
                <Label for="contactEmail" class="text-xs font-semibold">Official Email Address *</Label>
                <Input id="contactEmail" name="emailAddress" type="email" required placeholder="director@company.com" class="h-9 text-xs" />
              </div>

              <div class="space-y-1">
                <Label for="contactPhone" class="text-xs font-semibold">Direct Phone / Mobile *</Label>
                <Input id="contactPhone" name="contactNumber" required placeholder="+91 98765 43210" class="h-9 text-xs" />
              </div>
            </div>

            <div class="space-y-1">
              <Label for="contactComments" class="text-xs font-semibold text-muted-foreground">Scope of Authority / Responsibilities</Label>
              <Input id="contactComments" name="comments" placeholder="e.g. Authorized to sign GST invoices and bank mandates" class="h-9 text-xs" />
            </div>

            <label class="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold pt-1">
              <input type="checkbox" name="isDefault" class="rounded border-input text-primary h-4 w-4" />
              <span>Set as primary corporate contact person</span>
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

      {#if data.contacts.length === 0}
        <div class="text-center py-8 border rounded-lg border-dashed text-muted-foreground text-xs">
          No contact persons recorded. Click "Add Contact Person" above to record executive representatives.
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
</div>
