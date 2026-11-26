<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";

  let { data, form } = $props();

  let isSubmitting = $state(false);
  let salutation = $state("Mr.");
  let employmentType = $state("FULL_TIME");
  let dateOfJoining = $state(new Date().toISOString().split("T")[0]);
</script>

<div class="p-8 space-y-6 max-w-4xl mx-auto">
  <div class="flex items-center justify-between">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <a href="/hr" class="text-xs text-muted-foreground hover:underline">
          &larr; Back to HR Directory
        </a>
      </div>
      <h1 class="text-3xl font-bold tracking-tight">Onboard New Employee</h1>
      <p class="text-sm text-muted-foreground mt-1">
        Record employment profile, Indian statutory compliance identifiers (PAN, UAN, ESIC), and payroll bank mandate.
      </p>
    </div>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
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
    class="space-y-6"
  >
    <!-- Personal Information -->
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Personal Profile</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="salutation">Salutation</Label>
            <select
              id="salutation"
              name="salutation"
              bind:value={salutation}
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="Mr.">Mr.</option>
              <option value="Ms.">Ms.</option>
              <option value="Dr.">Dr.</option>
              <option value="Prof.">Prof.</option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="firstName">First Name *</Label>
            <Input id="firstName" name="firstName" required />
          </div>

          <div class="space-y-2">
            <Label for="lastName">Last Name *</Label>
            <Input id="lastName" name="lastName" required />
          </div>

          <div class="space-y-2">
            <Label for="emailAddress">Work Email</Label>
            <Input id="emailAddress" name="emailAddress" type="email" placeholder="name@company.com" />
          </div>

          <div class="space-y-2">
            <Label for="contactNumber">Phone Number</Label>
            <Input id="contactNumber" name="contactNumber" placeholder="+91 98765 43210" />
          </div>

          <div class="space-y-2">
            <Label for="dob">Date of Birth</Label>
            <Input id="dob" name="dateOfBirth" type="date" />
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Employment Details -->
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Employment Details</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="employeeCode">Employee Code</Label>
            <Input id="employeeCode" name="employeeCode" placeholder="Auto-generated if empty" />
          </div>

          <div class="space-y-2">
            <Label for="designation">Designation / Role</Label>
            <Input id="designation" name="designation" placeholder="e.g. Senior Software Engineer" />
          </div>

          <div class="space-y-2">
            <Label for="departmentId">Department</Label>
            <select
              id="departmentId"
              name="departmentId"
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="">General / Unassigned</option>
              {#each data.departments as d}
                <option value={d.id}>{d.name}</option>
              {/each}
            </select>
          </div>

          <div class="space-y-2">
            <Label for="doj">Date of Joining *</Label>
            <Input id="doj" name="dateOfJoining" type="date" bind:value={dateOfJoining} required />
          </div>

          <div class="space-y-2">
            <Label for="empType">Employment Type</Label>
            <select
              id="empType"
              name="employmentType"
              bind:value={employmentType}
              class="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
              <option value="CONSULTANT">Consultant</option>
            </select>
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <!-- Statutory Compliance & Bank Mandate -->
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base font-semibold">Indian Statutory Compliance & Banking</Card.Title>
        <Card.Description>Tax deduction (PAN), EPFO Provident Fund UAN, and salary account details.</Card.Description>
      </Card.Header>
      <Card.Content>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="panNumber">Income Tax PAN</Label>
            <Input
              id="panNumber"
              name="panNumber"
              placeholder="e.g. ABCDE1234F"
              maxlength={10}
              class="uppercase font-mono"
            />
          </div>

          <div class="space-y-2">
            <Label for="uanNumber">EPFO Universal Account Number (UAN)</Label>
            <Input
              id="uanNumber"
              name="uanNumber"
              placeholder="12-digit UAN"
              maxlength={12}
              class="font-mono"
            />
          </div>

          <div class="space-y-2">
            <Label for="esicNumber">ESIC Insurance IP Number</Label>
            <Input
              id="esicNumber"
              name="esicNumber"
              placeholder="17-digit ESIC"
              maxlength={17}
              class="font-mono"
            />
          </div>

          <div class="space-y-2">
            <Label for="bankAccountName">Account Holder Name</Label>
            <Input id="bankAccountName" name="bankAccountName" placeholder="As per bank passbook" />
          </div>

          <div class="space-y-2">
            <Label for="bankAccountNumber">Bank Account Number</Label>
            <Input id="bankAccountNumber" name="bankAccountNumber" class="font-mono" />
          </div>

          <div class="space-y-2">
            <Label for="bankIfscCode">Bank IFSC Code</Label>
            <Input
              id="bankIfscCode"
              name="bankIfscCode"
              placeholder="e.g. HDFC0000123"
              maxlength={11}
              class="uppercase font-mono"
            />
          </div>
        </div>
      </Card.Content>
    </Card.Root>

    <div class="flex justify-end gap-3 pt-4 border-t">
      <a href="/hr">
        <Button type="button" variant="outline">
          Cancel
        </Button>
      </a>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Onboarding..." : "Save & Onboard Employee"}
      </Button>
    </div>
  </form>
</div>
