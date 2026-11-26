<script lang="ts">
  import type { Snippet } from "svelte";
  import { Button } from "$lib/components/ui/button";
  import { Printer, ArrowLeft } from "@lucide/svelte";

  export type PaperSize = "a4" | "a5" | "b4" | "b5" | "voucher" | "compact";
  export type Orientation = "portrait" | "landscape";

  interface Props {
    title: string;
    docNumber?: string;
    backHref?: string;
    defaultPaperSize?: PaperSize;
    defaultOrientation?: Orientation;
    children: Snippet;
  }

  let {
    title,
    docNumber,
    backHref,
    defaultPaperSize = "a4",
    defaultOrientation = "portrait",
    children,
  }: Props = $props();

  let paperSize = $state<PaperSize>("a4");
  let orientation = $state<Orientation>("portrait");

  $effect(() => {
    paperSize = defaultPaperSize;
    orientation = defaultOrientation;
  });

  // Compute exact CSS @page dimensions, split margins (outer @page + safe inner print padding),
  // and on-screen preview widths (1:1 WYSIWYG) so borders never clip regardless of print dialog margins.
  const paperDimensions = $derived.by(() => {
    switch (paperSize) {
      case "a4":
        return orientation === "portrait"
          ? { width: "210mm", minHeight: "297mm", margin: "10mm", pageMargin: "5mm", safePadding: "5mm", cssSize: "A4 portrait", label: "A4 (210 × 297 mm)", scaleClass: "text-xs print-size-a4" }
          : { width: "297mm", minHeight: "210mm", margin: "10mm", pageMargin: "5mm", safePadding: "5mm", cssSize: "A4 landscape", label: "A4 Landscape (297 × 210 mm)", scaleClass: "text-xs print-size-a4" };
      case "a5":
        return orientation === "portrait"
          ? { width: "148mm", minHeight: "210mm", margin: "7mm", pageMargin: "3.5mm", safePadding: "3.5mm", cssSize: "A5 portrait", label: "A5 (148 × 210 mm)", scaleClass: "text-[10px] print-size-a5" }
          : { width: "210mm", minHeight: "148mm", margin: "7mm", pageMargin: "3.5mm", safePadding: "3.5mm", cssSize: "A5 landscape", label: "A5 Landscape (210 × 148 mm)", scaleClass: "text-[10px] print-size-a5" };
      case "b4":
        return orientation === "portrait"
          ? { width: "250mm", minHeight: "353mm", margin: "12mm", pageMargin: "6mm", safePadding: "6mm", cssSize: "B4 portrait", label: "B4 (250 × 353 mm)", scaleClass: "text-sm print-size-b4" }
          : { width: "353mm", minHeight: "250mm", margin: "12mm", pageMargin: "6mm", safePadding: "6mm", cssSize: "B4 landscape", label: "B4 Landscape (353 × 250 mm)", scaleClass: "text-sm print-size-b4" };
      case "b5":
        return orientation === "portrait"
          ? { width: "176mm", minHeight: "250mm", margin: "8mm", pageMargin: "4mm", safePadding: "4mm", cssSize: "B5 portrait", label: "B5 (176 × 250 mm)", scaleClass: "text-[11px] print-size-b5" }
          : { width: "250mm", minHeight: "176mm", margin: "8mm", pageMargin: "4mm", safePadding: "4mm", cssSize: "B5 landscape", label: "B5 Landscape (250 × 176 mm)", scaleClass: "text-[11px] print-size-b5" };
      case "voucher":
        return {
          width: "105mm",
          minHeight: "148mm",
          margin: "5mm",
          pageMargin: "2.5mm",
          safePadding: "2.5mm",
          cssSize: "105mm 148mm",
          label: "Voucher Slip (105 × 148 mm)",
          scaleClass: "text-[9px] print-size-voucher",
        };
      case "compact":
        return {
          width: "80mm",
          minHeight: "140mm",
          margin: "3mm",
          pageMargin: "1.5mm",
          safePadding: "1.5mm",
          cssSize: "80mm 140mm",
          label: "Compact POS / Mini Slip (80 mm)",
          scaleClass: "text-[8px] print-size-compact",
        };
    }
  });

  const dynamicPageCss = $derived(
    `<style>
      @media print {
        @page {
          size: ${paperDimensions.cssSize};
          margin: ${paperDimensions.pageMargin};
        }
        .printable-sheet {
          padding: ${paperDimensions.safePadding} !important;
        }
      }
    </style>`
  );

  function handlePrint() {
    window.print();
  }
