// FIXTURE DATA. Every price, quote, pool and balance in this file is made up for
// the demo. Nothing here comes from CoinGecko, Jupiter or Solana.

export type AssetId = "sol" | "nectar";

export type Asset = {
  id: AssetId;
  symbol: string;
  name: string;
  decimals: number;
  /** Sample wallet balance in base units. */
  balance: bigint;
  /** The amount the fixture quotes are written for, in base units. */
  quotedAmount: bigint;
  defaults: { amount: string; stop: string; headsUp: string; alert: string; floor: string };
};

export const ASSETS: Record<AssetId, Asset> = {
  sol: {
    id: "sol",
    symbol: "SOL",
    name: "Solana",
    decimals: 9,
    balance: 12_500_000_000n,
    quotedAmount: 5_000_000_000n,
    defaults: { amount: "5", stop: "130", headsUp: "135", alert: "640", floor: "625" },
  },
  nectar: {
    id: "nectar",
    symbol: "NECTAR",
    name: "Nectar (made-up thin token)",
    decimals: 6,
    balance: 40_000_000_000n,
    quotedAmount: 25_000_000_000n,
    defaults: { amount: "25000", stop: "0.016", headsUp: "0.018", alert: "380", floor: "360" },
  },
};

export type QuoteStatus = "ok" | "stale" | "no-route" | "error";

export type Tick = {
  /** Seconds since the replay started. */
  at: number;
  /** Reference price in USD, 6 decimals. */
  price: bigint;
  /** Fixture quote for the asset's quotedAmount, in USDC base units. */
  quote: bigint;
  quoteStatus: QuoteStatus;
  /** Tracked pool reserves in whole USD, largest first. */
  reserves: [number, number, number];
};

export const POOL_NAMES: Record<AssetId, [string, string, string]> = {
  sol: ["Sample pool A · SOL/USDC", "Sample pool B · SOL/USDC", "Sample pool C · SOL/USDT"],
  nectar: ["Sample pool A · NECTAR/USDC", "Sample pool B · NECTAR/SOL", "Sample pool C · NECTAR/USDC"],
};

export type ScenarioId = "blocked" | "filled" | "outage";

export const SCENARIOS: Record<ScenarioId, { name: string; summary: string }> = {
  blocked: { name: "Blocked fill", summary: "The quote gets worse, the stop triggers, and your minimum blocks the sale." },
  filled: { name: "Simulated fill", summary: "The stop triggers while the quote is still above your minimum." },
  outage: { name: "Bad data, then expiry", summary: "Stale data, a provider error and no route. None of them can trigger a sale." },
};

/** Fixture rules expire this many seconds after they are armed. */
export const EXPIRES_AFTER = 7 * 60;

type Row = [price: string, quote: string, status: QuoteStatus, reserves: [number, number, number]];

const usdMicro = (text: string) => {
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
};

const ticks = (rows: Row[]): Tick[] =>
  rows.map(([price, quote, quoteStatus, reserves], i) => ({
    at: i * 60,
    price: usdMicro(price),
    quote: usdMicro(quote),
    quoteStatus,
    reserves,
  }));

const solStart: Row[] = [
  ["145", "720", "ok", [18_400_000, 11_200_000, 6_900_000]],
  ["141", "699", "ok", [17_900_000, 11_000_000, 6_850_000]],
  ["136", "668", "ok", [15_100_000, 10_100_000, 6_700_000]],
  ["134", "636", "ok", [12_300_000, 9_400_000, 6_500_000]],
];

const nectarStart: Row[] = [
  ["0.0200", "470", "ok", [210_000, 96_000, 41_000]],
  ["0.0192", "446", "ok", [198_000, 92_000, 40_000]],
  ["0.0178", "405", "ok", [151_000, 78_000, 38_000]],
  ["0.0171", "377", "ok", [112_000, 66_000, 36_000]],
];

export const REPLAYS: Record<AssetId, Record<ScenarioId, Tick[]>> = {
  sol: {
    blocked: ticks([...solStart, ["129", "615", "ok", [9_800_000, 8_100_000, 6_300_000]]]),
    filled: ticks([...solStart, ["129", "635", "ok", [12_100_000, 9_300_000, 6_450_000]]]),
    outage: ticks([
      ["145", "720", "ok", [18_400_000, 11_200_000, 6_900_000]],
      ["134", "636", "ok", [12_300_000, 9_400_000, 6_500_000]],
      ["129", "636", "stale", [12_300_000, 9_400_000, 6_500_000]],
      ["129", "636", "error", [12_300_000, 9_400_000, 6_500_000]],
      ["133", "636", "no-route", [8_200_000, 7_000_000, 6_100_000]],
      ["137", "676", "ok", [14_900_000, 10_000_000, 6_600_000]],
      ["138", "681", "ok", [15_000_000, 10_050_000, 6_600_000]],
      ["138", "681", "ok", [15_000_000, 10_050_000, 6_600_000]],
    ]),
  },
  nectar: {
    blocked: ticks([...nectarStart, ["0.0158", "331", "ok", [74_000, 49_000, 33_000]]]),
    filled: ticks([...nectarStart, ["0.0159", "368", "ok", [108_000, 64_000, 35_000]]]),
    outage: ticks([
      ["0.0200", "470", "ok", [210_000, 96_000, 41_000]],
      ["0.0171", "377", "ok", [112_000, 66_000, 36_000]],
      ["0.0158", "377", "stale", [112_000, 66_000, 36_000]],
      ["0.0158", "377", "error", [112_000, 66_000, 36_000]],
      ["0.0166", "377", "no-route", [52_000, 31_000, 29_000]],
      ["0.0184", "421", "ok", [160_000, 82_000, 39_000]],
      ["0.0186", "426", "ok", [163_000, 83_000, 39_000]],
      ["0.0186", "426", "ok", [163_000, 83_000, 39_000]],
    ]),
  },
};
