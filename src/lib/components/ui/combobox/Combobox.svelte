<script lang="ts">
  import * as Popover from "$lib/components/ui/popover";
  import { cn } from "#lib/utils.js";
  import { Check, ChevronsUpDown, Search } from "@lucide/svelte";
  import { tick } from "svelte";

  export interface ComboboxOption {
    value: string;
    label: string;
    sublabel?: string;
    badge?: string;
  }

  interface Props {
    options: ComboboxOption[];
    value?: string;
    name?: string;
    id?: string;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    disabled?: boolean;
    class?: string;
    onchange?: (value: string) => void;
  }

  let {
    options,
    value = $bindable(""),
    name,
    id,
    placeholder = "Select an option...",
    searchPlaceholder = "Type to search...",
    emptyText = "No matching results.",
    disabled = false,
    class: className,
    onchange,
  }: Props = $props();

  let open = $state(false);
  let search = $state("");
  let activeIndex = $state(0);
  let searchInputRef = $state<HTMLInputElement | null>(null);

  const selectedOption = $derived(
    options.find((opt) => opt.value === value) ?? null
  );

  const filteredOptions = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  });

  $effect(() => {
    if (open) {
      search = "";
      activeIndex = 0;
      tick().then(() => {
        searchInputRef?.focus();
      });
    }
  });

  $effect(() => {
    // Keep activeIndex within filtered bounds
    if (activeIndex >= filteredOptions.length) {
      activeIndex = Math.max(0, filteredOptions.length - 1);
    }
  });

  function selectOption(optValue: string) {
    value = optValue;
    open = false;
    onchange?.(optValue);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        activeIndex = (activeIndex + 1) % filteredOptions.length;
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        activeIndex = (activeIndex - 1 + filteredOptions.length) % filteredOptions.length;
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target) {
        selectOption(target.value);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      open = false;
    }
  }
</script>

{#if name}
  <input type="hidden" {name} {value} />
{/if}

<Popover.Root bind:open>
  <Popover.Trigger
    {id}
    {disabled}
    role="combobox"
    aria-expanded={open}
    class={cn(
      "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-sm shadow-xs transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer text-left",
      className
    )}
  >
    <span class={cn("truncate", !selectedOption && "text-muted-foreground")}>
      {#if selectedOption}
        {selectedOption.label}
      {:else}
        {placeholder}
      {/if}
    </span>
    <ChevronsUpDown class="h-3.5 w-3.5 shrink-0 opacity-50" />
  </Popover.Trigger>

  <Popover.Content
    align="start"
    class="p-0 w-(--bits-popover-anchor-width) min-w-[260px] max-w-[420px] gap-0"
  >
    <!-- Search Input -->
    <div class="flex items-center border-b px-2.5 py-2 gap-2">
      <Search class="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      <input
        bind:this={searchInputRef}
        bind:value={search}
        onkeydown={handleKeydown}
        placeholder={searchPlaceholder}
        class="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
      />
    </div>

    <!-- Scrollable Options List -->
    <div class="max-h-60 overflow-y-auto p-1">
      {#if filteredOptions.length === 0}
        <div class="py-6 text-center text-xs text-muted-foreground">
          {emptyText}
        </div>
      {:else}
        {#each filteredOptions as opt, idx (opt.value)}
          {@const isSelected = opt.value === value}
          {@const isHighlighted = idx === activeIndex}
          <button
            type="button"
            onclick={() => selectOption(opt.value)}
            onmouseenter={() => (activeIndex = idx)}
            class={cn(
              "flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-xs text-left cursor-pointer transition-colors",
              isHighlighted && "bg-accent text-accent-foreground",
              isSelected && "font-semibold"
            )}
          >
            <div class="flex items-center gap-2 min-w-0">
              <Check class={cn("h-3.5 w-3.5 shrink-0", isSelected ? "opacity-100 text-primary" : "opacity-0")} />
              <div class="min-w-0">
                <div class="truncate">{opt.label}</div>
                {#if opt.sublabel}
                  <div class="text-[10px] text-muted-foreground truncate">{opt.sublabel}</div>
                {/if}
              </div>
            </div>
            {#if opt.badge}
              <span class="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                {opt.badge}
              </span>
            {/if}
          </button>
        {/each}
      {/if}
    </div>
  </Popover.Content>
</Popover.Root>
