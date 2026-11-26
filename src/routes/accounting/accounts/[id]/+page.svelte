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
    ArrowLeft,
    BookOpen,
    Check,
    FileSpreadsheet,
    FolderTree,
    Power,
  } from "@lucide/svelte";
  import type { RootAccountType } from "$lib/enums/accounting";

  let { data, form } = $props();

  let formType = $state<RootAccountType>("ASSETS");
  let selectedSubType = $state<string>("");
  let selectedNormalBalance = $state<string>("DEBIT");
  let selectedCashFlow = $state<string>("OPERATING_ACTIVITIES");
  let selectedParentId = $state<string>("");
  let formIsGroup = $state<boolean>(false);
  let formIsActive = $state<boolean>(true);
  let isSubmitting = $state<boolean>(false);

  $effect(() => {
    formType = data.account.type as RootAccountType;
    selectedSubType = data.account.subType;
    selectedNormalBalance = data.account.normalBalance ?? "DEBIT";
    selectedCashFlow = data.account.cashFlowType ?? "OPERATING_ACTIVITIES";
    selectedParentId = data.account.parentId ?? "";
    formIsGroup = data.account.isGroup;
    formIsActive = data.account.isActive;
  });

  const subTypeOptions = $derived<ComboboxOption[]>(
    (data.accountCategories[formType] ?? []).map((sType) => ({
      value: sType,
      label: sType.replace(/_/g, " "),
    }))
  );

  const parentGroupOptions = $derived<ComboboxOption[]>([
    { value: "", label: "(None — Top Level Account)" },
    ...data.groupAccounts
      .filter((acc) => acc.type === formType)
      .map((parent) => ({
        value: parent.id,
        label: parent.name,
        badge: parent.code ?? undefined,
      })),
  ]);

  $effect(() => {
    const cats = (data.accountCategories[formType] ?? []) as readonly string[];
    if (cats.length > 0 && !cats.includes(selectedSubType)) {
      selectedSubType = cats[0];
    }
    if (
      selectedParentId &&
      !data.groupAccounts.some((g) => g.id === selectedParentId && g.type === formType)
    ) {
      selectedParentId = "";
    }
  });

  $effect(() => {
    if (form?.error) {
      toast.error(form.error);
    }
    if (form?.message) {
      toast.success(form.message);
    }
  });
</script>

