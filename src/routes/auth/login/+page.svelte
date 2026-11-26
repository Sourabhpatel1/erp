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
      <Card.Title class="text-2xl font-bold tracking-tight">Enterprise ERP Sign In</Card.Title>
      <Card.Description>
        Enter your authorized credentials to access your ERP workspace.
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
          <Label for="email">Email Address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="name@company.com"
            required
            autocomplete="email"
          />
        </div>

        <div class="space-y-2">
          <Label for="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="••••••••"
            required
            autocomplete="current-password"
          />
        </div>

        <div class="text-xs text-muted-foreground mt-2">
          Need an account? New accounts must be created by a System Administrator.
        </div>
      </Card.Content>

      <Card.Footer class="pt-4">
        <Button type="submit" class="w-full font-medium" disabled={isSubmitting}>
          {isSubmitting ? "Signing In..." : "Sign In"}
        </Button>
      </Card.Footer>
    </form>
  </Card.Root>
</div>
