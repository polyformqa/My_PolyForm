export const MATERIALS = ["PLA", "ASA", "PC", "TPU", "PA12-CF"];

export const COLORS = ["White", "Black", "Red", "Blue", "Orange", "Pink", "Other/Not sure"];

export const INFILL_OPTIONS = [
  { label: "Standard", value: 20, description: "Good for display models and prototypes" },
  { label: "Strong", value: 50, description: "Balanced strength for functional parts" },
  { label: "Solid", value: 100, description: "Maximum strength and durability" },
];

export const ORDER_STATUSES = [
  "NEW",
  "REVIEWING",
  "QUOTED",
  "APPROVED",
  "IN_PRINT",
  "READY",
  "DELIVERED",
  "CANCELED",
];
