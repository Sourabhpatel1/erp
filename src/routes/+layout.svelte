<script lang="ts">
  import "./layout.css";
  import favicon from "$lib/assets/favicon.svg";
  import { page } from "$app/state";
  import type { LayoutProps } from "./$types";
  import { ModeWatcher, setMode, resetMode, userPrefersMode } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner";
  import {
    LayoutDashboard,
    BookOpen,
    ReceiptText,
    FileText,
    Percent,
    ShoppingCart,
    PlusCircle,
    Users,
    ShoppingBag,
    Building,
    Boxes,
    Package,
    History,
    Landmark,
    UserCheck,
    Building2,
    Calculator,
    ShieldCheck,
    LogOut,
    Sun,
    Moon,
    Monitor,
    Layers,
    User
  } from "@lucide/svelte";

  let { data, children }: LayoutProps = $props();

  const isAuthPage = $derived(
    page.url.pathname.startsWith("/auth/login") ||
    page.url.pathname.startsWith("/auth/setup-admin")
  );

  interface NavLink {
    label: string;
    href: string;
    icon: any;
    badge?: string;
    exact?: boolean;
    modules?: string[];
  }

  interface NavSection {
    title: string;
    items: NavLink[];
  }

  const navSections: NavSection[] = [
    {
      title: "Core",
      items: [
        { label: "Dashboard", href: "/", icon: LayoutDashboard, exact: true },
      ],
    },
    {
      title: "Finance & Accounting",
      items: [
        { label: "Chart of Accounts", href: "/accounting", icon: BookOpen, exact: true, modules: ["ACCOUNTS"] },
        { label: "Journal Vouchers", href: "/accounting/journals", icon: ReceiptText, modules: ["JOURNAL_VOUCHERS"] },
        { label: "Financial Reports", href: "/accounting/reports", icon: FileText, exact: true, modules: ["FINANCIAL_REPORTS"] },
        { label: "GST Tax Returns", href: "/accounting/reports/gst", icon: Percent, modules: ["FINANCIAL_REPORTS", "TAXES"] },
      ],
    },
    {
      title: "Sales & Invoicing",
      items: [
        { label: "Sales Register", href: "/sales", icon: ShoppingCart, exact: true, modules: ["SALES_INVOICES", "SALES_ORDERS", "SALES_QUOTATIONS", "SALES_RETURNS"] },
        { label: "New Sales Document", href: "/sales/new", icon: PlusCircle, exact: true, modules: ["SALES_INVOICES", "SALES_ORDERS", "SALES_QUOTATIONS", "SALES_RETURNS"] },
        { label: "Customers Directory", href: "/parties?tab=customers", icon: Users, modules: ["CUSTOMERS"] },
      ],
    },
    {
      title: "Purchases & Procurement",
      items: [
        { label: "Purchase Register", href: "/purchase", icon: ShoppingBag, exact: true, modules: ["PURCHASE_INVOICES", "PURCHASE_ORDERS", "PURCHASE_QUOTATIONS", "PURCHASE_RETURNS"] },
        { label: "New Purchase Bill", href: "/purchase/new", icon: PlusCircle, exact: true, modules: ["PURCHASE_INVOICES", "PURCHASE_ORDERS", "PURCHASE_QUOTATIONS", "PURCHASE_RETURNS"] },
        { label: "Vendors Directory", href: "/parties?tab=vendors", icon: Building, modules: ["VENDORS"] },
      ],
    },
    {
      title: "Inventory & Warehousing",
      items: [
        { label: "Stock Balances & Batches", href: "/inventory/stock", icon: Boxes, modules: ["STOCK_REPORTS", "STOCK_ACCOUNTING"] },
        { label: "Item Masters", href: "/inventory", icon: Package, exact: true, modules: ["PRODUCTS", "SERVICES", "WAREHOUSES"] },
        { label: "Movements Audit Ledger", href: "/inventory/movements", icon: History, modules: ["STOCK_REPORTS", "STOCK_ACCOUNTING"] },
      ],
    },
    {
      title: "Assets & Human Resources",
      items: [
        { label: "Fixed Assets", href: "/assets", icon: Landmark, modules: ["ASSETS"] },
        { label: "HR & Payroll", href: "/hr", icon: UserCheck, modules: ["EMPLOYEES", "PAYROLL"] },
      ],
    },
    {
      title: "Organization & Settings",
      items: [
        { label: "All Organizations", href: "/org", icon: Building2, exact: true, modules: ["ORGANIZATIONS"] },
        { label: "+ Create Organization", href: "/org/new", icon: PlusCircle, exact: true, modules: ["ORGANIZATIONS"] },
        { label: "Tax Masters", href: "/settings/taxes", icon: Calculator, modules: ["TAXES"] },
      ],
    },
  ];

  const visibleNavSections = $derived(
    navSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) =>
            !item.modules ||
            item.modules.some((m) => (data.allowedModules ?? []).includes(m as any))
        ),
      }))
      .filter((sec) => sec.items.length > 0)
  );

  function isItemActive(item: NavLink, url: { pathname: string; searchParams: { get: (name: string) => string | null } }): boolean {
    const [itemPath, itemQuery] = item.href.split("?");
    if (itemQuery) {
      if (url.pathname !== itemPath) return false;
      const itemParams = new URLSearchParams(itemQuery);
      for (const [key, val] of itemParams.entries()) {
        const currentVal = url.searchParams.get(key);
        // Default to "customers" tab when visiting /parties without ?tab
        if (itemPath === "/parties" && key === "tab" && !currentVal) {
          if (val !== "customers") return false;
        } else if (currentVal !== val) {
          return false;
        }
      }
      return true;
    }

    if (item.exact) {
      return url.pathname === itemPath;
    }
    return url.pathname === itemPath || url.pathname.startsWith(`${itemPath}/`);
  }
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <title>Enterprise ERP</title>
</svelte:head>

