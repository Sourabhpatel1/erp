export interface TaxTemplate {
  name: string;
  code: string;
  rateBps: number;
  components: {
    name: string;
    type: "CGST" | "SGST" | "IGST";
    rateBps: number;
    accountCode: string; // references account code in standardChartOfAccounts
    sortOrder: number;
  }[];
}

export const standardGstTaxes: TaxTemplate[] = [
  {
    name: "GST 0% (Nil Rated / Exempt)",
    code: "GST0",
    rateBps: 0,
    components: [],
  },
  {
    name: "GST 5%",
    code: "GST5",
    rateBps: 500,
    components: [
      { name: "CGST 2.5%", type: "CGST", rateBps: 250, accountCode: "2031", sortOrder: 1 },
      { name: "SGST 2.5%", type: "SGST", rateBps: 250, accountCode: "2032", sortOrder: 2 },
      { name: "IGST 5%", type: "IGST", rateBps: 500, accountCode: "2033", sortOrder: 3 },
    ],
  },
  {
    name: "GST 12%",
    code: "GST12",
    rateBps: 1200,
    components: [
      { name: "CGST 6%", type: "CGST", rateBps: 600, accountCode: "2031", sortOrder: 1 },
      { name: "SGST 6%", type: "SGST", rateBps: 600, accountCode: "2032", sortOrder: 2 },
      { name: "IGST 12%", type: "IGST", rateBps: 1200, accountCode: "2033", sortOrder: 3 },
    ],
  },
  {
    name: "GST 18%",
    code: "GST18",
    rateBps: 1800,
    components: [
      { name: "CGST 9%", type: "CGST", rateBps: 900, accountCode: "2031", sortOrder: 1 },
      { name: "SGST 9%", type: "SGST", rateBps: 900, accountCode: "2032", sortOrder: 2 },
      { name: "IGST 18%", type: "IGST", rateBps: 1800, accountCode: "2033", sortOrder: 3 },
    ],
  },
  {
    name: "GST 28%",
    code: "GST28",
    rateBps: 2800,
    components: [
      { name: "CGST 14%", type: "CGST", rateBps: 1400, accountCode: "2031", sortOrder: 1 },
      { name: "SGST 14%", type: "SGST", rateBps: 1400, accountCode: "2032", sortOrder: 2 },
      { name: "IGST 28%", type: "IGST", rateBps: 2800, accountCode: "2033", sortOrder: 3 },
    ],
  },
];
