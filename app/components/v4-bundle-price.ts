export function splitBundlePriceRows(
  value?: string | null
): string[] {
  return (value ?? "")
    .split(/[｜|\r\n]+/)
    .map(part => part.trim())
    .filter(Boolean);
}