<ModeWatcher />
<Toaster richColors position="top-right" />

{#if isAuthPage}
  <main class="h-screen w-screen overflow-y-auto bg-muted/20">
    {@render children()}
  </main>
{:else}
  <div class="h-screen w-screen overflow-hidden flex bg-background">
    <!-- Sidebar -->
    <aside class="w-64 h-screen border-r border-border bg-sidebar flex flex-col shrink-0 overflow-hidden">
      <!-- Sidebar Brand Header (Fixed) -->
      <div class="h-16 shrink-0 flex items-center justify-between px-5 border-b border-sidebar-border bg-sidebar">
        <a href="/" class="flex items-center gap-2.5 font-bold text-base tracking-tight text-sidebar-foreground">
          <div class="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-black text-sm shadow-xs">
            <Layers class="h-4 w-4" />
          </div>
          <div class="flex flex-col">
            <span class="leading-none font-bold">Enterprise ERP</span>
            <span class="text-[10px] text-muted-foreground font-normal">Double-Entry & GST</span>
          </div>
        </a>
      </div>

      <!-- Active Organization Quick Switcher Card in Sidebar (Fixed) -->
      <div class="shrink-0 px-3 pt-3 pb-2 border-b border-sidebar-border bg-sidebar-accent/30">
        <div class="flex items-center justify-between mb-1.5 px-1">
          <span class="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Building2 class="h-3 w-3" />
            Active Workspace
          </span>
          <a href="/org" class="text-[10px] text-primary hover:underline font-medium">Manage</a>
        </div>
        {#if data.activeOrg}
          <div class="p-2 rounded-md bg-sidebar-accent border border-sidebar-border/60">
            <div class="font-bold text-xs truncate text-sidebar-foreground">{data.activeOrg.name}</div>
            <div class="flex items-center justify-between mt-1 text-[10px] text-muted-foreground font-mono">
              <span>{data.activeOrg.gstRegistration && data.activeOrg.gstin ? data.activeOrg.gstin : data.activeOrg.type.replace(/_/g, " ")}</span>
            </div>
          </div>
        {:else}
          <a
            href="/org/new"
            class="block p-2 rounded-md bg-primary/10 border border-primary/20 text-center text-xs font-semibold text-primary hover:bg-primary/20 transition-colors"
          >
            + Set Up Organization
          </a>
        {/if}
      </div>

      <!-- Navigation Sections: ONLY this section scrolls within sidebar -->
      <nav class="flex-1 min-h-0 px-3 py-3 space-y-4 overflow-y-auto">
        {#each visibleNavSections as section}
          <div>
            <div class="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
              {section.title}
            </div>
            <div class="space-y-0.5">
              {#each section.items as item}
                {@const active = isItemActive(item, page.url)}
                {@const Icon = item.icon}
                <a
                  href={item.href}
                  class="flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors {active
                    ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}"
                >
                  <div class="flex items-center gap-2 truncate">
                    <Icon class="h-4 w-4 shrink-0" />
                    <span class="truncate">{item.label}</span>
                  </div>
                  {#if item.badge}
                    <span class="text-[9px] px-1 py-0.2 rounded bg-primary/20 text-primary-foreground font-mono">
                      {item.badge}
                    </span>
                  {/if}
                </a>
              {/each}
            </div>
          </div>
        {/each}

        <!-- Administration Section (for System & Org Admins) -->
        {#if data.isSystemAdmin || data.isOrgAdmin}
          <div class="pt-2">
            <div class="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
              Administration
            </div>
            <div class="space-y-0.5">
              <a
                href="/admin/access"
                class="flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors {page.url.pathname.startsWith('/admin/access')
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}"
              >
                <div class="flex items-center gap-2">
                  <ShieldCheck class="h-4 w-4 shrink-0" />
                  <span>Access & Permissions</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 font-semibold text-primary">Admin</span>
              </a>
              {#if data.isSystemAdmin}
                <a
                  href="/admin/users"
                  class="flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors {page.url.pathname.startsWith('/admin/users')
                    ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}"
                >
                  <div class="flex items-center gap-2">
                    <Users class="h-4 w-4 shrink-0" />
                    <span>User Provisioning</span>
                  </div>
                  <span class="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 font-semibold text-primary">SysAdmin</span>
                </a>
              {/if}
            </div>
          </div>
        {/if}
      </nav>

      <!-- User Profile & Sign Out Footer (Fixed) -->
      <div class="shrink-0 p-3 border-t border-sidebar-border bg-sidebar-accent/20 space-y-1">
        {#if data.user}
          <div class="flex items-center justify-between text-xs">
            <div class="flex items-center gap-1.5 truncate">
              <User class="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span class="truncate font-semibold text-foreground text-xs">{data.user.fullName}</span>
            </div>
            {#if data.isSystemAdmin}
              <span class="text-[9px] bg-primary/15 text-primary font-bold px-1 py-0.5 rounded shrink-0">SysAdmin</span>
            {/if}
          </div>
          <div class="text-[10px] text-muted-foreground truncate pl-5">{data.user.email}</div>
          <form method="POST" action="/auth/logout" class="pt-1">
            <button
              type="submit"
              class="w-full text-left text-[11px] text-destructive hover:underline font-medium py-0.5 cursor-pointer flex items-center gap-1.5"
            >
              <LogOut class="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </form>
        {/if}
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex-1 flex flex-col h-screen min-w-0 overflow-hidden">
      <!-- Top header bar (Fixed) -->
      <header class="h-16 shrink-0 border-b border-border bg-card px-6 flex items-center justify-between">
        <!-- Organization Quick Selector -->
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase">
            <Building2 class="h-3.5 w-3.5" />
            <span>Organization:</span>
          </div>
          {#if data.userOrgs && data.userOrgs.length > 0}
            <select
              class="h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-semibold shadow-xs focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
              value={data.activeOrg?.id ?? ""}
              onchange={(e) => {
                const target = e.currentTarget;
                if (target.value === "new") {
                  window.location.href = "/org/new";
                } else if (target.value === "manage") {
                  window.location.href = "/org";
                } else if (target.value) {
                  window.location.href = `/org/switch?id=${target.value}&redirectTo=${encodeURIComponent(page.url.pathname)}`;
                }
              }}
            >
              {#each data.userOrgs as org}
                <option value={org.id}>{org.name}</option>
              {/each}
              <option value="manage">⚙️ Manage All Organizations...</option>
              <option value="new">+ Create New Organization</option>
            </select>
          {:else}
            <a
              href="/org/new"
              class="text-xs bg-primary text-primary-foreground font-semibold px-2.5 py-1 rounded hover:bg-primary/90 flex items-center gap-1.5"
            >
              <PlusCircle class="h-3.5 w-3.5" />
              <span>Create Organization</span>
            </a>
          {/if}
        </div>

        <!-- Right Header Badges, Links & Theme Switcher -->
        <div class="flex items-center gap-4">
          <a href="/accounting/journals" class="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5">
            <ReceiptText class="h-3.5 w-3.5" />
            <span>Journal Vouchers</span>
          </a>
          <span class="text-muted-foreground/30">|</span>
          <a href="/org" class="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5">
            <Building class="h-3.5 w-3.5" />
            <span>Organizations</span>
          </a>
          {#if data.activeOrg}
            <span class="text-muted-foreground/30">|</span>
            <span class="text-xs font-mono text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border">
              {data.activeOrg.gstRegistration && data.activeOrg.gstin ? `GSTIN: ${data.activeOrg.gstin}` : data.activeOrg.type.replace(/_/g, " ")}
            </span>
          {/if}
          <span class="text-muted-foreground/30">|</span>

          <!-- ModeWatcher Theme Switcher (Light / Dark / System) -->
          <div class="flex items-center rounded-md border border-input p-0.5 bg-muted/40">
            <button
              type="button"
              onclick={() => setMode("light")}
              class="p-1.5 rounded-sm transition-colors cursor-pointer {userPrefersMode.current === 'light' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'}"
              title="Light theme"
              aria-label="Switch to light theme"
            >
              <Sun class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onclick={() => setMode("dark")}
              class="p-1.5 rounded-sm transition-colors cursor-pointer {userPrefersMode.current === 'dark' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'}"
              title="Dark theme"
              aria-label="Switch to dark theme"
            >
              <Moon class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onclick={() => resetMode()}
              class="p-1.5 rounded-sm transition-colors cursor-pointer {userPrefersMode.current === 'system' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'}"
              title="System theme"
              aria-label="Follow system theme"
            >
              <Monitor class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <!-- Main page content: ONLY this scrolls -->
      <main class="flex-1 min-h-0 overflow-y-auto">
        {@render children()}
      </main>
    </div>
  </div>
{/if}
