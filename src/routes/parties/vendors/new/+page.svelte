<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Combobox, type ComboboxOption } from "$lib/components/ui/combobox";
  import { toast } from "svelte-sonner";
  import {
    Building,
    MapPin,
    UserCheck,
    Plus,
    Trash2,
    ArrowLeft,
    Check,
    CheckCircle2,
  } from "@lucide/svelte";
  import type { StateName, DistrictName } from "$lib/validation-schemas/states";
  import type { Salutation } from "$lib/enums/shared";

  let { data, form } = $props();

  let isSubmitting = $state(false);
  let hasGst = $state(false);

  interface AddressRow {
    id: string;
    title: string;
    address: string;
    state: StateName;
    district: DistrictName;
    city: string;
    postalCode: string;
    emailAddress: string;
    contactNumber: string;
    isDefault: boolean;
  }

  interface ContactRow {
    id: string;
    salutation: Salutation;
    name: string;
    designation: string;
    emailAddress: string;
    contactNumber: string;
    comments: string;
    isDefault: boolean;
  }

  const defaultState: StateName = "Maharashtra";
  const defaultDistrict = (data.indiaStates[defaultState]?.districts[0] ?? "Mumbai") as DistrictName;

  let addresses = $state<AddressRow[]>([
    {
      id: "addr-1",
      title: "Principal Place of Business",
      address: "",
      state: defaultState,
      district: defaultDistrict,
      city: "Mumbai",
      postalCode: "",
      emailAddress: "",
      contactNumber: "",
      isDefault: true,
    },
  ]);

  let contacts = $state<ContactRow[]>([
    {
      id: "cont-1",
      salutation: "Mr.",
      name: "",
      designation: "Key Account Manager",
      emailAddress: "",
      contactNumber: "",
      comments: "",
      isDefault: true,
    },
  ]);

  const stateNames = $derived(Object.keys(data.indiaStates) as StateName[]);
  let selectedAccountId = $state("");

  const accountOptions = $derived<ComboboxOption[]>([
    { value: "", label: "(Auto-assign Default Accounts Payable)" },
    ...data.accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      sublabel: acc.subType.replace(/_/g, " "),
      badge: acc.code ?? undefined,
    })),
  ]);

  const stateOptions = $derived<ComboboxOption[]>(
    stateNames.map((st) => ({ value: st, label: st }))
  );

  function addAddressRow() {
    const isFirst = addresses.length === 0;
    addresses.push({
      id: "addr-" + Date.now(),
      title: `Warehouse / Branch #${addresses.length + 1}`,
      address: "",
      state: defaultState,
      district: defaultDistrict,
      city: "",
      postalCode: "",
      emailAddress: "",
      contactNumber: "",
      isDefault: isFirst,
    });
    toast.info("Additional vendor location added.");
  }

  function removeAddressRow(index: number) {
    const wasDefault = addresses[index]?.isDefault;
    addresses.splice(index, 1);
    if (wasDefault && addresses.length > 0) {
      addresses[0].isDefault = true;
    }
  }

  function setDefaultAddress(index: number) {
    addresses.forEach((a, i) => {
      a.isDefault = i === index;
    });
  }

  function addContactRow() {
    const isFirst = contacts.length === 0;
    contacts.push({
      id: "cont-" + Date.now(),
      salutation: "Mr.",
      name: "",
      designation: "",
      emailAddress: "",
      contactNumber: "",
      comments: "",
      isDefault: isFirst,
    });
    toast.info("Additional vendor contact person added.");
  }

  function removeContactRow(index: number) {
    const wasDefault = contacts[index]?.isDefault;
    contacts.splice(index, 1);
    if (wasDefault && contacts.length > 0) {
      contacts[0].isDefault = true;
    }
  }

  function setDefaultContact(index: number) {
    contacts.forEach((c, i) => {
      c.isDefault = i === index;
    });
  }

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
  });
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto pb-24">
  <!-- Top Navigation Breadcrumbs -->
  <div class="flex items-center gap-2 text-xs text-muted-foreground">
    <a href="/parties?tab=vendors" class="inline-flex items-center gap-1 hover:text-foreground transition-colors">
      <ArrowLeft class="h-3.5 w-3.5" />
      <span>Vendors Directory</span>
    </a>
    <span>/</span>
    <span class="text-foreground font-semibold">New Vendor Onboarding</span>
  </div>

  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Onboard New Vendor</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Register supplier profiles, statutory GST credentials, multiple dispatch locations, and accounts contacts.
      </p>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-lg bg-destructive/15 p-4 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <form
    method="POST"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ update }) => {
        isSubmitting = false;
        await update();
      };
    }}
    class="space-y-8"
  >
    <input type="hidden" name="addressesJson" value={JSON.stringify(addresses)} />
    <input type="hidden" name="contactsJson" value={JSON.stringify(contacts)} />

    <!-- Card 1: Core Vendor Identity -->
    <Card.Root>
      <Card.Header class="pb-4 border-b">
        <div class="flex items-center gap-2">
          <Building class="h-5 w-5 text-primary" />
          <Card.Title class="text-lg">Supplier Identity & Procurement Terms</Card.Title>
        </div>
        <Card.Description>Legal supplier business constitution, vendor code, and Accounts Payable ledger mapping.</Card.Description>
      </Card.Header>
      <Card.Content class="space-y-5 pt-5">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div class="space-y-2 md:col-span-2">
            <Label for="name" class="font-semibold text-xs uppercase tracking-wide">Legal Vendor Name *</Label>
            <Input id="name" name="name" required placeholder="e.g. Larsen & Toubro Industrial Supplies Ltd" class="h-10" />
          </div>
          <div class="space-y-2">
            <Label for="code" class="font-semibold text-xs uppercase tracking-wide">Vendor Code (Optional)</Label>
            <Input id="code" name="code" placeholder="e.g. VEND-LT-099" class="h-10 font-mono" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="space-y-2">
            <Label for="type" class="font-semibold text-xs uppercase tracking-wide">Entity Constitution *</Label>
            <select
              id="type"
              name="type"
              required
              class="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-1 focus-visible:ring-ring font-medium"
            >
              {#each data.organizationTypes as orgType}
                <option value={orgType}>{orgType.replace(/_/g, " ")}</option>
              {/each}
            </select>
          </div>

          <div class="space-y-2">
            <Label for="accountId" class="font-semibold text-xs uppercase tracking-wide">Sub-Ledger Account (Accounts Payable)</Label>
            <Combobox
              id="accountId"
              name="accountId"
              options={accountOptions}
              bind:value={selectedAccountId}
              placeholder="(Auto-assign Default Accounts Payable)"
              searchPlaceholder="Search ledger account..."
              class="h-10 font-medium"
            />
          </div>
        </div>

        <!-- GST Statutory Registration Box -->
        <div class="rounded-xl border p-4 bg-muted/20 space-y-3">
          <label class="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              name="hasGst"
              bind:checked={hasGst}
              class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            <span class="text-sm font-semibold text-foreground">Vendor is registered under Indian GST</span>
          </label>

          {#if hasGst}
            <div class="space-y-2 pt-2 border-t border-border">
              <Label for="gstin" class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                15-Digit GSTIN Number *
              </Label>
              <Input
                id="gstin"
                name="gstin"
                placeholder="27AAAAA0000A1Z5"
                maxlength={15}
                required={hasGst}
                class="uppercase font-mono text-sm h-10 tracking-widest max-w-md"
              />
              <p class="text-[11px] text-muted-foreground">Required for claiming Input Tax Credit (ITC) under GSTR-2B / GSTR-3B.</p>
            </div>
          {/if}
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Card 2: Registered Addresses with Multi-address & Default Selector -->
    <Card.Root>
      <Card.Header class="pb-4 border-b flex flex-row items-center justify-between">
        <div>
          <div class="flex items-center gap-2">
            <MapPin class="h-5 w-5 text-primary" />
            <Card.Title class="text-lg">Billing & Dispatch Addresses</Card.Title>
          </div>
          <Card.Description>Locations where goods originate or invoices are addressed. One address must be marked default.</Card.Description>
        </div>
        <Button type="button" variant="outline" size="sm" onclick={addAddressRow} class="flex items-center gap-1.5 cursor-pointer">
          <Plus class="h-4 w-4" />
          <span>Add Another Address</span>
        </Button>
      </Card.Header>
      <Card.Content class="space-y-6 pt-5">
        {#each addresses as addr, i}
          {@const districtOptions = data.indiaStates[addr.state]?.districts ?? []}
          <div class="rounded-xl border p-5 space-y-4 bg-card shadow-xs relative {addr.isDefault ? 'border-primary/50 ring-1 ring-primary/20 bg-primary/2' : 'border-border'}">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b">
              <div class="flex items-center gap-3">
                <span class="font-bold text-sm text-foreground">Location #{i + 1}</span>
                <label class="flex items-center gap-1.5 cursor-pointer select-none text-xs font-semibold px-2.5 py-1 rounded-md border {addr.isDefault ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground hover:bg-muted/80'}">
                  <input
                    type="radio"
                    name="defaultVendorAddressRadio"
                    checked={addr.isDefault}
                    onchange={() => setDefaultAddress(i)}
                    class="sr-only"
                  />
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  <span>{addr.isDefault ? "Default Billing Address (Preselected)" : "Set as Default Billing Address"}</span>
                </label>
              </div>

              {#if addresses.length > 1}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onclick={() => removeAddressRow(i)}
                  class="text-destructive hover:bg-destructive/10 text-xs h-8 px-2 cursor-pointer"
                  title="Remove location"
                >
                  <Trash2 class="h-4 w-4 mr-1" />
                  <span>Remove Address</span>
                </Button>
              {/if}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">Location Title *</Label>
                <Input
                  bind:value={addr.title}
                  placeholder="e.g. Registered Head Office, Manufacturing Plant 1"
                  class="h-9"
                  required
                />
              </div>

              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">Street Address / Premises *</Label>
                <Input
                  bind:value={addr.address}
                  placeholder="Premises, Street, Industrial Area"
                  class="h-9"
                  required
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">State / UT *</Label>
                <Combobox
                  options={stateOptions}
                  bind:value={addr.state}
                  onchange={(val) => {
                    addr.district = (data.indiaStates[val as StateName]?.districts[0] ?? "") as DistrictName;
                  }}
                  placeholder="Select state..."
                  searchPlaceholder="Search state..."
                  class="h-9 text-xs font-medium"
                />
              </div>

              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">District *</Label>
                <Combobox
                  options={districtOptions.map((d) => ({ value: d, label: d }))}
                  bind:value={addr.district}
                  placeholder="Select district..."
                  searchPlaceholder="Search district..."
                  class="h-9 text-xs font-medium"
                />
              </div>

              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">City *</Label>
                <Input bind:value={addr.city} placeholder="e.g. Pune" class="h-9 text-xs" required />
              </div>

              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">Postal / PIN Code *</Label>
                <Input bind:value={addr.postalCode} placeholder="411001" class="h-9 text-xs font-mono" required />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5">
                <Label class="text-xs font-semibold text-muted-foreground">Location Contact Email (Optional)</Label>
                <Input bind:value={addr.emailAddress} type="email" placeholder="billing@vendor.com" class="h-9 text-xs" />
              </div>
              <div class="space-y-1.5">
                <Label class="text-xs font-semibold text-muted-foreground">Location Phone (Optional)</Label>
                <Input bind:value={addr.contactNumber} placeholder="+91 20 9876 5432" class="h-9 text-xs" />
              </div>
            </div>
          </div>
        {/each}
      </Card.Content>
    </Card.Root>

    <!-- Card 3: Key Contact Persons -->
    <Card.Root>
      <Card.Header class="pb-4 border-b flex flex-row items-center justify-between">
        <div>
          <div class="flex items-center gap-2">
            <UserCheck class="h-5 w-5 text-primary" />
            <Card.Title class="text-lg">Key Contact Persons & Procurement Representatives</Card.Title>
          </div>
          <Card.Description>Primary vendor contacts for purchase orders, dispatch updates, and payment reconciliation.</Card.Description>
        </div>
        <Button type="button" variant="outline" size="sm" onclick={addContactRow} class="flex items-center gap-1.5 cursor-pointer">
          <Plus class="h-4 w-4" />
          <span>Add Another Contact</span>
        </Button>
      </Card.Header>
      <Card.Content class="space-y-6 pt-5">
        {#each contacts as cont, i}
          <div class="rounded-xl border p-5 space-y-4 bg-card shadow-xs {cont.isDefault ? 'border-primary/50 ring-1 ring-primary/20 bg-primary/2' : 'border-border'}">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b">
              <div class="flex items-center gap-3">
                <span class="font-bold text-sm text-foreground">Contact Person #{i + 1}</span>
                <label class="flex items-center gap-1.5 cursor-pointer select-none text-xs font-semibold px-2.5 py-1 rounded-md border {cont.isDefault ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground hover:bg-muted/80'}">
                  <input
                    type="radio"
                    name="defaultVendorContactRadio"
                    checked={cont.isDefault}
                    onchange={() => setDefaultContact(i)}
                    class="sr-only"
                  />
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  <span>{cont.isDefault ? "Default Contact (Preselected)" : "Set as Default Contact"}</span>
                </label>
              </div>

              {#if contacts.length > 1}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onclick={() => removeContactRow(i)}
                  class="text-destructive hover:bg-destructive/10 text-xs h-8 px-2 cursor-pointer"
                  title="Remove contact"
                >
                  <Trash2 class="h-4 w-4 mr-1" />
                  <span>Remove Contact</span>
                </Button>
              {/if}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-5 gap-4">
              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">Salutation *</Label>
                <select bind:value={cont.salutation} class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-medium cursor-pointer">
                  {#each data.salutations as sal}
                    <option value={sal}>{sal}</option>
                  {/each}
                </select>
              </div>

              <div class="space-y-1.5 sm:col-span-2">
                <Label class="text-xs font-semibold">Full Name *</Label>
                <Input bind:value={cont.name} placeholder="e.g. Suresh Kumar" class="h-9" required />
              </div>

              <div class="space-y-1.5 sm:col-span-2">
                <Label class="text-xs font-semibold">Designation / Role *</Label>
                <Input bind:value={cont.designation} placeholder="e.g. Regional Sales Manager" class="h-9" required />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">Direct Email Address *</Label>
                <Input bind:value={cont.emailAddress} type="email" placeholder="suresh@vendor.com" class="h-9 text-xs" required />
              </div>

              <div class="space-y-1.5">
                <Label class="text-xs font-semibold">Direct Phone / Mobile *</Label>
                <Input bind:value={cont.contactNumber} placeholder="+91 98234 56789" class="h-9 text-xs" required />
              </div>
            </div>

            <div class="space-y-1.5">
              <Label class="text-xs font-semibold text-muted-foreground">Notes / Scope of Responsibility</Label>
              <Input bind:value={cont.comments} placeholder="e.g. Receives purchase orders and dispatches shipping advice" class="h-9 text-xs" />
            </div>
          </div>
        {/each}
      </Card.Content>
    </Card.Root>

    <!-- Bottom Action Bar -->
    <div class="flex items-center justify-end gap-4 pt-4 border-t">
      <a href="/parties?tab=vendors">
        <Button type="button" variant="outline">Cancel</Button>
      </a>
      <Button type="submit" size="lg" disabled={isSubmitting} class="flex items-center gap-2">
        <Check class="h-4 w-4" />
        <span>{isSubmitting ? "Onboarding Vendor..." : "Onboard Vendor"}</span>
      </Button>
    </div>
  </form>
</div>
