<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { Printer } from "@lucide/svelte";

  let { data } = $props();

  let activeTab = $state<"gstr3b" | "gstr1" | "hsn">("gstr3b");
  let fromDate = $state("");
  let toDate = $state("");

  $effect(() => {
    if (!fromDate && data.period.from) fromDate = data.period.from;
    if (!toDate && data.period.to) toDate = data.period.to;
  });

  function formatCurrency(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(paise / 100);
  }

  function formatDate(d: Date | string | null): string {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function downloadGstJson() {
    const payload = {
      gstin: data.organization.gstin || "UNREGISTERED",
      fp: `${data.period.from.slice(5, 7)}${data.period.from.slice(0, 4)}`,
      b2b: data.gstr1.b2b.map((inv: any) => ({
        ctin: inv.customerGstin,
        inv: [
          {
            inum: inv.number,
            idt: inv.date,
            val: inv.grandTotal / 100,
            pos: "27",
            rchrg: inv.isReverseCharge ? "Y" : "N",
            inv_typ: "R",
            itms: [
              {
                num: 1,
                itm_det: {
                  txval: inv.taxableValue / 100,
                  rt: 18.0,
                  camt: inv.cgst / 100,
                  samt: inv.sgst / 100,
                  iamt: inv.igst / 100,
                },
              },
            ],
          },
        ],
      })),
      b2cs: data.gstr1.b2c.map((inv: any) => ({
        txval: inv.taxableValue / 100,
        camt: inv.cgst / 100,
        samt: inv.sgst / 100,
      })),
      hsn: {
        data: data.gstr1.hsnSummary.map((h: any, i: number) => ({
          num: i + 1,
          hsn_sc: h.code,
          desc: h.desc,
          uqc: "NOS",
          qty: h.qty,
          txval: h.taxable / 100,
          camt: Math.round(h.tax / 2) / 100,
          samt: (h.tax - Math.round(h.tax / 2)) / 100,
        })),
      },
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `GSTR1_${data.organization.gstin || "ORG"}_${data.period.from}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a href="/accounting/reports" class="text-xs text-muted-foreground hover:underline">
          &larr; Back to Financial Statements
        </a>
      </div>
      <h1 class="text-3xl font-bold tracking-tight">Indian Statutory GST Returns</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Automated GSTR-1 outward supplies return and GSTR-3B tax payment computation.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <a href="/accounting/reports/gst/print?from={data.period.from}&to={data.period.to}">
        <Button variant="outline" class="flex items-center gap-1.5 cursor-pointer">
          <Printer class="h-4 w-4" />
          <span>Print GST Summary</span>
        </Button>
      </a>
      <Button onclick={downloadGstJson}>
        Export GSTR-1 JSON
      </Button>
    </div>
  </div>

  <!-- Filters / Date Range -->
  <Card.Root>
    <Card.Content class="p-4">
      <form method="GET" class="flex flex-col sm:flex-row items-end gap-4">
        <div class="space-y-1 w-full sm:w-48">
          <Label for="from">Return Period From</Label>
          <Input id="from" name="from" type="date" bind:value={fromDate} />
        </div>
        <div class="space-y-1 w-full sm:w-48">
          <Label for="to">Return Period To</Label>
          <Input id="to" name="to" type="date" bind:value={toDate} />
        </div>
        <Button type="submit" variant="secondary">Apply Period</Button>
      </form>
    </Card.Content>
  </Card.Root>

  <!-- KPI Summary Cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Total Output Tax Liability</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">
          {formatCurrency(data.gstr3b.outward.totalTax)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">
          CGST: {formatCurrency(data.gstr3b.outward.cgst)} | SGST: {formatCurrency(data.gstr3b.outward.sgst)}
        </p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Eligible Input Tax Credit (ITC)</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-green-600 dark:text-green-400">
          {formatCurrency(data.gstr3b.itc.totalItc)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">
          CGST: {formatCurrency(data.gstr3b.itc.cgst)} | SGST: {formatCurrency(data.gstr3b.itc.sgst)}
        </p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Net GST Cash Payable</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
          {formatCurrency(data.gstr3b.netPayable.total)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">
          {#if data.gstr3b.netPayable.excessItc > 0}
            ITC carry-forward: {formatCurrency(data.gstr3b.netPayable.excessItc)}
          {:else}
            Payable via GST PMT-06 challan
          {/if}
        </p>
      </Card.Content>
    </Card.Root>
  </div>

  <!-- Tabs Navigation -->
  <div class="flex items-center gap-2 border-b border-border">
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'gstr3b' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
      onclick={() => (activeTab = "gstr3b")}
    >
      GSTR-3B Computation
    </button>
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'gstr1' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
      onclick={() => (activeTab = "gstr1")}
    >
      GSTR-1 Outward Invoices ({data.gstr1.b2b.length + data.gstr1.b2c.length})
    </button>
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'hsn' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
      onclick={() => (activeTab = "hsn")}
    >
      HSN / SAC Summary ({data.gstr1.hsnSummary.length})
    </button>
  </div>

  <!-- Tab Content: GSTR-3B -->
  {#if activeTab === "gstr3b"}
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">
          Section 3.1 & 4.0: Summary Statement of Returns (GSTR-3B)
        </Card.Title>
        <Card.Description>
          Legal GST computation for monthly return filing under CGST / SGST Act 2017.
        </Card.Description>
      </Card.Header>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Nature of Supplies</Table.Head>
              <Table.Head class="text-right">Total Taxable Value (₹)</Table.Head>
              <Table.Head class="text-right">Central Tax (CGST)</Table.Head>
              <Table.Head class="text-right">State / UT Tax (SGST)</Table.Head>
              <Table.Head class="text-right">Integrated Tax (IGST)</Table.Head>
              <Table.Head class="text-right">Total Tax (₹)</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row class="font-medium bg-muted/20">
              <Table.Cell>3.1 (a) Outward Taxable Supplies (Other than zero rated)</Table.Cell>
              <Table.Cell class="text-right font-mono">{formatCurrency(data.gstr3b.outward.taxable)}</Table.Cell>
              <Table.Cell class="text-right font-mono">{formatCurrency(data.gstr3b.outward.cgst)}</Table.Cell>
              <Table.Cell class="text-right font-mono">{formatCurrency(data.gstr3b.outward.sgst)}</Table.Cell>
              <Table.Cell class="text-right font-mono">{formatCurrency(data.gstr3b.outward.igst)}</Table.Cell>
              <Table.Cell class="text-right font-mono font-bold text-primary">{formatCurrency(data.gstr3b.outward.totalTax)}</Table.Cell>
            </Table.Row>

            <Table.Row class="font-medium bg-green-500/5">
              <Table.Cell>4.0 (A) (5) All Other Input Tax Credit (ITC) Available</Table.Cell>
              <Table.Cell class="text-right font-mono">{formatCurrency(data.gstr3b.itc.taxable)}</Table.Cell>
              <Table.Cell class="text-right font-mono text-green-700 dark:text-green-400">
                {formatCurrency(data.gstr3b.itc.cgst)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-green-700 dark:text-green-400">
                {formatCurrency(data.gstr3b.itc.sgst)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-green-700 dark:text-green-400">
                {formatCurrency(data.gstr3b.itc.igst)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono font-bold text-green-700 dark:text-green-400">
                {formatCurrency(data.gstr3b.itc.totalItc)}
              </Table.Cell>
            </Table.Row>

            <Table.Row class="font-bold bg-amber-500/10 text-base">
              <Table.Cell>5.0 Net Tax Payable in Cash (Liability minus ITC)</Table.Cell>
              <Table.Cell class="text-right font-mono">—</Table.Cell>
              <Table.Cell class="text-right font-mono text-amber-700 dark:text-amber-400">
                {formatCurrency(data.gstr3b.netPayable.cgst)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-amber-700 dark:text-amber-400">
                {formatCurrency(data.gstr3b.netPayable.sgst)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-amber-700 dark:text-amber-400">
                {formatCurrency(data.gstr3b.netPayable.igst)}
              </Table.Cell>
              <Table.Cell class="text-right font-mono text-primary text-lg">
                {formatCurrency(data.gstr3b.netPayable.total)}
              </Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab Content: GSTR-1 Invoices -->
  {#if activeTab === "gstr1"}
    <div class="space-y-6">
      <!-- B2B Table -->
      <Card.Root>
        <Card.Header>
          <Card.Title class="text-base font-semibold">
            Table 4A, 4B, 4C, 6B, 6C – B2B Invoices (Taxable Outward Supplies to Registered Persons)
          </Card.Title>
        </Card.Header>
        <Card.Content class="p-0">
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head>GSTIN of Recipient</Table.Head>
                <Table.Head>Customer Name</Table.Head>
                <Table.Head>Invoice #</Table.Head>
                <Table.Head>Date</Table.Head>
                <Table.Head class="text-right">Taxable Value (₹)</Table.Head>
                <Table.Head class="text-right">Central Tax</Table.Head>
                <Table.Head class="text-right">State Tax</Table.Head>
                <Table.Head class="text-right">Total Invoice (₹)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#if data.gstr1.b2b.length === 0}
                <Table.Row>
                  <Table.Cell colspan={8} class="text-center py-6 text-muted-foreground">
                    No registered B2B outward invoices for this period.
                  </Table.Cell>
                </Table.Row>
              {:else}
                {#each data.gstr1.b2b as inv}
                  <Table.Row>
                    <Table.Cell class="font-mono text-xs font-semibold">{inv.customerGstin}</Table.Cell>
                    <Table.Cell class="font-medium text-sm">{inv.customerName}</Table.Cell>
                    <Table.Cell class="font-mono text-xs">{inv.number}</Table.Cell>
                    <Table.Cell class="text-xs text-muted-foreground">{formatDate(inv.date)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs">{formatCurrency(inv.taxableValue)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs">{formatCurrency(inv.cgst)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs">{formatCurrency(inv.sgst)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs font-bold text-primary">{formatCurrency(inv.grandTotal)}</Table.Cell>
                  </Table.Row>
                {/each}
              {/if}
            </Table.Body>
          </Table.Root>
        </Card.Content>
      </Card.Root>

      <!-- B2C Table -->
      <Card.Root>
        <Card.Header>
          <Card.Title class="text-base font-semibold">
            Table 7 – B2C (Others) Supplies to Unregistered Persons
          </Card.Title>
        </Card.Header>
        <Card.Content class="p-0">
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head>Customer</Table.Head>
                <Table.Head>Invoice #</Table.Head>
                <Table.Head>Date</Table.Head>
                <Table.Head class="text-right">Taxable Value (₹)</Table.Head>
                <Table.Head class="text-right">Central Tax</Table.Head>
                <Table.Head class="text-right">State Tax</Table.Head>
                <Table.Head class="text-right">Total Invoice (₹)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#if data.gstr1.b2c.length === 0}
                <Table.Row>
                  <Table.Cell colspan={7} class="text-center py-6 text-muted-foreground">
                    No B2C outward invoices for this period.
                  </Table.Cell>
                </Table.Row>
              {:else}
                {#each data.gstr1.b2c as inv}
                  <Table.Row>
                    <Table.Cell class="font-medium text-sm">{inv.customerName}</Table.Cell>
                    <Table.Cell class="font-mono text-xs">{inv.number}</Table.Cell>
                    <Table.Cell class="text-xs text-muted-foreground">{formatDate(inv.date)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs">{formatCurrency(inv.taxableValue)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs">{formatCurrency(inv.cgst)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs">{formatCurrency(inv.sgst)}</Table.Cell>
                    <Table.Cell class="text-right font-mono text-xs font-bold text-primary">{formatCurrency(inv.grandTotal)}</Table.Cell>
                  </Table.Row>
                {/each}
              {/if}
            </Table.Body>
          </Table.Root>
        </Card.Content>
      </Card.Root>
    </div>
  {/if}

  <!-- Tab Content: HSN Summary -->
  {#if activeTab === "hsn"}
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">
          Table 12 – HSN/SAC Summary of Outward Supplies
        </Card.Title>
        <Card.Description>Classification codes, quantity, and turnover breakdown.</Card.Description>
      </Card.Header>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>HSN / SAC Code</Table.Head>
              <Table.Head>Description</Table.Head>
              <Table.Head class="text-right">Total Quantity</Table.Head>
              <Table.Head class="text-right">Taxable Turnover (₹)</Table.Head>
              <Table.Head class="text-right">Total GST Amount (₹)</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if data.gstr1.hsnSummary.length === 0}
              <Table.Row>
                <Table.Cell colspan={5} class="text-center py-6 text-muted-foreground">
                  No outward transactions recorded.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each data.gstr1.hsnSummary as h}
                <Table.Row>
                  <Table.Cell class="font-mono text-xs font-semibold">{h.code}</Table.Cell>
                  <Table.Cell class="text-sm">{h.desc}</Table.Cell>
                  <Table.Cell class="text-right font-mono text-xs">{h.qty}</Table.Cell>
                  <Table.Cell class="text-right font-mono text-xs font-medium">{formatCurrency(h.taxable)}</Table.Cell>
                  <Table.Cell class="text-right font-mono text-xs font-bold text-primary">{formatCurrency(h.tax)}</Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}
</div>
