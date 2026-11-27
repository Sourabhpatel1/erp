<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Table from "$lib/components/ui/table";
  import { Badge } from "$lib/components/ui/badge";
  import { ShieldCheck, Users, KeyRound, Plus, Trash2 } from "@lucide/svelte";

  let { data, form } = $props();

  let activeTab = $state<"members" | "roles" | "overrides">("members");
  let isSubmitting = $state(false);

  // Selected role for matrix editing
  let selectedRoleId = $state(data.roles[0]?.id ?? "");

  // Track checked permissions for selectedRoleId
  let roleMatrix = $state<Record<string, boolean>>({});

  $effect(() => {
    const next: Record<string, boolean> = {};
    for (const p of data.rolePermissions) {
      if (p.roleId === selectedRoleId && p.effect === "ALLOW") {
        next[`${p.module}::${p.action}`] = true;
      }
    }
    roleMatrix = next;
  });

  function buildRolePermissionsPayload() {
    const items: { module: string; action: string; effect: "ALLOW" }[] = [];
    for (const [key, enabled] of Object.entries(roleMatrix)) {
      if (enabled) {
        const [module, action] = key.split("::");
        items.push({ module, action, effect: "ALLOW" });
      }
    }
    return JSON.stringify(items);
  }

  const keyActions = ["READ", "CREATE", "UPDATE", "DELETE", "POST", "VOID", "MANAGE_ACCESS"] as const;
</script>

