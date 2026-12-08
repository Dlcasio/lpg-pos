export const ENTRY_KINDS = [
    { value: "expense", label: "Expense (-)" },
    { value: "deposit", label: "Bank deposit (-)" },
    { value: "purchase", label: "Cylinder & accessories purchase (-)" },
    { value: "charcoal", label: "Charcoal purchase (-)" },
    { value: "capital", label: "Add'l capital (+)" },
    { value: "starting_balance", label: "Starting balance (cash on hand)" },
  ] as const;
  
  export type EntryKind = (typeof ENTRY_KINDS)[number]["value"];