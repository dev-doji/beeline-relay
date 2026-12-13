"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward, X } from "lucide-react";
import { ASSETS, EXPIRES_AFTER, POOL_NAMES, REPLAYS, SCENARIOS, type AssetId, type ScenarioId } from "@/lib/stoploss/fixtures";
import { FINAL, FRESH_SECONDS, cancel, observe, replay, validateRule, type Draft, type Field, type Rule, type State } from "@/lib/stoploss/engine";
import { formatUnits, parseUnits, referenceValue, usd, usdc } from "@/lib/stoploss/money";

/** A made-up start time for the replay clock. */
const CLOCK_START = Date.UTC(2026, 8, 15, 14, 0, 0);
const clock = (seconds: number) => `${new Date(CLOCK_START + seconds * 1000).toISOString().slice(11, 19)} UTC`;

const STATE_TEXT: Record<State, string> = {
  armed: "Armed",
  triggered: "Triggered",
  filled: "Filled (simulated)",
  blocked: "Blocked by your minimum",
  cancelled: "Cancelled",
  expired: "Expired",
};

const FIELDS: { id: Field; label: string; unit: (symbol: string) => string; help: string }[] = [
  { id: "amount", label: "Sell amount", unit: (s) => s, help: "How much of the holding to sell." },
  { id: "stop", label: "Stop price", unit: () => "USD", help: "At this price the demo tries to sell." },
  { id: "headsUp", label: "Heads-up price (optional)", unit: () => "USD", help: "An earlier warning, above the stop." },
  { id: "floor", label: "Demo minimum output", unit: () => "USDC", help: "The sale is blocked if the quote is lower." },
  { id: "alert", label: "Proceeds alert", unit: () => "USDC", help: "Warn me when a fresh quote drops below this." },
];

type Armed = { rule: Rule; from: number; cancelledAt: number | null };

