export const salutations = ["Mr.", "Ms.", "Dr.", "Prof."] as const;
export type Salutation = (typeof salutations)[number];

export const partyTypes = ["CUSTOMER", "VENDOR", "BOTH"] as const;
export type PartyType = (typeof partyTypes)[number];
