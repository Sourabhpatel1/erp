<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();

  let activeTab = $state<"employees" | "runs" | "structures" | "departments">("employees");
  let searchQuery = $state("");
  let isSubmitting = $state(false);

  let showDeptModal = $state(false);
  let showStructureModal = $state(false);
  let showAssignModal = $state(false);
  let editingDept = $state<any>(null);
  let editingStructure = $state<any>(null);

  // Assign Salary modal state
  let assignEmployeeId = $state("");
  let assignStructureId = $state("");
  let assignMonthlyCtc = $state(50000);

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

  const filteredEmployees = $derived(
    data.employees.filter((e: any) => {
      const q = searchQuery.toLowerCase().trim();
      return (
        !q ||
        e.employeeCode.toLowerCase().includes(q) ||
        `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) ||
        (e.designation && e.designation.toLowerCase().includes(q)) ||
        (e.departmentName && e.departmentName.toLowerCase().includes(q))
      );
    })
  );

  const totalMonthlyCommittedSalary = $derived(
    data.employees.reduce((sum: number, e: any) => sum + (e.salaryBaseAmount || 0), 0)
  );

  const activeEmployeeCount = $derived(
    data.employees.filter((e: any) => e.status === "ACTIVE").length
  );

  const lastPayrollRun = $derived(data.payrollRuns[0] || null);

  const expenseAccounts = $derived(
    data.accounts.filter((a: any) => a.type === "EXPENSES")
  );
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Human Resources & Payroll</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Employee master directory, Indian statutory CTC structures, monthly payroll runs, and disbursement journals.
      </p>
    </div>
    <div class="flex items-center gap-3">
      <Button
        variant="outline"
        onclick={() => {
          showAssignModal = !showAssignModal;
          showDeptModal = false;
          showStructureModal = false;
        }}
      >
        Assign Salary CTC
      </Button>
      <a href="/hr/payroll/new">
        <Button variant="outline">+ Run Payroll</Button>
      </a>
      <a href="/hr/employees/new">
        <Button>+ Onboard Employee</Button>
      </a>
    </div>
  </div>

  <!-- Messages -->
  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Human Resources master updated successfully.
    </div>
  {/if}

  <!-- Assign Salary Modal -->
  {#if showAssignModal}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title class="text-lg">Assign Salary Structure & Base CTC</Card.Title>
        <Card.Description>Attach an employee to an earnings/deductions structure with effective monthly CTC.</Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          method="POST"
          action="?/assignSalary"
          use:enhance={() => {
            isSubmitting = true;
            return async ({ update }) => {
              isSubmitting = false;
              await update();
              if (!form?.error) showAssignModal = false;
            };
          }}
          class="space-y-4"
        >
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label for="empSelect">Employee *</Label>
              <select
                id="empSelect"
                name="employeeId"
                bind:value={assignEmployeeId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled selected>Select employee...</option>
                {#each data.employees as e}
                  <option value={e.id}>{e.firstName} {e.lastName} ({e.employeeCode})</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="structSelect">Salary Structure *</Label>
              <select
                id="structSelect"
                name="salaryStructureId"
                bind:value={assignStructureId}
                required
                class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="" disabled selected>Select structure...</option>
                {#each data.structures as s}
                  <option value={s.id}>{s.name}</option>
                {/each}
              </select>
            </div>

            <div class="space-y-2">
              <Label for="monthlyCtc">Monthly Base CTC (₹) *</Label>
              <Input
                id="monthlyCtc"
                name="monthlyCtc"
                type="number"
                step="100"
                min="1"
                bind:value={assignMonthlyCtc}
                required
              />
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onclick={() => (showAssignModal = false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Assigning..." : "Save Assignment"}
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- KPI Cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Active Headcount</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">{activeEmployeeCount}</div>
        <p class="text-xs text-muted-foreground mt-1">Employees currently on company payroll</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Committed Monthly Payroll</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-primary">
          {formatCurrency(totalMonthlyCommittedSalary)}
        </div>
        <p class="text-xs text-muted-foreground mt-1">Aggregated active base salary CTC</p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="pb-2">
        <Card.Title class="text-sm font-medium text-muted-foreground">Last Payroll Disbursed</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold font-mono text-green-600 dark:text-green-400">
          {lastPayrollRun ? formatCurrency(lastPayrollRun.netPayableAmount) : "—"}
        </div>
        <p class="text-xs text-muted-foreground mt-1">
          {lastPayrollRun ? `Run #${lastPayrollRun.runNumber}` : "No completed payroll runs yet"}
        </p>
      </Card.Content>
    </Card.Root>
  </div>

  <!-- Tabs Navigation -->
  <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
    <div class="flex items-center gap-2 border-b border-border">
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'employees' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "employees")}
      >
        Employees ({data.employees.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'runs' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "runs")}
      >
        Payroll Runs ({data.payrollRuns.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'structures' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "structures")}
      >
        Salary Structures ({data.structures.length})
      </button>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === 'departments' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground'}"
        onclick={() => (activeTab = "departments")}
      >
        Departments ({data.departments.length})
      </button>
    </div>

    {#if activeTab === "employees"}
      <Input
        placeholder="Search code, name, designation..."
        bind:value={searchQuery}
        class="w-full sm:w-64"
      />
    {/if}
  </div>

  <!-- Tab Content: Employees -->
  {#if activeTab === "employees"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Code</Table.Head>
              <Table.Head>Employee Name</Table.Head>
              <Table.Head>Designation & Dept</Table.Head>
              <Table.Head>Joining Date</Table.Head>
              <Table.Head class="text-right">Monthly Base CTC</Table.Head>
              <Table.Head>Salary Structure</Table.Head>
              <Table.Head class="text-center">Status</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if filteredEmployees.length === 0}
              <Table.Row>
                <Table.Cell colspan={8} class="text-center py-8 text-muted-foreground">
                  No employees found. Click "+ Onboard Employee" to add one.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each filteredEmployees as e}
                <Table.Row>
                  <Table.Cell class="font-mono font-semibold text-primary">
                    <a href="/hr/employees/{e.id}" class="hover:underline">{e.employeeCode}</a>
                  </Table.Cell>
                  <Table.Cell>
                    <a href="/hr/employees/{e.id}" class="font-medium text-sm hover:underline">
                      {e.firstName} {e.lastName}
                    </a>
                    {#if e.emailAddress}
                      <div class="text-xs text-muted-foreground">{e.emailAddress}</div>
                    {/if}
                  </Table.Cell>
                  <Table.Cell>
                    <div class="text-sm">{e.designation || "—"}</div>
                    <span class="text-xs text-muted-foreground">{e.departmentName || "General"}</span>
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(e.dateOfJoining)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono font-semibold">
                    {e.salaryBaseAmount ? formatCurrency(e.salaryBaseAmount) : "Not Assigned"}
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground">
                    {e.salaryStructureName || "—"}
                  </Table.Cell>
                  <Table.Cell class="text-center">
                    {#if e.status === "ACTIVE"}
                      <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400 font-mono text-xs">
                        ACTIVE
                      </Badge>
                    {:else}
                      <Badge variant="secondary" class="font-mono text-xs">{e.status}</Badge>
                    {/if}
                  </Table.Cell>
                  <Table.Cell class="text-right">
                    <a href="/hr/employees/{e.id}">
                      <Button variant="ghost" size="sm" class="text-xs h-7 px-2">Edit</Button>
                    </a>
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab Content: Payroll Runs -->
  {#if activeTab === "runs"}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Run Number</Table.Head>
              <Table.Head>Period</Table.Head>
              <Table.Head class="text-right">Gross Earnings</Table.Head>
              <Table.Head class="text-right">Total Deductions</Table.Head>
              <Table.Head class="text-right">Net Salaries Payable</Table.Head>
              <Table.Head class="text-center">Status</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if data.payrollRuns.length === 0}
              <Table.Row>
                <Table.Cell colspan={7} class="text-center py-8 text-muted-foreground">
                  No payroll runs processed yet. Click "+ Run Payroll" to calculate this month's payroll.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each data.payrollRuns as r}
                <Table.Row>
                  <Table.Cell class="font-mono font-semibold">
                    <a href="/hr/payroll/{r.id}" class="text-primary hover:underline">
                      {r.runNumber}
                    </a>
                    {#if r.journalNumber}
                      <span class="block text-xs font-mono text-muted-foreground">
                        JV: {r.journalNumber}
                      </span>
                    {/if}
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground">
                    {formatDate(r.periodStartDate)} – {formatDate(r.periodEndDate)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-sm">
                    {formatCurrency(r.grossEarningsAmount)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-sm text-amber-600 dark:text-amber-400">
                    {formatCurrency(r.totalDeductionsAmount)}
                  </Table.Cell>
                  <Table.Cell class="text-right font-mono text-base font-bold text-primary">
                    {formatCurrency(r.netPayableAmount)}
                  </Table.Cell>
                  <Table.Cell class="text-center">
                    {#if r.status === "POSTED"}
                      <Badge variant="outline" class="bg-green-500/10 text-green-700 dark:text-green-400 font-mono text-xs">
                        POSTED
                      </Badge>
                    {:else}
                      <Badge variant="secondary" class="font-mono text-xs">DRAFT</Badge>
                    {/if}
                  </Table.Cell>
                  <Table.Cell class="text-right">
                    <a href="/hr/payroll/{r.id}">
                      <Button variant="ghost" size="sm" class="text-xs">
                        Details &rarr;
                      </Button>
                    </a>
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab Content: Salary Structures -->
  {#if activeTab === "structures"}
    <div class="space-y-4">
      <div class="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onclick={() => (showStructureModal = !showStructureModal)}
        >
          {showStructureModal ? "Close" : "+ New Salary Structure"}
        </Button>
      </div>

      {#if showStructureModal}
        <Card.Root class="border-primary/20 shadow-md">
          <Card.Header>
            <Card.Title class="text-lg">Create Indian Statutory Salary Structure</Card.Title>
            <Card.Description>Generates standardized Basic (50%), HRA (40%), and Special Allowance components.</Card.Description>
          </Card.Header>
          <Card.Content>
            <form
              method="POST"
              action="?/createStructure"
              use:enhance={() => {
                isSubmitting = true;
                return async ({ update }) => {
                  isSubmitting = false;
                  await update();
                  if (!form?.error) showStructureModal = false;
                };
              }}
              class="space-y-4"
            >
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div class="space-y-2">
                  <Label for="structName">Structure Name *</Label>
                  <Input
                    id="structName"
                    name="name"
                    placeholder="e.g. Standard Executive CTC Structure"
                    required
                  />
                </div>

                <div class="space-y-2">
                  <Label for="structCode">Code</Label>
                  <Input
                    id="structCode"
                    name="code"
                    placeholder="e.g. CTC-EXEC-M"
                  />
                </div>

                <div class="space-y-2">
                  <Label for="expAccount">Salary Expense Ledger *</Label>
                  <select
                    id="expAccount"
                    name="expenseAccountId"
                    required
                    class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                  >
                    <option value="" disabled selected>Select expense account...</option>
                    {#each expenseAccounts as a}
                      <option value={a.id}>{a.name}</option>
                    {/each}
                  </select>
                </div>
              </div>

              <div class="flex justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onclick={() => (showStructureModal = false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Save Structure"}
                </Button>
              </div>
            </form>
          </Card.Content>
        </Card.Root>
      {/if}

      <Card.Root>
        <Card.Content class="p-0">
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head>Structure Name</Table.Head>
                <Table.Head>Code</Table.Head>
                <Table.Head>Pay Frequency</Table.Head>
                <Table.Head>Description</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#if data.structures.length === 0}
                <Table.Row>
                  <Table.Cell colspan={5} class="text-center py-8 text-muted-foreground">
                    No salary structures created yet.
                  </Table.Cell>
                </Table.Row>
              {:else}
                {#each data.structures as s}
                  <Table.Row>
                    <Table.Cell class="font-medium text-sm">{s.name}</Table.Cell>
                    <Table.Cell class="font-mono text-xs">{s.code || "—"}</Table.Cell>
                    <Table.Cell class="text-xs">{s.payFrequency}</Table.Cell>
                    <Table.Cell class="text-xs text-muted-foreground">{s.description || "Standard components"}</Table.Cell>
                    <Table.Cell class="text-right">
                      <Button type="button" variant="ghost" size="sm" class="text-xs h-7 px-2" onclick={() => (editingStructure = { ...s })}>
                        Edit
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                {/each}
              {/if}
            </Table.Body>
          </Table.Root>
        </Card.Content>
      </Card.Root>

      {#if editingStructure}
        <Card.Root class="border-primary/20 shadow-md">
          <Card.Header>
            <Card.Title class="text-lg">Edit Salary Structure: {editingStructure.name}</Card.Title>
          </Card.Header>
          <Card.Content>
            <form
              method="POST"
              action="?/updateStructure"
              use:enhance={() => {
                isSubmitting = true;
                return async ({ update }) => {
                  isSubmitting = false;
                  editingStructure = null;
                  await update();
                };
              }}
              class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
            >
              <input type="hidden" name="id" value={editingStructure.id} />
              <div class="space-y-1.5">
                <Label for="es-name">Structure Name *</Label>
                <Input id="es-name" name="name" bind:value={editingStructure.name} required />
              </div>
              <div class="space-y-1.5">
                <Label for="es-code">Code</Label>
                <Input id="es-code" name="code" bind:value={editingStructure.code} />
              </div>
              <div class="space-y-1.5">
                <Label for="es-desc">Description</Label>
                <Input id="es-desc" name="description" bind:value={editingStructure.description} />
              </div>
              <div class="sm:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="outline" onclick={() => (editingStructure = null)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>Save Changes</Button>
              </div>
            </form>
          </Card.Content>
        </Card.Root>
      {/if}
    </div>
  {/if}

  <!-- Tab Content: Departments -->
  {#if activeTab === "departments"}
    <div class="space-y-4">
      <div class="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onclick={() => (showDeptModal = !showDeptModal)}
        >
          {showDeptModal ? "Close" : "+ New Department"}
        </Button>
      </div>

      {#if showDeptModal}
        <Card.Root class="border-primary/20 shadow-md">
          <Card.Header>
            <Card.Title class="text-lg">Create Department</Card.Title>
            <Card.Description>Organize staff into operational units and cost centers.</Card.Description>
          </Card.Header>
          <Card.Content>
            <form
              method="POST"
              action="?/createDepartment"
              use:enhance={() => {
                isSubmitting = true;
                return async ({ update }) => {
                  isSubmitting = false;
                  await update();
                  if (!form?.error) showDeptModal = false;
                };
              }}
              class="space-y-4"
            >
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div class="space-y-2">
                  <Label for="deptName">Department Name *</Label>
                  <Input
                    id="deptName"
                    name="name"
                    placeholder="e.g. Engineering & IT"
                    required
                  />
                </div>

                <div class="space-y-2">
                  <Label for="deptCode">Department Code</Label>
                  <Input
                    id="deptCode"
                    name="code"
                    placeholder="e.g. ENG"
                  />
                </div>

                <div class="space-y-2">
                  <Label for="deptDesc">Description</Label>
                  <Input
                    id="deptDesc"
                    name="description"
                    placeholder="e.g. Software product development"
                  />
                </div>
              </div>

              <div class="flex justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onclick={() => (showDeptModal = false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Create Department"}
                </Button>
              </div>
            </form>
          </Card.Content>
        </Card.Root>
      {/if}

      <Card.Root>
        <Card.Content class="p-0">
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head>Department Name</Table.Head>
                <Table.Head>Code</Table.Head>
                <Table.Head>Description</Table.Head>
                <Table.Head class="text-right">Actions</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#if data.departments.length === 0}
                <Table.Row>
                  <Table.Cell colspan={4} class="text-center py-8 text-muted-foreground">
                    No departments created yet.
                  </Table.Cell>
                </Table.Row>
              {:else}
                {#each data.departments as d}
                  <Table.Row>
                    <Table.Cell class="font-medium text-sm">{d.name}</Table.Cell>
                    <Table.Cell class="font-mono text-xs">{d.code || "—"}</Table.Cell>
                    <Table.Cell class="text-xs text-muted-foreground">{d.description || "—"}</Table.Cell>
                    <Table.Cell class="text-right">
                      <Button type="button" variant="ghost" size="sm" class="text-xs h-7 px-2" onclick={() => (editingDept = { ...d })}>
                        Edit
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                {/each}
              {/if}
            </Table.Body>
          </Table.Root>
        </Card.Content>
      </Card.Root>

      {#if editingDept}
        <Card.Root class="border-primary/20 shadow-md">
          <Card.Header>
            <Card.Title class="text-lg">Edit Department: {editingDept.name}</Card.Title>
          </Card.Header>
          <Card.Content>
            <form
              method="POST"
              action="?/updateDepartment"
              use:enhance={() => {
                isSubmitting = true;
                return async ({ update }) => {
                  isSubmitting = false;
                  editingDept = null;
                  await update();
                };
              }}
              class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
            >
              <input type="hidden" name="id" value={editingDept.id} />
              <div class="space-y-1.5">
                <Label for="ed-name">Department Name *</Label>
                <Input id="ed-name" name="name" bind:value={editingDept.name} required />
              </div>
              <div class="space-y-1.5">
                <Label for="ed-code">Code</Label>
                <Input id="ed-code" name="code" bind:value={editingDept.code} />
              </div>
              <div class="space-y-1.5">
                <Label for="ed-desc">Description</Label>
                <Input id="ed-desc" name="description" bind:value={editingDept.description} />
              </div>
              <div class="sm:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="outline" onclick={() => (editingDept = null)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>Save Changes</Button>
              </div>
            </form>
          </Card.Content>
        </Card.Root>
      {/if}
    </div>
  {/if}
</div>