export function Demo() {
  const [assetId, setAssetId] = useState<AssetId>("sol");
  const [scenario, setScenario] = useState<ScenarioId>("blocked");
  const [draft, setDraft] = useState<Draft>(ASSETS.sol.defaults);
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<Rule | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [armed, setArmed] = useState<Armed | null>(null);
  const [playing, setPlaying] = useState(false);

  const asset = ASSETS[assetId];
  const ticks = REPLAYS[assetId][scenario];
  const tick = ticks[index];

  let watch = armed ? replay(armed.rule, ticks, armed.from, armed.cancelledAt ?? index) : null;
  if (watch && armed!.cancelledAt !== null) watch = cancel(watch, ticks[armed!.cancelledAt].at);

  const finished = watch !== null && FINAL.includes(watch.state);
  const atEnd = index === ticks.length - 1;

  useEffect(() => {
    if (!playing || atEnd) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), 1400);
    return () => clearTimeout(timer);
  }, [playing, atEnd, index]);
  const running = playing && !atEnd;

  const amount = parseUnits(draft.amount, asset.decimals);
  const sellable = amount !== null && amount > 0n && amount <= asset.balance;
  const quote = sellable ? observe(assetId, amount, tick) : null;
  const reference = sellable ? referenceValue(amount, tick.price, asset.decimals) : null;

  function restart() {
    setIndex(0);
    setArmed(null);
    setPreview(null);
    setPlaying(false);
    setErrors({});
  }
  function pickAsset(id: AssetId) {
    setAssetId(id);
    setDraft(ASSETS[id].defaults);
    restart();
  }
  function pickScenario(id: ScenarioId) {
    setScenario(id);
    restart();
  }
  function edit(field: Field, value: string) {
    setDraft((d) => ({ ...d, [field]: value }));
    setPreview(null);
    setErrors((e) => ({ ...e, [field]: undefined }));
  }
  function previewExit(event: React.FormEvent) {
    event.preventDefault();
    const result = validateRule(assetId, draft, tick);
    setErrors(result.errors);
    setPreview(result.rule);
  }
  function armStop() {
    // Re-check: the replay may have moved since the preview.
    const result = validateRule(assetId, draft, tick);
    setErrors(result.errors);
    if (!result.rule) return setPreview(null);
    setArmed({ rule: result.rule, from: index, cancelledAt: null });
  }

  return (
    <div className="lp">
      <div className="lp-wrap demo">
        <p className="demo-banner" role="note">
          <b>Demo</b> Sample wallet, fixture prices and quotes, simulated events. No wallet, keys or funds. Nothing can be signed or sent.
        </p>

        <div className="demo-scenarios" role="radiogroup" aria-label="Replay scenario">
          {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
            <button key={id} type="button" role="radio" aria-checked={scenario === id} className="scenario" onClick={() => pickScenario(id)}>
              <b>{SCENARIOS[id].name}</b>
              <span>{SCENARIOS[id].summary}</span>
            </button>
          ))}
        </div>

        <div className="demo-grid">
          <form className="panel" onSubmit={previewExit} noValidate>
            <h2>Sample wallet</h2>
            <div className="holdings">
              {Object.values(ASSETS).map((a) => (
                <button key={a.id} type="button" className="holding" aria-pressed={a.id === assetId} onClick={() => pickAsset(a.id)}>
                  <b>{a.symbol}</b>
                  <span>
                    {formatUnits(a.balance, a.decimals, 4)} held · {a.name}
                  </span>
                </button>
              ))}
            </div>
            {FIELDS.map((f) => (
              <label key={f.id} className="field">
                <span className="field-label">{f.label}</span>
                <span className="field-box">
                  <input
                    inputMode="decimal"
                    value={draft[f.id]}
                    onChange={(e) => edit(f.id, e.target.value)}
                    disabled={armed !== null}
                    aria-invalid={Boolean(errors[f.id])}
                  />
                  <span>{f.unit(asset.symbol)}</span>
                </span>
                <span className={errors[f.id] ? "field-help bad" : "field-help"}>{errors[f.id] ?? f.help}</span>
              </label>
            ))}
            {!armed && !preview && (
              <button type="submit" className="pbtn dark">
                Preview exit
              </button>
            )}
            {!armed && preview && (
              <>
                <p className="ready">
                  Selling {formatUnits(preview.amount, asset.decimals, 4)} {asset.symbol}: the demo sells when the price reaches {usd(preview.stop)}, and only for at least {usdc(preview.floor)} USDC.
                </p>
                <button type="button" className="pbtn honey" onClick={armStop}>
                  Arm demo stop
                </button>
              </>
            )}
            {armed && !finished && (
              <button type="button" className="pbtn" onClick={() => setArmed({ ...armed, cancelledAt: index })}>
                <X size={15} aria-hidden /> Cancel demo stop
              </button>
            )}
            {armed && finished && (
              <button type="button" className="pbtn" onClick={restart}>
                <RotateCcw size={15} aria-hidden /> Start again
              </button>
            )}
          </form>

          <div className="demo-main">
            <section className="panel" aria-label="Exit quote">
              <div className="panel-head">
                <h2>Your exit now</h2>
                <span className="tag">fixture</span>
              </div>
              <div className="stats">
                <div>
                  <span>Expected proceeds</span>
                  <b className="big">{quote && "proceeds" in quote ? `${usdc(quote.proceeds)} USDC` : quote ? (quote.status === "no-route" ? "No route" : "No quote") : "–"}</b>
                  <small>
                    {!quote && "Enter a sell amount within your balance."}
                    {quote?.status === "ok" && `Sample quote for this exact amount · ${quote.age}s old · fetched ${clock(tick.at - quote.age)}`}
                    {quote?.status === "stale" && `Stale: ${quote.age}s old (limit ${FRESH_SECONDS}s). Not used.`}
                    {quote?.status === "error" && "Provider error (rate limited). This is not a price."}
                    {quote?.status === "no-route" && "No route for this amount. This is not a price of zero."}
                  </small>
                </div>
                <div>
                  <span>Reference value</span>
                  <b>{reference === null ? "–" : usd(reference)}</b>
                  <small>
                    {asset.symbol} at {usd(tick.price)} · sample price · {clock(tick.at)}. 1 USDC is assumed to be about $1.
                  </small>
                </div>
              </div>

              <h3>Largest tracked pools</h3>
              <ul className="pools">
                {POOL_NAMES[assetId].map((name, i) => {
                  const change = ((tick.reserves[i] - ticks[0].reserves[i]) / ticks[0].reserves[i]) * 100;
                  return (
                    <li key={name}>
                      <span>{name}</span>
                      <b>${tick.reserves[i].toLocaleString("en-US")}</b>
                      <em className={change < -5 ? "bad" : ""}>{change === 0 ? "no change" : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}</em>
                    </li>
                  );
                })}
              </ul>
              <p className="note">Sample pools. A fall in reserve value can come from price moves or withdrawn liquidity; only a fresh quote shows what your sale would return.</p>
            </section>

            <section className="panel" aria-label="Replay and timeline">
              <div className="panel-head">
                <h2>Replay</h2>
                <span className="demo-clock">
                  {clock(tick.at)} · step {index + 1} of {ticks.length}
                </span>
              </div>
              <div className="controls">
                <button type="button" className="pbtn small dark" onClick={() => setPlaying(!running)} disabled={atEnd}>
                  {running ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />} {running ? "Pause" : "Play"}
                </button>
                <button type="button" className="pbtn small" onClick={() => (setPlaying(false), setIndex(index + 1))} disabled={atEnd}>
                  <SkipForward size={14} aria-hidden /> Advance
                </button>
                <button type="button" className="pbtn small" onClick={restart}>
                  <RotateCcw size={14} aria-hidden /> Restart
                </button>
              </div>

              <table className="history">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Price</th>
                    <th>Quote (USDC)</th>
                    <th>Pool A reserves</th>
                  </tr>
                </thead>
                <tbody>
                  {ticks.slice(0, index + 1).map((t) => {
                    const q = sellable ? observe(assetId, amount, t) : null;
                    return (
                      <tr key={t.at}>
                        <td>{clock(t.at).slice(0, 8)}</td>
                        <td>{usd(t.price)}</td>
                        <td>{!q ? "–" : q.status === "ok" ? usdc(q.proceeds) : <em>{q.status.replace("-", " ")}</em>}</td>
                        <td>${t.reserves[0].toLocaleString("en-US")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="timeline-head">
                <h3>Timeline</h3>
                <span className={`state ${watch?.state ?? "idle"}`} role="status">
                  {watch ? STATE_TEXT[watch.state] : "Not armed"}
                </span>
              </div>
              {watch ? (
                <>
                  <ol className="timeline">
                    {[...watch.events].reverse().map((e, i) => (
                      <li key={`${e.at}-${e.kind}-${i}`} className={e.kind}>
                        <time>{clock(e.at)}</time>
                        <span>{e.text}</span>
                        <em>simulated</em>
                      </li>
                    ))}
                  </ol>
                  <p className="note">
                    Last fresh quote {clock(watch.lastGoodAt)}. This stop expires at {clock(watch.armedAt + EXPIRES_AFTER)}.
                    {atEnd && !finished && " The replay has ended; restart to try again."}
                  </p>
                </>
              ) : (
                <p className="note">Preview your exit and arm the demo stop, then press Play.</p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
