// The demo stop-loss rules. Pure functions: the same ticks always give the same
// result. Nothing here talks to a wallet, a provider or a chain.

import { ASSETS, EXPIRES_AFTER, type AssetId, type QuoteStatus, type Tick } from "./fixtures.ts";
import { USD_DECIMALS, parseUnits, referenceValue, usd, usdc, USDC_DECIMALS } from "./money.ts";

/** A quote older than this is stale and cannot be used. */
export const FRESH_SECONDS = 30;
/** Age a fixture "stale" observation is given. */
const STALE_AGE = 95;

export type Rule = {
  asset: AssetId;
  amount: bigint;
  stop: bigint;
  headsUp: bigint | null;
  alert: bigint;
  floor: bigint;
};

export type Observation =
  | { status: "ok"; proceeds: bigint; age: number }
  | { status: "stale"; proceeds: bigint; age: number }
  | { status: "no-route" }
  | { status: "error" };

/**
 * The fixture quote for any amount: exact at the asset's quoted amount, with
 * price impact growing with the size of the sale. Null means the fixture market
 * cannot absorb it.
 */
export function fixtureProceeds(asset: AssetId, amount: bigint, tick: Tick): bigint | null {
  const { decimals, quotedAmount } = ASSETS[asset];
  const impactAtQuoted = referenceValue(quotedAmount, tick.price, decimals) - tick.quote;
  const impact = (impactAtQuoted * amount * amount) / (quotedAmount * quotedAmount);
  const proceeds = referenceValue(amount, tick.price, decimals) - impact;
  return proceeds > 0n ? proceeds : null;
}

export function observe(asset: AssetId, amount: bigint, tick: Tick): Observation {
  const status: QuoteStatus = tick.quoteStatus;
  if (status === "error" || status === "no-route") return { status };
  const proceeds = fixtureProceeds(asset, amount, tick);
  if (proceeds === null) return { status: "no-route" };
  return { status, proceeds, age: status === "stale" ? STALE_AGE : 2 };
}

export type Draft = { amount: string; stop: string; headsUp: string; alert: string; floor: string };
export type Field = keyof Draft;

export function validateRule(asset: AssetId, draft: Draft, now: Tick): { rule: Rule | null; errors: Partial<Record<Field, string>> } {
  const { decimals, balance, symbol } = ASSETS[asset];
  const errors: Partial<Record<Field, string>> = {};

  const amount = parseUnits(draft.amount, decimals);
  if (amount === null || amount === 0n) errors.amount = `Enter an amount of ${symbol}, up to ${decimals} decimals.`;
  else if (amount > balance) errors.amount = "That is more than the sample wallet holds.";

  const stop = parseUnits(draft.stop, USD_DECIMALS);
  if (stop === null || stop === 0n) errors.stop = "Enter a stop price in USD.";
  else if (stop >= now.price) errors.stop = `The stop price must be below the current price (${usd(now.price)}).`;

  let headsUp: bigint | null = null;
  if (draft.headsUp.trim()) {
    headsUp = parseUnits(draft.headsUp, USD_DECIMALS);
    if (headsUp === null) errors.headsUp = "Enter a price in USD, or leave it empty.";
    else if (headsUp >= now.price) errors.headsUp = "The heads-up price must be below the current price.";
    else if (stop !== null && headsUp <= stop) errors.headsUp = "The heads-up price must be above the stop price.";
  }

  const floor = parseUnits(draft.floor, USDC_DECIMALS);
  if (floor === null || floor === 0n) errors.floor = "Enter the least USDC the demo sale may return.";

  const alert = parseUnits(draft.alert, USDC_DECIMALS);
  if (alert === null || alert === 0n) errors.alert = "Enter the USDC level that should raise an alert.";
  else if (amount !== null && !errors.amount) {
    const quote = observe(asset, amount, now);
    if (quote.status === "ok" && alert >= quote.proceeds) errors.alert = `Set it below today's quote (${usdc(quote.proceeds)} USDC).`;
  }

  if (Object.keys(errors).length) return { rule: null, errors };
  return { rule: { asset, amount: amount!, stop: stop!, headsUp, alert: alert!, floor: floor! }, errors };
}

