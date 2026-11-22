export const taxComponentTypes = [
  "CGST",
  "SGST",
  "UTGST",
  "IGST",
  "CESS",
  "OTHER",
] as const;
export type TaxComponentType = (typeof taxComponentTypes)[number];
