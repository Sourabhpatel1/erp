<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";

  const reports = [
    {
      title: "Trial Balance",
      description: "Summary of debit and credit closing balances for all active ledger accounts with balance verification.",
      href: "/accounting/reports/trial-balance",
      badge: "Core Verification",
    },
    {
      title: "General Ledger Statement",
      description: "Transaction register for a specific account with chronological entries and running balance calculation.",
      href: "/accounting/reports/ledger",
      badge: "Audit & Analysis",
    },
    {
      title: "Profit & Loss Statement (P&L)",
      description: "Operating revenues, cost of goods sold, gross margin, operating expenses, and net profit over a financial period.",
      href: "/accounting/reports/profit-loss",
      badge: "Income Statement",
    },
    {
      title: "Balance Sheet",
      description: "Summary of financial position: Total Assets versus Total Liabilities and Owners Equity at a given date.",
      href: "/accounting/reports/balance-sheet",
      badge: "Financial Position",
    },
    {
      title: "Cash Flow Statement",
      description: "Operating, Investing, and Financing cash flows (Indirect Method) reconciling Opening Cash to Closing Cash.",
      href: "/accounting/reports/cash-flow",
      badge: "Liquidity & Treasury",
    },
    {
      title: "Indian GST Returns (GSTR-1 & GSTR-3B)",
      description: "B2B/B2C outward supplies register, HSN breakdown, Eligible ITC from purchases, and net tax payable calculation.",
      href: "/accounting/reports/gst",
      badge: "Tax Compliance",
    },
  ];
</script>

<div class="p-8 space-y-6 max-w-6xl mx-auto">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Financial Statements & Reports</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Real-time double-entry accounting reports computed directly from posted general journals.
      </p>
    </div>
    <a href="/accounting/journals">
      <Button variant="outline">View Journals</Button>
    </a>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
    {#each reports as r}
      <Card.Root class="p-6 flex flex-col justify-between hover:border-primary/50 transition-colors">
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary">
              {r.badge}
            </span>
          </div>
          <Card.Title class="text-xl">{r.title}</Card.Title>
          <Card.Description class="text-sm leading-relaxed">
            {r.description}
          </Card.Description>
        </div>
        <div class="pt-6">
          <a href={r.href} class="block">
            <Button variant="secondary" class="w-full">
              Generate Report →
            </Button>
          </a>
        </div>
      </Card.Root>
    {/each}
  </div>
</div>
