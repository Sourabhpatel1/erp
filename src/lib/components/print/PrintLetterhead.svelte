<script lang="ts">
  interface Props {
    org: {
      name: string;
      type?: string;
      gstin?: string | null;
      registrationId?: string | null;
      emailAddress?: string | null;
      contactNumber?: string | null;
      address?: string | null;
    };
    title: string;
    subtitle?: string;
    docDetails?: { label: string; value: string }[];
  }

  let { org, title, subtitle, docDetails = [] }: Props = $props();
</script>

<div class="border-b-2 border-black pb-3 mb-4">
  <!-- Top Brand and Document Title Row -->
  <div class="flex items-start justify-between gap-4">
    <div class="space-y-0.5">
      <h1 class="text-xl font-black uppercase tracking-tight text-black">{org.name}</h1>
      <div class="text-[10px] text-gray-700">
        {#if org.type}
          <span>{org.type.replace(/_/g, " ")}</span>
        {/if}
        {#if org.registrationId}
          <span class="mx-1">•</span>
          <span>Reg / CIN: {org.registrationId}</span>
        {/if}
      </div>
      {#if org.gstin}
        <div class="text-[11px] font-mono font-bold text-black">
          GSTIN: {org.gstin}
        </div>
      {/if}
      {#if org.address}
        <div class="text-[10px] text-gray-700 max-w-sm">{org.address}</div>
      {/if}
      <div class="text-[10px] text-gray-600">
        {#if org.contactNumber}
          <span>Tel: {org.contactNumber}</span>
        {/if}
        {#if org.emailAddress}
          <span class="mx-1">•</span>
          <span>Email: {org.emailAddress}</span>
        {/if}
      </div>
    </div>

    <!-- Document Badge -->
    <div class="text-right flex flex-col items-end">
      <div class="px-3 py-1 bg-black text-white font-black text-sm uppercase tracking-wider inline-block">
        {title}
      </div>
      {#if subtitle}
        <div class="text-[10px] text-gray-600 mt-1 uppercase font-semibold">{subtitle}</div>
      {/if}
    </div>
  </div>

  <!-- Document Meta Table (if any) -->
  {#if docDetails.length > 0}
    <div class="mt-3 pt-2 border-t border-gray-300 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
      {#each docDetails as item}
        <div class="space-y-0.5">
          <span class="text-[9px] text-gray-500 uppercase font-semibold block">{item.label}</span>
          <span class="font-bold text-black font-mono block">{item.value}</span>
        </div>
      {/each}
    </div>
  {/if}
</div>
