import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { arm, cancel, observe, replay, step, validateRule, type Draft, type Rule, type Watch } from "./engine.ts";
import { ASSETS, REPLAYS, type AssetId, type ScenarioId } from "./fixtures.ts";
import { formatUnits, parseUnits } from "./money.ts";

const ruleFor = (asset: AssetId, draft: Partial<Draft> = {}): Rule => {
  const { rule, errors } = validateRule(asset, { ...ASSETS[asset].defaults, ...draft }, REPLAYS[asset].blocked[0]);
  assert.ok(rule, JSON.stringify(errors));
  return rule;
};
const run = (asset: AssetId, scenario: ScenarioId, rule = ruleFor(asset)): Watch =>
  replay(rule, REPLAYS[asset][scenario], 0, REPLAYS[asset][scenario].length - 1);
const kinds = (watch: Watch) => watch.events.map((e) => e.kind);

test("parseUnits and formatUnits are exact", () => {
  assert.equal(parseUnits("5", 9), 5_000_000_000n);
  assert.equal(parseUnits("0.000000001", 9), 1n);
  assert.equal(parseUnits("1,234.5", 6), 1_234_500_000n);
  for (const bad of ["", ".", "-1", "1e3", "abc", "0.0000000001"]) assert.equal(parseUnits(bad, 9), null, bad);
  assert.equal(formatUnits(1_234_567_890n, 6, 2, 2), "1,234.56");
});

test("sample SOL position quotes 720 USDC for 5 SOL", () => {
  assert.deepEqual(observe("sol", 5_000_000_000n, REPLAYS.sol.blocked[0]), { status: "ok", proceeds: 720_000_000n, age: 2 });
});

for (const asset of ["sol", "nectar"] as const) {
  test(`${asset}: worsening quote alerts, triggers and is blocked by the minimum`, () => {
    const watch = run(asset, "blocked");
    assert.equal(watch.state, "blocked");
    assert.equal(watch.filled, null);
    assert.deepEqual(kinds(watch), ["armed", "heads-up", "alert", "triggered", "blocked"]);
  });

  test(`${asset}: the second replay fills at or above the minimum`, () => {
    const watch = run(asset, "filled");
    assert.equal(watch.state, "filled");
    assert.ok(watch.filled! >= watch.rule.floor);
  });

  test(`${asset}: stale, failed and no-route lookups never trigger, and the stop expires`, () => {
    const watch = run(asset, "outage");
    assert.equal(watch.state, "expired");
    assert.equal(watch.filled, null);
    for (const kind of ["stale", "error", "no-route", "recovered"] as const) assert.ok(kinds(watch).includes(kind), kind);
    assert.ok(!kinds(watch).includes("triggered"));
  });
}

test("an alert fires once while below and again only after recovering", () => {
  const rule = ruleFor("sol", { headsUp: "", stop: "1" });
  const [start, , , low] = REPLAYS.sol.blocked;
  const quoteLow = { ...low, quote: 630_000_000n };
  let watch = arm(rule, start);
  for (const tick of [quoteLow, quoteLow, { ...start, at: 120 }, { ...quoteLow, at: 180 }]) watch = step(watch, tick);
  assert.equal(kinds(watch).filter((k) => k === "alert").length, 2);
});

test("cancelled and finished stops never change", () => {
  const ticks = REPLAYS.sol.blocked;
  const cancelled = cancel(arm(ruleFor("sol"), ticks[0]), ticks[0].at);
  assert.equal(cancelled.state, "cancelled");
  assert.equal(ticks.reduce(step, cancelled), cancelled);
  const done = run("sol", "filled");
  assert.equal(step(done, ticks[4]), done);
  assert.equal(cancel(done, 999), done);
});

test("rule validation rejects values that make no sense", () => {
  const errorsFor = (draft: Partial<Draft>) => validateRule("sol", { ...ASSETS.sol.defaults, ...draft }, REPLAYS.sol.blocked[0]).errors;
  assert.ok(errorsFor({ amount: "0" }).amount);
  assert.ok(errorsFor({ amount: "13" }).amount);
  assert.ok(errorsFor({ stop: "150" }).stop);
  assert.ok(errorsFor({ headsUp: "120" }).headsUp);
  assert.ok(errorsFor({ floor: "" }).floor);
  assert.ok(errorsFor({ alert: "900" }).alert);
});

test("the demo has no way to sign, send or call a provider", () => {
  const dirs = [new URL("./", import.meta.url), new URL("../../app/demo/", import.meta.url)];
  for (const dir of dirs) {
    for (const file of readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))) {
      const source = readFileSync(new URL(file, dir), "utf8");
      assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|@solana|near-connect|privy|viem|@\/lib\/api/, file);
    }
  }
});
