<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";

  let { data, form } = $props();
  let showCreateForm = $state(false);
  let editingUser = $state<any>(null);
  let isSubmitting = $state(false);
</script>

<div class="space-y-6 max-w-6xl mx-auto p-6">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">System User Directory</h1>
      <p class="text-sm text-muted-foreground">
        Centrally provision and manage user accounts. Organization Admins can subsequently assign them to organizations.
      </p>
    </div>
    <Button onclick={() => (showCreateForm = !showCreateForm)}>
      {showCreateForm ? "Cancel" : "+ Provision New User"}
    </Button>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}

  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      Action completed successfully.
    </div>
  {/if}

  {#if showCreateForm}
    <Card.Root class="border-primary/20 shadow-sm">
      <Card.Header>
        <Card.Title class="text-lg">Provision New User Account</Card.Title>
        <Card.Description>Only System Administrators have permission to create system users.</Card.Description>
      </Card.Header>
      <form
        method="POST"
        action="?/createUser"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update }) => {
            isSubmitting = false;
            await update();
            showCreateForm = false;
          };
        }}
      >
        <Card.Content class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="fullName">Full Name *</Label>
              <Input id="fullName" name="fullName" required placeholder="Jane Doe" />
            </div>
            <div class="space-y-2">
              <Label for="email">Email Address *</Label>
              <Input id="email" name="email" type="email" required placeholder="jane@company.com" />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="password">Initial Password *</Label>
              <Input id="password" name="password" type="password" minlength={8} required placeholder="Minimum 8 characters" />
            </div>
            <div class="space-y-2">
              <Label for="phoneNumber">Phone Number (Optional)</Label>
              <Input id="phoneNumber" name="phoneNumber" type="tel" placeholder="+91 98765 43210" />
            </div>
          </div>

          <div class="rounded-lg border p-3 bg-muted/40">
            <label class="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" name="isSystemAdmin" class="rounded border-input text-primary h-4 w-4" />
              <span class="text-sm font-medium">Grant System Administrator Role (Can provision users and manage all system settings)</span>
            </label>
          </div>
        </Card.Content>
        <Card.Footer class="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onclick={() => (showCreateForm = false)}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create Account"}</Button>
        </Card.Footer>
      </form>
    </Card.Root>
  {/if}

  {#if editingUser}
    <Card.Root class="border-primary/20 shadow-md">
      <Card.Header>
        <Card.Title>Edit User: {editingUser.fullName}</Card.Title>
      </Card.Header>
      <form
        method="POST"
        action="?/updateUser"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update }) => {
            isSubmitting = false;
            editingUser = null;
            await update();
          };
        }}
      >
        <input type="hidden" name="userId" value={editingUser.id} />
        <Card.Content class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <Label for="eu-name">Full Name *</Label>
            <Input id="eu-name" name="fullName" bind:value={editingUser.fullName} required />
          </div>
          <div class="space-y-1.5">
            <Label for="eu-email">Email *</Label>
            <Input id="eu-email" name="email" type="email" bind:value={editingUser.email} required />
          </div>
          <div class="space-y-1.5">
            <Label for="eu-phone">Phone Number</Label>
            <Input id="eu-phone" name="phoneNumber" bind:value={editingUser.phoneNumber} />
          </div>
          <div class="space-y-1.5">
            <Label for="eu-pass">Reset Password (Optional)</Label>
            <Input id="eu-pass" name="password" type="password" placeholder="Leave blank to keep unchanged" />
          </div>
          <div class="md:col-span-2 flex items-center gap-2">
            <input
              id="eu-admin"
              type="checkbox"
              name="isSystemAdmin"
              checked={editingUser.isSystemAdmin}
              class="rounded border-input"
            />
            <Label for="eu-admin">System Administrator</Label>
          </div>
        </Card.Content>
        <Card.Footer class="flex justify-end gap-2">
          <Button type="button" variant="outline" onclick={() => (editingUser = null)}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>Save User</Button>
        </Card.Footer>
      </form>
    </Card.Root>
  {/if}

  <Card.Root>
    <Table.Root>
      <Table.Header>
        <Table.Row>
          <Table.Head>Name</Table.Head>
          <Table.Head>Email</Table.Head>
          <Table.Head>Role</Table.Head>
          <Table.Head>Status</Table.Head>
          <Table.Head>Last Login</Table.Head>
          <Table.Head class="text-right">Actions</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#each data.users as user}
          <Table.Row>
            <Table.Cell class="font-medium">{user.fullName}</Table.Cell>
            <Table.Cell>{user.email}</Table.Cell>
            <Table.Cell>
              {#if user.isSystemAdmin}
                <Badge variant="default">System Admin</Badge>
              {:else}
                <Badge variant="secondary">User</Badge>
              {/if}
            </Table.Cell>
            <Table.Cell>
              <Badge variant={user.status === "ACTIVE" ? "outline" : "destructive"}>
                {user.status}
              </Badge>
            </Table.Cell>
            <Table.Cell class="text-xs text-muted-foreground">
              {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "Never"}
            </Table.Cell>
            <Table.Cell class="text-right space-x-1 whitespace-nowrap">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="text-xs"
                onclick={() => (editingUser = { ...user, phoneNumber: user.phoneNumber ?? "" })}
              >
                Edit
              </Button>
              <form method="POST" action="?/updateStatus" use:enhance class="inline">
                <input type="hidden" name="userId" value={user.id} />
                {#if user.status === "ACTIVE"}
                  <input type="hidden" name="status" value="SUSPENDED" />
                  <Button type="submit" variant="ghost" size="sm" class="text-destructive hover:bg-destructive/10">
                    Suspend
                  </Button>
                {:else}
                  <input type="hidden" name="status" value="ACTIVE" />
                  <Button type="submit" variant="ghost" size="sm" class="text-primary hover:bg-primary/10">
                    Activate
                  </Button>
                {/if}
              </form>
            </Table.Cell>
          </Table.Row>
        {/each}
      </Table.Body>
    </Table.Root>
  </Card.Root>
</div>
