<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Combobox, type ComboboxOption } from "$lib/components/ui/combobox";
  import { toast } from "svelte-sonner";
  import { ArrowLeft, BookOpen, Check, FolderTree } from "@lucide/svelte";
  import type { RootAccountType } from "$lib/enums/accounting";

  let { data, form } = $props();

  let formType = $state<RootAccountType>("ASSETS");
  let selectedSubType = $state<string>("");
  let selectedNormalBalance = $state<string>("DEBIT");
  let selectedCashFlow = $state<string>("OPERATING_ACTIVITIES");
  let selectedParentId = $state<string>("");
  let formIsGroup = $state<boolean>(false);
  let isSubmitting = $state<boolean>(false);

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
    // Auto-update subType and normalBalance defaults when root type changes
    const cats = (data.accountCategories[formType] ?? []) as readonly string[];
    if (cats.length > 0 && !cats.includes(selectedSubType)) {
      selectedSubType = cats[0];
    }
    selectedNormalBalance =
      formType === "ASSETS" || formType === "EXPENSES" ? "DEBIT" : "CREDIT";
    // Reset parent group if it no longer matches the selected root type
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
      <h1 class="text-3xl font-bold tracking-tight flex items-center gap-2.5">
        <BookOpen class="h-7 w-7 text-primary" />
        <span>Create Ledger Account / Group</span>
      </h1>
      <p class="text-sm text-muted-foreground mt-1">
        Add a new General Ledger account or parent group to your organization's Chart of Accounts.
      </p>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-4 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  <form
    method="POST"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ result, update }) => {
        isSubmitting = false;
        await update();
        if (result.type === "failure" && result.data && "error" in result.data) {
          toast.error(String(result.data.error));
        }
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
          Specify account title, ledger code, cash flow mapping, and parent group.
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
              placeholder="e.g. HDFC Current Account"
            />
          </div>

          <div class="space-y-2">
            <Label for="code">Account Code (Optional)</Label>
            <Input id="code" name="code" placeholder="e.g. 1025" class="font-mono" />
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
              placeholder="Brief note about how this account is used"
            />
          </div>
        </div>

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
                <span>This is a Group Account</span>
              </span>
              <p class="text-xs text-muted-foreground mt-0.5">
                Group accounts organize multiple sub-ledgers. Direct vouchers cannot be posted to group accounts.
              </p>
            </div>
          </label>
        </div>
      </Card.Content>
      <Card.Footer class="flex justify-end gap-3 border-t pt-4">
        <a href="/accounting">
          <Button type="button" variant="outline">Cancel</Button>
        </a>
        <Button type="submit" disabled={isSubmitting} class="flex items-center gap-1.5">
          <Check class="h-4 w-4" />
          <span>{isSubmitting ? "Creating..." : "Create Account"}</span>
        </Button>
      </Card.Footer>
    </Card.Root>
  </form>
</div>
