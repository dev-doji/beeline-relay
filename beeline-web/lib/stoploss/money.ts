// Decimal-safe amounts: token quantities are integer base units, prices and USDC
// are integers with 6 decimals. Floating-point numbers never touch money.

export const USD_DECIMALS = 6;
export const USDC_DECIMALS = 6;

/** Parses a positive decimal string into base units, or null if it is not one. */
export function parseUnits(text: string, decimals: number): bigint | null {
  const match = /^(\d{1,15})?(?:\.(\d*))?$/.exec(text.trim().replace(/,/g, ""));
  if (!match) return null;
  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if ((!whole && !fraction) || fraction.length > decimals) return null;
  return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0");
}

/** Formats base units with up to `shown` decimals (cut off, never rounded up). */
export function formatUnits(value: bigint, decimals: number, shown = decimals, minShown = 0): string {
  const scale = 10n ** BigInt(decimals);
  const whole = (value / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  let fraction = (value % scale).toString().padStart(decimals, "0").slice(0, shown).replace(/0+$/, "");
  fraction = fraction.padEnd(minShown, "0");
  return fraction ? `${whole}.${fraction}` : whole;
}

export const usdc = (value: bigint) => formatUnits(value, USDC_DECIMALS, 2, 2);
export const usd = (value: bigint) => `$${formatUnits(value, USD_DECIMALS, value < 1_000_000n ? 4 : 2, 2)}`;

/** USD value (6 decimals) of a token amount at a unit price (6 decimals). */
export function referenceValue(amount: bigint, price: bigint, tokenDecimals: number): bigint {
  return (amount * price) / 10n ** BigInt(tokenDecimals);
}