</script>

<svelte:head>
  {@html dynamicPageCss}
  <style>
    .printable-sheet {
      box-sizing: border-box;
      background-color: #ffffff;
      color: #000000;
    }
    .printable-sheet *,
    .printable-sheet *::before,
    .printable-sheet *::after {
      box-sizing: border-box;
    }
    .printable-sheet table {
      width: 100%;
      max-width: 100%;
      border-collapse: collapse;
      table-layout: auto;
      border: 2px solid #000000 !important;
    }
    .printable-sheet div:has(> table:only-child) {
      border: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
      padding: 1px !important;
    }
    .printable-sheet th,
    .printable-sheet td {
      overflow-wrap: break-word;
      word-break: normal;
      background-clip: padding-box;
    }

    /* Compact table cell sizing on smaller paper formats */
    .print-size-a5 table th,
    .print-size-a5 table td {
      padding: 3px 4px !important;
      font-size: 9px !important;
    }
    .print-size-voucher table th,
    .print-size-voucher table td {
      padding: 2px 3px !important;
      font-size: 8px !important;
    }
    .print-size-compact table th,
    .print-size-compact table td {
      padding: 2px !important;
      font-size: 7.5px !important;
    }
    .print-size-compact .grid,
    .print-size-voucher .grid {
      grid-template-columns: 1fr !important;
      gap: 6px !important;
    }

    @media print {
      /* Override dark mode backgrounds on html/body/layout shells */
      :root,
      html,
      html.dark,
      body,
      main,
      .print-root-wrapper {
        background: #ffffff !important;
        background-color: #ffffff !important;
        color: #000000 !important;
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      /* Hide all UI layout shells and overlays outside the print page */
      aside,
      header,
      nav,
      .print-hide,
      [data-sonner-toaster],
      [data-sonner-toast] {
        display: none !important;
      }
      /* Release flex/screen-height/vw wrappers so multi-page prints flow cleanly at any dialog margin */
      body > div,
      body > div > div,
      main,
      main > div {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
        background: #ffffff !important;
      }
      .print-root-wrapper {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
      }
      /* Keep safePadding (set via dynamicPageCss) inside the printable area so borders never clip */
      .printable-sheet {
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        margin: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        min-height: 0 !important;
        height: auto !important;
        overflow: visible !important;
        background: #ffffff !important;
      }
      .printable-sheet,
      .printable-sheet * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      /* Prevent 1px border clipping on table/card wrappers */
      .printable-sheet .overflow-hidden,
      .printable-sheet .overflow-x-auto,
      .printable-sheet .overflow-y-auto,
      .printable-sheet .overflow-auto {
        overflow: visible !important;
      }
      /* Ensure all 1px borders stay >= 1.5px and crisp so print-dialog scaling/margin changes never drop them */
      .printable-sheet .border {
        border-width: 1.5px !important;
      }
      .printable-sheet .border-t {
        border-top-width: 1.5px !important;
      }
      .printable-sheet .border-b {
        border-bottom-width: 1.5px !important;
      }
      .printable-sheet .border-l {
        border-left-width: 1.5px !important;
      }
      .printable-sheet .border-r {
        border-right-width: 1.5px !important;
      }
      .printable-sheet .border-x {
        border-left-width: 1.5px !important;
        border-right-width: 1.5px !important;
      }
      .printable-sheet .border-y {
        border-top-width: 1.5px !important;
        border-bottom-width: 1.5px !important;
      }
      .printable-sheet .border-gray-200,
      .printable-sheet .border-gray-300 {
        border-color: #9ca3af !important;
      }
      .printable-sheet .divide-y > :not(:last-child) {
        border-bottom-width: 1.5px !important;
      }
      .printable-sheet .divide-gray-200 > :not(:last-child),
      .printable-sheet .divide-gray-300 > :not(:last-child) {
        border-color: #9ca3af !important;
      }
      table {
        border-collapse: collapse !important;
        width: 100% !important;
        max-width: 100% !important;
        page-break-inside: auto;
      }
      tr,
      tfoot {
        break-inside: avoid;
        page-break-inside: avoid;
        page-break-after: auto;
      }
      .printable-sheet .grid > div:not(:has(table)) {
        break-inside: avoid;
        page-break-inside: avoid;
      }
      thead {
        display: table-header-group;
      }
    }
  </style>
</svelte:head>

<div
  class="print-root-wrapper min-h-full py-6 px-4 flex flex-col items-center bg-muted/40 overflow-x-auto"
>
  <!-- Floating/Sticky Print Control Toolbar -->
  <div class="print-hide w-full max-w-4xl mb-6 bg-card border border-border rounded-xl shadow-md p-4 flex flex-wrap items-center justify-between gap-4 sticky top-4 z-40">
    <div class="flex items-center gap-3">
      {#if backHref}
        <a href={backHref}>
          <Button variant="outline" size="sm" class="flex items-center gap-1.5 cursor-pointer">
            <ArrowLeft class="h-4 w-4" />
            <span>Back</span>
          </Button>
        </a>
      {/if}
      <div>
        <div class="font-bold text-sm text-foreground flex items-center gap-2">
          <span>{title}</span>
          {#if docNumber}
            <span class="font-mono text-primary bg-primary/10 px-2 py-0.5 rounded text-xs">#{docNumber}</span>
          {/if}
        </div>
        <div class="text-[11px] text-muted-foreground">
          Fixed Paper: {paperDimensions.label} • WYSIWYG Print Preview
        </div>
      </div>
    </div>

    <!-- Paper Controls -->
    <div class="flex items-center gap-3">
      <div class="flex items-center gap-1.5">
        <label for="paperSize" class="text-xs font-semibold text-muted-foreground whitespace-nowrap">Paper Size:</label>
        <select
          id="paperSize"
          bind:value={paperSize}
          class="h-8 rounded-md border border-input bg-background px-2 text-xs font-semibold shadow-xs focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
        >
          <option value="a4">A4 (210 × 297 mm)</option>
          <option value="a5">A5 (148 × 210 mm)</option>
          <option value="b4">B4 (250 × 353 mm)</option>
          <option value="b5">B5 (176 × 250 mm)</option>
          <option value="voucher">Voucher Slip (105 × 148 mm)</option>
          <option value="compact">Compact / POS (80 mm)</option>
        </select>
      </div>

      {#if paperSize !== "compact" && paperSize !== "voucher"}
        <div class="flex items-center gap-1.5">
          <label for="orientation" class="text-xs font-semibold text-muted-foreground whitespace-nowrap">Orientation:</label>
          <select
            id="orientation"
            bind:value={orientation}
            class="h-8 rounded-md border border-input bg-background px-2 text-xs font-semibold shadow-xs focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>
      {/if}

      <Button onclick={handlePrint} size="sm" class="flex items-center gap-1.5 shadow-xs cursor-pointer">
        <Printer class="h-4 w-4" />
        <span>Print Document</span>
      </Button>
    </div>
  </div>

  <!-- The Fixed-Size Paper Sheet View (1:1 WYSIWYG with @page) -->
  <div
    class="printable-sheet bg-white text-black shadow-xl border border-gray-300 rounded-xs transition-all duration-200 shrink-0 {paperDimensions.scaleClass}"
    style="width: {paperDimensions.width}; min-height: {paperDimensions.minHeight}; padding: {paperDimensions.margin};"
  >
    {@render children()}
  </div>
</div>