<div class="p-8 space-y-6 max-w-7xl mx-auto">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2">
        <ShieldCheck class="h-7 w-7 text-primary" />
        <h1 class="text-3xl font-bold tracking-tight">Access & Permissions Control</h1>
      </div>
      <p class="text-sm text-muted-foreground mt-1">
        Admin-only management of organization members, base roles, custom role matrices, and per-user permission overrides for <strong>{data.org.name}</strong>.
      </p>
    </div>
    <a href="/admin/users">
      <Button variant="outline">System Users Directory</Button>
    </a>
  </div>

  {#if form?.error}
    <div class="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
      {form.error}
    </div>
  {/if}
  {#if form?.success}
    <div class="rounded-md bg-green-500/15 p-3 text-sm text-green-700 dark:text-green-400 font-medium border border-green-500/20">
      {form.message || "Access permissions updated."}
    </div>
  {/if}

  <!-- Tabs -->
  <div class="flex gap-2 border-b">
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border-b-2 -mb-px flex items-center gap-1.5 {activeTab === 'members' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground'}"
      onclick={() => (activeTab = "members")}
    >
      <Users class="h-4 w-4" />
      <span>Members & Base Roles ({data.members.length})</span>
    </button>
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border-b-2 -mb-px flex items-center gap-1.5 {activeTab === 'roles' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground'}"
      onclick={() => (activeTab = "roles")}
    >
      <ShieldCheck class="h-4 w-4" />
      <span>Custom Roles & Matrix ({data.roles.length})</span>
    </button>
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border-b-2 -mb-px flex items-center gap-1.5 {activeTab === 'overrides' ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground'}"
      onclick={() => (activeTab = "overrides")}
    >
      <KeyRound class="h-4 w-4" />
      <span>User Overrides ({data.overrides.length})</span>
    </button>
  </div>

  <!-- Tab 1: Members & Base Roles -->
  {#if activeTab === "members"}
    {#if data.availableUsers.length > 0}
      <Card.Root>
        <Card.Header>
          <Card.Title class="text-base">Add Existing User to Organization</Card.Title>
        </Card.Header>
        <Card.Content>
          <form
            method="POST"
            action="?/addMember"
            use:enhance={() => {
              isSubmitting = true;
              return async ({ update }) => {
                isSubmitting = false;
                await update();
              };
            }}
            class="grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
          >
            <div class="space-y-1.5">
              <Label for="add-user">User</Label>
              <select id="add-user" name="userId" required class="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                {#each data.availableUsers as u}
                  <option value={u.id}>{u.fullName} ({u.email})</option>
                {/each}
              </select>
            </div>
            <div class="space-y-1.5">
              <Label for="add-role">Base Role</Label>
              <select id="add-role" name="baseRole" class="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                {#each data.memberRoles as r}
                  <option value={r}>{r}</option>
                {/each}
              </select>
            </div>
            <div class="flex items-center gap-2 pb-2">
              <input id="add-admin" type="checkbox" name="isOrgAdmin" class="rounded border-input" />
              <Label for="add-admin">Organization Admin</Label>
            </div>
            <div>
              <Button type="submit" disabled={isSubmitting} class="w-full gap-1.5">
                <Plus class="h-4 w-4" /> Add Member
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
              <Table.Head>User</Table.Head>
              <Table.Head>Base Role</Table.Head>
              <Table.Head>Org Admin</Table.Head>
              <Table.Head>Status</Table.Head>
              <Table.Head>Custom Roles</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.members as m}
              {@const memberAssignments = data.assignments.filter((a: any) => a.userId === m.userId)}
              <Table.Row>
                <Table.Cell>
                  <div class="font-medium text-sm">{m.fullName}</div>
                  <div class="text-xs text-muted-foreground">{m.email}</div>
                  {#if m.isSystemAdmin}
                    <Badge variant="default" class="mt-1 text-[10px]">System Admin</Badge>
                  {/if}
                </Table.Cell>
                <Table.Cell>
                  <form method="POST" action="?/updateMember" use:enhance class="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="memberId" value={m.id} />
                    <select name="baseRole" value={m.baseRole} class="h-8 rounded-md border border-input bg-background px-2 text-xs">
                      {#each data.memberRoles as r}
                        <option value={r}>{r}</option>
                      {/each}
                    </select>
                    <label class="inline-flex items-center gap-1 text-xs">
                      <input type="checkbox" name="isOrgAdmin" checked={m.isOrgAdmin} class="rounded border-input" />
                      <span>Admin</span>
                    </label>
                    <select name="isActive" value={m.isActive ? "true" : "false"} class="h-8 rounded-md border border-input bg-background px-2 text-xs">
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                    <Button type="submit" size="sm" variant="outline" class="h-8 text-xs">Save</Button>
                  </form>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant={m.isOrgAdmin ? "default" : "secondary"}>
                    {m.isOrgAdmin ? "Yes" : "No"}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant={m.isActive ? "outline" : "destructive"}>
                    {m.isActive ? "Active" : "Inactive"}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  <div class="flex flex-wrap gap-1">
                    {#each memberAssignments as a}
                      <form method="POST" action="?/unassignRole" use:enhance class="inline">
                        <input type="hidden" name="assignmentId" value={a.id} />
                        <button type="submit" title="Click to remove role" class="text-[11px] bg-muted hover:bg-destructive/15 px-2 py-0.5 rounded border">
                          {a.roleName} ×
                        </button>
                      </form>
                    {/each}
                  </div>
                  {#if data.roles.length > 0}
                    <form method="POST" action="?/assignRole" use:enhance class="mt-1.5 flex gap-1">
                      <input type="hidden" name="userId" value={m.userId} />
                      <select name="roleId" class="h-7 rounded border border-input bg-background px-1.5 text-[11px]">
                        {#each data.roles as r}
                          <option value={r.id}>{r.name}</option>
                        {/each}
                      </select>
                      <Button type="submit" size="sm" variant="ghost" class="h-7 text-[11px] px-2">+ Role</Button>
                    </form>
                  {/if}
                </Table.Cell>
                <Table.Cell class="text-right">
                  <form method="POST" action="?/removeMember" use:enhance class="inline">
                    <input type="hidden" name="memberId" value={m.id} />
                    <Button type="submit" variant="ghost" size="sm" class="text-destructive text-xs">
                      Remove
                    </Button>
                  </form>
                </Table.Cell>
              </Table.Row>
            {/each}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}

  <!-- Tab 2: Custom Roles & Permission Matrix -->
  {#if activeTab === "roles"}
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base">Create Custom Role</Card.Title>
      </Card.Header>
      <Card.Content>
        <form method="POST" action="?/createRole" use:enhance class="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div class="space-y-1">
            <Label for="role-name">Role Name *</Label>
            <Input id="role-name" name="name" placeholder="e.g. Sales Billing Clerk" required />
          </div>
          <div class="space-y-1">
            <Label for="role-code">Code</Label>
            <Input id="role-code" name="code" placeholder="e.g. SALES_CLERK" />
          </div>
          <div class="space-y-1">
            <Label for="role-desc">Description</Label>
            <Input id="role-desc" name="description" placeholder="Optional description" />
          </div>
          <div>
            <Button type="submit" class="w-full gap-1.5">
              <Plus class="h-4 w-4" /> Create Role
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card.Root>

    {#if data.roles.length > 0}
      <Card.Root>
        <Card.Header class="flex flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <Label for="select-role">Configure Role:</Label>
            <select
              id="select-role"
              bind:value={selectedRoleId}
              class="h-9 rounded-md border border-input bg-background px-3 text-sm font-medium"
            >
              {#each data.roles as r}
                <option value={r.id}>{r.name}</option>
              {/each}
            </select>
          </div>
          <form method="POST" action="?/saveRolePermissions" use:enhance>
            <input type="hidden" name="roleId" value={selectedRoleId} />
            <input type="hidden" name="permissionsJson" value={buildRolePermissionsPayload()} />
            <Button type="submit">Save Role Matrix</Button>
          </form>
        </Card.Header>
        <Card.Content class="p-0 overflow-x-auto">
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head>ERP Module</Table.Head>
                {#each keyActions as act}
                  <Table.Head class="text-center text-xs">{act}</Table.Head>
                {/each}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#each data.erpModules as mod}
                <Table.Row>
                  <Table.Cell class="font-mono text-xs font-semibold">{mod}</Table.Cell>
                  {#each keyActions as act}
                    <Table.Cell class="text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(roleMatrix[`${mod}::${act}`])}
                        onchange={(e) => {
                          roleMatrix[`${mod}::${act}`] = (e.target as HTMLInputElement).checked;
                        }}
                        class="rounded border-input cursor-pointer"
                      />
                    </Table.Cell>
                  {/each}
                </Table.Row>
              {/each}
            </Table.Body>
          </Table.Root>
        </Card.Content>
      </Card.Root>
    {/if}
  {/if}

  <!-- Tab 3: User Permission Overrides -->
  {#if activeTab === "overrides"}
    <Card.Root>
      <Card.Header>
        <Card.Title class="text-base">Add Per-User Permission Override (ALLOW / DENY)</Card.Title>
      </Card.Header>
      <Card.Content>
        <form method="POST" action="?/saveUserOverride" use:enhance class="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div class="space-y-1">
            <Label>User</Label>
            <select name="userId" required class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
              {#each data.members as m}
                <option value={m.userId}>{m.fullName}</option>
              {/each}
            </select>
          </div>
          <div class="space-y-1">
            <Label>Module</Label>
            <select name="module" required class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
              {#each data.erpModules as mod}
                <option value={mod}>{mod}</option>
              {/each}
            </select>
          </div>
          <div class="space-y-1">
            <Label>Action</Label>
            <select name="action" required class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
              {#each data.permissionActions as act}
                <option value={act}>{act}</option>
              {/each}
            </select>
          </div>
          <div class="space-y-1">
            <Label>Effect</Label>
            <select name="effect" required class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs">
              <option value="ALLOW">ALLOW</option>
              <option value="DENY">DENY</option>
            </select>
          </div>
          <div class="space-y-1">
            <Label>Reason</Label>
            <Input name="reason" placeholder="Optional reason" class="h-9 text-xs" />
          </div>
          <div>
            <Button type="submit" class="w-full">Save Override</Button>
          </div>
        </form>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>User</Table.Head>
              <Table.Head>Module</Table.Head>
              <Table.Head>Action</Table.Head>
              <Table.Head>Effect</Table.Head>
              <Table.Head>Reason</Table.Head>
              <Table.Head class="text-right">Remove</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#if data.overrides.length === 0}
              <Table.Row>
                <Table.Cell colspan={6} class="text-center py-8 text-muted-foreground">
                  No per-user permission overrides configured.
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each data.overrides as ov}
                {@const u = data.members.find((m: any) => m.userId === ov.userId)}
                <Table.Row>
                  <Table.Cell class="text-sm font-medium">{u?.fullName ?? ov.userId}</Table.Cell>
                  <Table.Cell class="font-mono text-xs">{ov.module}</Table.Cell>
                  <Table.Cell class="font-mono text-xs">{ov.action}</Table.Cell>
                  <Table.Cell>
                    <Badge variant={ov.effect === "ALLOW" ? "outline" : "destructive"}>
                      {ov.effect}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell class="text-xs text-muted-foreground">{ov.reason || "—"}</Table.Cell>
                  <Table.Cell class="text-right">
                    <form method="POST" action="?/deleteUserOverride" use:enhance class="inline">
                      <input type="hidden" name="overrideId" value={ov.id} />
                      <Button type="submit" variant="ghost" size="icon">
                        <Trash2 class="h-4 w-4 text-destructive" />
                      </Button>
                    </form>
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>
  {/if}
</div>
