export function formatTableLabel(tableNumber: string | null | undefined): string {
  const value = tableNumber?.trim();
  return value ? `Mesa ${value}` : "Sem mesa";
}

export function formatTableValue(tableNumber: string | null | undefined): string {
  const value = tableNumber?.trim();
  return value || "Sem mesa";
}

export function tableReferenceSuffix(tableNumber: string | null | undefined): string {
  const value = tableNumber?.trim();
  return value ? ` da Mesa ${value}` : "";
}
