<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";

  let { form } = $props();
  let isSubmitting = $state(false);
</script>

<div class="flex min-h-screen items-center justify-center p-4">
  <Card.Root class="w-full max-w-md shadow-lg border-border">
    <Card.Header class="space-y-1">
      <div class="inline-flex items-center gap-2 mb-2">
        <span class="rounded bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">First-Time Setup</span>
      </div>
      <Card.Title class="text-2xl font-bold tracking-tight">System Administrator Setup</Card.Title>
      <Card.Description>
        Initialize your ERP system. This account will have full administrative privileges to provision users and manage organizations.
      </Card.Description>
    </Card.Header>

    <form
      method="POST"
      use:enhance={() => {
        isSubmitting = true;
        return async ({ update }) => {
          isSubmitting = false;
          await update();
        };
      }}
    >
      <Card.Content class="space-y-4">
        {#if form?.error}
          <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
            {form.error}
          </div>
        {/if}

        <div class="space-y-2">
          <Label for="fullName">Full Name</Label>
          <Input
            id="fullName"
            name="fullName"
            type="text"
            placeholder="e.g. Administrator"
            required
            autocomplete="name"
          />
        </div>

        <div class="space-y-2">
          <Label for="email">Email Address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="admin@yourcompany.com"
            required
            autocomplete="email"
          />
        </div>

        <div class="space-y-2">
          <Label for="password">Master Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="Minimum 8 characters"
            required
            minlength={8}
            autocomplete="new-password"
          />
        </div>

        <div class="space-y-2">
          <Label for="confirmPassword">Confirm Password</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            placeholder="Re-enter master password"
            required
            minlength={8}
            autocomplete="new-password"
          />
        </div>
      </Card.Content>

      <Card.Footer class="pt-4">
        <Button type="submit" class="w-full font-medium" disabled={isSubmitting}>
          {isSubmitting ? "Initializing System..." : "Initialize System Admin"}
        </Button>
      </Card.Footer>
    </form>
  </Card.Root>
</div>
