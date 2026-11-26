export interface TaxComponentInfo {
  id?: string;
  taxId: string;
  componentType: string;
  name: string;
  rateBps: number;
  sortOrder: number;
}

export interface ComputedTaxComponent {
  name: string;
  componentType: string;
  rateBps: number;
  amount: number; // paise
}

/**
 * Filters tax components so intra-state supplies only charge CGST/SGST
 * and inter-state supplies only charge IGST when both exist on a tax master.
 */
function selectApplicableComponents(
  components: TaxComponentInfo[],
  isInterState: boolean,
): TaxComponentInfo[] {
  const hasIgst = components.some((c) => c.componentType === "IGST");
  const hasIntra = components.some(
    (c) => c.componentType === "CGST" || c.componentType === "SGST",
  );

  if (hasIgst && hasIntra) {
    return components.filter((c) =>
      isInterState
        ? c.componentType !== "CGST" && c.componentType !== "SGST"
        : c.componentType !== "IGST",
    );
  }
  return components;
}

/**
 * Computes individual tax component amounts for a single line item's net taxable amount.
 * Falls back to a single "GST" entry if no components are defined for a non-zero taxRateBps.
 */
export function computeLineTaxComponents(
  netPaise: number,
  taxRateBps: number,
  components: TaxComponentInfo[] | undefined,
  isInterState = false,
): ComputedTaxComponent[] {
  if (!taxRateBps || taxRateBps <= 0) return [];
  if (components && components.length > 0) {
    const applicable = selectApplicableComponents(components, isInterState);
    return [...applicable]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({
        name: c.name,
        componentType: c.componentType,
        rateBps: c.rateBps,
        amount: Math.round((netPaise * c.rateBps) / 10000),
      }));
  }
  return [
    {
      name: `GST ${(taxRateBps / 100).toFixed(1)}%`,
      componentType: "GST",
      rateBps: taxRateBps,
      amount: Math.round((netPaise * taxRateBps) / 10000),
    },
  ];
}

/**
 * Aggregates individual tax components across all document lines,
 * preserving component separation (e.g. CGST 9%, SGST 9%, IGST 18%).
 */
export function aggregateTaxComponents(
  lines: { taxComponents: ComputedTaxComponent[] }[],
): ComputedTaxComponent[] {
  const map = new Map<string, ComputedTaxComponent>();
  for (const line of lines) {
    for (const comp of line.taxComponents) {
      const key = `${comp.componentType}::${comp.name}::${comp.rateBps}`;
      const existing = map.get(key);
      if (existing) {
        existing.amount += comp.amount;
      } else {
        map.set(key, { ...comp });
      }
    }
  }
  return Array.from(map.values());
}