<div class="p-8 space-y-6 max-w-4xl mx-auto pb-20">
  <!-- Breadcrumb & Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a
          href="/accounting"
          class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
          <span>Back to Chart of Accounts</span>
        </a>
      </div>
      <div class="flex items-center gap-3 flex-wrap">
        <h1 class="text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <BookOpen class="h-7 w-7 text-primary" />
          <span>{data.account.name}</span>
        </h1>
        {#if data.account.code}
          <Badge variant="outline" class="font-mono text-xs">{data.account.code}</Badge>
        {/if}
        <Badge variant={data.account.isActive ? "default" : "destructive"}>
          {data.account.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>
      <p class="text-sm text-muted-foreground mt-1">
        Modify ledger account classification, hierarchy, and status.
      </p>
    </div>

    {#if !data.account.isGroup}
      <a href="/accounting/reports/ledger?accountId={data.account.id}">
        <Button variant="outline" class="flex items-center gap-1.5 cursor-pointer">
          <FileSpreadsheet class="h-4 w-4" />
          <span>View General Ledger</span>
        </Button>
      </a>
    {/if}
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-4 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <form
    method="POST"
    action="?/update"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ update }) => {
        isSubmitting = false;
        await update();
      };
    }}
    class="space-y-6"
  >
    <!-- Classification Card -->
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Account Classification</Card.Title>
        <Card.Description>
          Define the root accounting type, financial sub-category, and normal balance side.
        </Card.Description>
      </Card.Header>
      <Card.Content class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="type">Root Account Type *</Label>
            <select
              id="type"
              name="type"
              bind:value={formType}
              required
              class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
            >
              {#each data.rootAccountTypes as rType}
                <option value={rType}>{rType}</option>
              {/each}
            </select>
          </div>

          <div class="space-y-2">
            <Label for="subType">Financial Sub-Category *</Label>
            <Combobox
              id="subType"
              name="subType"
              options={subTypeOptions}
              bind:value={selectedSubType}
              placeholder="Select sub-category..."
              searchPlaceholder="Search sub-category..."
            />
          </div>

          <div class="space-y-2">
            <Label for="normalBalance">Normal Balance *</Label>
            <select
              id="normalBalance"
              name="normalBalance"
              bind:value={selectedNormalBalance}
              required
              class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
            >
              {#each data.balanceTypes as bType}
                <option value={bType}>{bType}</option>
              {/each}
            </select>
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Identity & Hierarchy Card -->
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Account Identity & Hierarchy</Card.Title>
        <Card.Description>
          Update account title, ledger code, cash flow mapping, and parent group.
        </Card.Description>
      </Card.Header>
      <Card.Content class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="name">Account Name *</Label>
            <Input
              id="name"
              name="name"
              required
              value={data.account.name}
              placeholder="e.g. HDFC Current Account"
            />
          </div>

          <div class="space-y-2">
            <Label for="code">Account Code (Optional)</Label>
            <Input
              id="code"
              name="code"
              value={data.account.code ?? ""}
              placeholder="e.g. 1025"
              class="font-mono"
            />
          </div>

          <div class="space-y-2">
            <Label for="cashFlowType">Cash Flow Classification *</Label>
            <select
              id="cashFlowType"
              name="cashFlowType"
              bind:value={selectedCashFlow}
              required
              class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
            >
              {#each data.cashFlowCategories as cfType}
                <option value={cfType}>{cfType.replace(/_/g, " ")}</option>
              {/each}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="parentId">Parent Group Account (Optional)</Label>
            <Combobox
              id="parentId"
              name="parentId"
              options={parentGroupOptions}
              bind:value={selectedParentId}
              placeholder="(None — Top Level Account)"
              searchPlaceholder="Search parent group..."
            />
          </div>

          <div class="space-y-2">
            <Label for="description">Remarks / Description (Optional)</Label>
            <Input
              id="description"
              name="description"
              value={data.account.description ?? ""}
              placeholder="Brief note about how this account is used"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div class="rounded-lg border p-4 bg-muted/20">
            <label class="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                name="isGroup"
                bind:checked={formIsGroup}
                class="rounded border-input text-primary h-4 w-4 mt-0.5"
              />
              <div>
                <span class="text-sm font-semibold flex items-center gap-1.5">
                  <FolderTree class="h-4 w-4 text-primary" />
                  <span>Group Account</span>
                </span>
                <p class="text-xs text-muted-foreground mt-0.5">
                  Organizes sub-ledgers; direct vouchers cannot be posted to group accounts.
                </p>
              </div>
            </label>
          </div>

          <div class="rounded-lg border p-4 bg-muted/20">
            <label class="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                name="isActive"
                bind:checked={formIsActive}
                class="rounded border-input text-primary h-4 w-4 mt-0.5"
              />
              <div>
                <span class="text-sm font-semibold flex items-center gap-1.5">
                  <Power class="h-4 w-4 text-primary" />
                  <span>Active Status</span>
                </span>
                <p class="text-xs text-muted-foreground mt-0.5">
                  Inactive accounts are preserved for historical reporting but hidden from new entries.
                </p>
              </div>
            </label>
          </div>
        </div>
      </Card.Content>
      <Card.Footer class="flex justify-end gap-3 border-t pt-4">
        <a href="/accounting">
          <Button type="button" variant="outline">Back to List</Button>
        </a>
        <Button type="submit" disabled={isSubmitting} class="flex items-center gap-1.5 cursor-pointer">
          <Check class="h-4 w-4" />
          <span>{isSubmitting ? "Saving..." : "Save Changes"}</span>
        </Button>
      </Card.Footer>
    </Card.Root>
  </form>
</div>
