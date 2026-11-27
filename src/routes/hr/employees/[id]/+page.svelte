<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Badge } from "$lib/components/ui/badge";
  import { ArrowLeft, Save } from "@lucide/svelte";

  let { data, form } = $props();

  function toInputDate(d: Date | string | null): string {
    if (!d) return "";
    return new Date(d).toISOString().split("T")[0];
  }

  let isSubmitting = $state(false);
</script>

<div class="p-8 space-y-6 max-w-4xl mx-auto">
  <div>
    <a href="/hr" class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-1">
      <ArrowLeft class="h-3.5 w-3.5" />
      <span>Back to HR & Payroll</span>
    </a>
    <div class="flex items-center gap-3">
      <h1 class="text-3xl font-bold tracking-tight">
        Edit Employee: {data.employee.firstName} {data.employee.lastName}
      </h1>
      <Badge variant="outline" class="font-mono">{data.employee.employeeCode}</Badge>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}
  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Employee profile updated successfully.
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
    <Card.Root>
      <Card.Header>
        <Card.Title>Personal & Employment Details</Card.Title>
      </Card.Header>
      <Card.Content class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <Label for="salutation">Salutation</Label>
          <select id="salutation" name="salutation" value={data.employee.salutation} class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
            {#each data.salutations as s}
              <option value={s}>{s}</option>
            {/each}
          </select>
        </div>
        <div class="space-y-1.5">
          <Label for="firstName">First Name *</Label>
          <Input id="firstName" name="firstName" value={data.employee.firstName} required />
        </div>
        <div class="space-y-1.5">
          <Label for="middleName">Middle Name</Label>
          <Input id="middleName" name="middleName" value={data.employee.middleName ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="lastName">Last Name *</Label>
          <Input id="lastName" name="lastName" value={data.employee.lastName} required />
        </div>
        <div class="space-y-1.5">
          <Label for="designation">Designation</Label>
          <Input id="designation" name="designation" value={data.employee.designation ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="departmentId">Department</Label>
          <select id="departmentId" name="departmentId" value={data.employee.departmentId ?? ""} class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
            <option value="">General / Unassigned</option>
            {#each data.departments as d}
              <option value={d.id}>{d.name}</option>
            {/each}
          </select>
        </div>
        <div class="space-y-1.5">
          <Label for="emailAddress">Email</Label>
          <Input id="emailAddress" name="emailAddress" type="email" value={data.employee.emailAddress ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="contactNumber">Phone</Label>
          <Input id="contactNumber" name="contactNumber" value={data.employee.contactNumber ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="dateOfJoining">Date of Joining *</Label>
          <Input id="dateOfJoining" name="dateOfJoining" type="date" value={toInputDate(data.employee.dateOfJoining)} required />
        </div>
        <div class="space-y-1.5">
          <Label for="dateOfBirth">Date of Birth</Label>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" value={toInputDate(data.employee.dateOfBirth)} />
        </div>
        <div class="space-y-1.5">
          <Label for="employmentType">Employment Type</Label>
          <select id="employmentType" name="employmentType" value={data.employee.employmentType} class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
            {#each data.employmentTypes as t}
              <option value={t}>{t.replace(/_/g, " ")}</option>
            {/each}
          </select>
        </div>
        <div class="space-y-1.5">
          <Label for="status">Employment Status</Label>
          <select id="status" name="status" value={data.employee.status} class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
            {#each data.employmentStatuses as st}
              <option value={st}>{st.replace(/_/g, " ")}</option>
            {/each}
          </select>
        </div>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header>
        <Card.Title>Statutory & Banking Details</Card.Title>
      </Card.Header>
      <Card.Content class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <Label for="panNumber">PAN</Label>
          <Input id="panNumber" name="panNumber" value={data.employee.panNumber ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="uanNumber">PF / UAN</Label>
          <Input id="uanNumber" name="uanNumber" value={data.employee.uanNumber ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="esicNumber">ESIC</Label>
          <Input id="esicNumber" name="esicNumber" value={data.employee.esicNumber ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="bankAccountName">Bank Account Name</Label>
          <Input id="bankAccountName" name="bankAccountName" value={data.employee.bankAccountName ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="bankAccountNumber">Bank Account Number</Label>
          <Input id="bankAccountNumber" name="bankAccountNumber" value={data.employee.bankAccountNumber ?? ""} />
        </div>
        <div class="space-y-1.5">
          <Label for="bankIfscCode">IFSC Code</Label>
          <Input id="bankIfscCode" name="bankIfscCode" value={data.employee.bankIfscCode ?? ""} />
        </div>
      </Card.Content>
    </Card.Root>

    <div class="flex justify-end gap-3">
      <a href="/hr"><Button type="button" variant="outline">Back</Button></a>
      <Button type="submit" disabled={isSubmitting} class="gap-1.5">
        <Save class="h-4 w-4" />
        {isSubmitting ? "Saving..." : "Save Employee"}
      </Button>
    </div>
  </form>
</div>