export type State = "armed" | "triggered" | "filled" | "blocked" | "cancelled" | "expired";
export const FINAL: State[] = ["filled", "blocked", "cancelled", "expired"];

export type EventKind = "armed" | "heads-up" | "alert" | "stale" | "error" | "no-route" | "recovered" | "triggered" | "filled" | "blocked" | "cancelled" | "expired";

export type TimelineEvent = { at: number; kind: EventKind; text: string };

export type Watch = {
  rule: Rule;
  state: State;
  armedAt: number;
  events: TimelineEvent[];
  /** Simulated USDC received, set only when filled. */
  filled: bigint | null;
  /** Which crossings are currently below, so each one alerts only once. */
  below: { headsUp: boolean; alert: boolean };
  dataStatus: QuoteStatus;
  lastGoodAt: number;
};

export function arm(rule: Rule, tick: Tick): Watch {
  return {
    rule,
    state: "armed",
    armedAt: tick.at,
    events: [{ at: tick.at, kind: "armed", text: `Demo stop armed at ${usd(rule.stop)} with a minimum of ${usdc(rule.floor)} USDC.` }],
    filled: null,
    below: { headsUp: false, alert: false },
    dataStatus: "ok",
    lastGoodAt: tick.at,
  };
}

export function cancel(watch: Watch, at: number): Watch {
  if (FINAL.includes(watch.state)) return watch;
  return { ...watch, state: "cancelled", events: [...watch.events, { at, kind: "cancelled", text: "You cancelled the demo stop." }] };
}

const DATA_EVENTS = {
  stale: "Quote is stale. It is not used for alerts or a sale.",
  error: "The quote lookup failed (rate limited). No new quote; nothing is triggered.",
  "no-route": "No route found for this amount. That is not a price of zero.",
} as const;

/** Applies one replay tick. A finished watch never changes again. */
export function step(watch: Watch, tick: Tick): Watch {
  if (FINAL.includes(watch.state)) return watch;
  const { rule } = watch;
  const events: TimelineEvent[] = [];
  const add = (kind: EventKind, text: string) => events.push({ at: tick.at, kind, text });

  if (tick.at - watch.armedAt >= EXPIRES_AFTER) {
    add("expired", "The demo stop expired without selling.");
    return { ...watch, state: "expired", events: [...watch.events, ...events] };
  }

  const quote = observe(rule.asset, rule.amount, tick);
  if (quote.status !== "ok") {
    // Say it once per change, not on every tick.
    if (quote.status !== watch.dataStatus) add(quote.status, DATA_EVENTS[quote.status]);
    return { ...watch, dataStatus: quote.status, events: [...watch.events, ...events] };
  }
  if (watch.dataStatus !== "ok") add("recovered", "Fresh quotes are back.");

  const below = {
    headsUp: rule.headsUp !== null && tick.price <= rule.headsUp,
    alert: quote.proceeds < rule.alert,
  };
  if (below.headsUp && !watch.below.headsUp) add("heads-up", `Heads up: the price is ${usd(tick.price)}, at or below ${usd(rule.headsUp!)}.`);
  if (below.alert && !watch.below.alert) add("alert", `A fresh quote returns ${usdc(quote.proceeds)} USDC, below your ${usdc(rule.alert)} alert.`);

  let state: State = watch.state;
  let filled = watch.filled;
  if (tick.price <= rule.stop) {
    add("triggered", `Stop triggered: the price is ${usd(tick.price)}.`);
    if (quote.proceeds >= rule.floor) {
      state = "filled";
      filled = quote.proceeds;
      add("filled", `Simulated fill: ${usdc(quote.proceeds)} USDC. No tokens moved.`);
    } else {
      state = "blocked";
      add("blocked", `Sale blocked: ${usdc(quote.proceeds)} USDC is below your ${usdc(rule.floor)} minimum.`);
    }
  }

  return { ...watch, state, filled, below, dataStatus: "ok", lastGoodAt: tick.at, events: [...watch.events, ...events] };
}

/** The watch after replaying ticks `from + 1` to `to` (indexes into the replay). */
export function replay(rule: Rule, ticks: Tick[], from: number, to: number): Watch {
  return ticks.slice(from + 1, to + 1).reduce(step, arm(rule, ticks[from]));
}
