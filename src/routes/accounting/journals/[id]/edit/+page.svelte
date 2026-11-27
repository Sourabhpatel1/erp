<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Badge } from "$lib/components/ui/badge";
  import { toast } from "svelte-sonner";
  import { Plus, Trash2, ArrowLeft, Save, Check } from "@lucide/svelte";

  let { data, form } = $props();

  function toInputDate(d: Date | string | null): string {
    if (!d) return new Date().toISOString().split("T")[0];
    return new Date(d).toISOString().split("T")[0];
  }

  let type = $state(data.journal.type);
  let date = $state(toInputDate(data.journal.date));
  let narration = $state(data.journal.narration);
  let referenceDoc = $state(data.journal.referenceDoc ?? "");
  let postImmediately = $state(false);
  let isSubmitting = $state(false);

  interface JournalLine {
    accountId: string;
    entryType: "DEBIT" | "CREDIT";
    amount: number;
    remarks: string;
  }

  let lines = $state<JournalLine[]>(
    data.lines.map((l: any) => ({
      accountId: l.accountId,
      entryType: l.entryType,
      amount: (l.amount || 0) / 100,
      remarks: l.remarks ?? "",
    }))
  );

  $effect(() => {
    if (form?.error) toast.error(form.error);
  });

  function addLine(entryType: "DEBIT" | "CREDIT" = "DEBIT") {
    lines.push({
      accountId: data.accounts[0]?.id ?? "",
      entryType,
      amount: 0,
      remarks: "",
    });
  }

  function removeLine(index: number) {
    if (lines.length > 2) {
      lines.splice(index, 1);
    }
  }

  const totalDebit = $derived(
    lines
      .filter((l) => l.entryType === "DEBIT")
      .reduce((sum, l) => sum + (Number(l.amount) || 0), 0)
  );
  const totalCredit = $derived(
    lines
      .filter((l) => l.entryType === "CREDIT")
      .reduce((sum, l) => sum + (Number(l.amount) || 0), 0)
  );
  const isBalanced = $derived(
    totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.005
  );
</script>

<div class="p-8 space-y-6 max-w-5xl mx-auto">
  <div>
    <a
      href="/accounting/journals/{data.journal.id}"
      class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-1"
    >
      <ArrowLeft class="h-3.5 w-3.5" />
      <span>Back to Voucher #{data.journal.number}</span>
    </a>
    <div class="flex items-center gap-2">
      <h1 class="text-3xl font-bold tracking-tight">Edit Draft Voucher #{data.journal.number}</h1>
      <Badge variant="secondary">DRAFT</Badge>
    </div>
  </div>

  <form
    method="POST"
    use:enhance={() => {
      isSubmitting = true;
      return async ({ update }) => {
        isSubmitting = false;
        await update();
      };
    }}
    class="space-y-6"
  >
    <input type="hidden" name="linesJson" value={JSON.stringify(lines)} />
    <input type="hidden" name="postImmediately" value={String(postImmediately)} />

    <Card.Root>
      <Card.Header>
        <Card.Title>Voucher Header</Card.Title>
      </Card.Header>
      <Card.Content class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <Label for="type">Voucher Type</Label>
          <select
            id="type"
            name="type"
            bind:value={type}
            class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
          >
            {#each data.voucherTypes as vt}
              <option value={vt}>{vt}</option>
            {/each}
          </select>
        </div>

        <div class="space-y-1.5">
          <Label for="date">Voucher Date</Label>
          <Input id="date" name="date" type="date" bind:value={date} required />
        </div>

        <div class="space-y-1.5">
          <Label for="referenceDoc">Reference #</Label>
          <Input id="referenceDoc" name="referenceDoc" bind:value={referenceDoc} placeholder="Optional" />
        </div>

        <div class="md:col-span-3 space-y-1.5">
          <Label for="narration">Narration *</Label>
          <Input id="narration" name="narration" bind:value={narration} required />
        </div>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between">
        <Card.Title>Debit & Credit Lines</Card.Title>
        <div class="flex gap-2">
          <Button type="button" variant="outline" size="sm" onclick={() => addLine("DEBIT")} class="gap-1">
            <Plus class="h-3.5 w-3.5" /> Add Debit
          </Button>
          <Button type="button" variant="outline" size="sm" onclick={() => addLine("CREDIT")} class="gap-1">
            <Plus class="h-3.5 w-3.5" /> Add Credit
          </Button>
        </div>
      </Card.Header>
      <Card.Content class="space-y-3">
        {#each lines as line, idx}
          <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-end border rounded-md p-3 bg-muted/20">
            <div class="md:col-span-4 space-y-1">
              <Label class="text-xs">Ledger Account</Label>
              <select
                bind:value={line.accountId}
                class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                {#each data.accounts as acc}
                  <option value={acc.id}>{acc.code ? `${acc.code} — ` : ""}{acc.name}</option>
                {/each}
              </select>
            </div>

            <div class="md:col-span-2 space-y-1">
              <Label class="text-xs">Dr / Cr</Label>
              <select
                bind:value={line.entryType}
                class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="DEBIT">DEBIT</option>
                <option value="CREDIT">CREDIT</option>
              </select>
            </div>

            <div class="md:col-span-2 space-y-1">
              <Label class="text-xs">Amount (₹)</Label>
              <Input type="number" step="0.01" min="0.01" bind:value={line.amount} />
            </div>

            <div class="md:col-span-3 space-y-1">
              <Label class="text-xs">Remarks</Label>
              <Input bind:value={line.remarks} placeholder="Optional" />
            </div>

            <div class="md:col-span-1 flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={lines.length <= 2}
                onclick={() => removeLine(idx)}
              >
                <Trash2 class="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        {/each}

        <div class="border-t pt-3 flex flex-wrap justify-between items-center text-sm">
          <div class="flex gap-6 font-mono">
            <span>Total Debits: <strong>₹{totalDebit.toFixed(2)}</strong></span>
            <span>Total Credits: <strong>₹{totalCredit.toFixed(2)}</strong></span>
          </div>
          <Badge variant={isBalanced ? "outline" : "destructive"}>
            {isBalanced ? "Balanced" : "Unbalanced"}
          </Badge>
        </div>
      </Card.Content>
    </Card.Root>

    <div class="flex justify-end gap-3">
      <a href="/accounting/journals/{data.journal.id}">
        <Button type="button" variant="outline">Cancel</Button>
      </a>
      <Button
        type="submit"
        variant="outline"
        disabled={isSubmitting}
        onclick={() => (postImmediately = false)}
        class="gap-1.5"
      >
        <Save class="h-4 w-4" />
        Save Draft
      </Button>
      <Button
        type="submit"
        disabled={isSubmitting || !isBalanced}
        onclick={() => (postImmediately = true)}
        class="gap-1.5"
      >
        <Check class="h-4 w-4" />
        Save & Post Voucher
      </Button>
    </div>
  </form>
</div>
