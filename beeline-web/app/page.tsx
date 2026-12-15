import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Ban, BellRing, Check, Droplets, Github, ShieldCheck } from "lucide-react";
import { BeeMark } from "@/components/BeeMark";
import { Honeycomb } from "@/components/landing/Honeycomb";
import { REPO_URL } from "@/lib/api";
import "./landing.css";

export const metadata: Metadata = {
  title: "Beeline: preview your Solana exit before you need it",
  description:
    "Preview how much USDC your Solana position could fetch and see when your exit quote deteriorates. The demo runs on sample data: no wallet, keys or funds.",
};

const checks = [
  { icon: <BellRing size={20} />, title: "Quote for your size", line: "A price alert says SOL crossed a level. Beeline asks what selling your amount would return." },
  { icon: <Droplets size={20} />, title: "Pool reserves", line: "See the largest tracked pools next to the quote, and when their reserves fall." },
  { icon: <ShieldCheck size={20} />, title: "A minimum you set", line: "Below your minimum USDC output, the demo sale is blocked." },
];

const states = [
  { name: "Triggered, then filled", ok: true, line: "The price reached your stop and the quote was at or above your minimum." },
  { name: "Triggered, then blocked", ok: false, line: "The price reached your stop but the quote was below your minimum." },
  { name: "Bad data", ok: false, line: "Stale, failed and no-route lookups are shown as such. None counts as a price of zero or triggers a sale." },
];

const status = [
  { name: "Exit preview, alerts and demo stop", state: "Demo", note: "works now, on made-up prices and quotes" },
  { name: "Live read-only wallet and quotes", state: "Not built", note: "planned: Phantom address, Solana RPC, CoinGecko pools, Jupiter quotes" },
  { name: "Real stop-loss orders", state: "Not built", note: "a later release, through Jupiter Trigger V2 with your approval" },
];

export default function Home() {
  return (
    <div className="lp">
      {/* ---------- Hero ---------- */}
      <section className="lp-wrap lp-hero">
        <div className="lp-hero-text">
          <p className="cap rise">
            stop-loss preview
            <br />
            for Solana
          </p>
          <h1 className="rise" style={{ animationDelay: "80ms" }}>
            <span className="line">Know your</span>
            <span className="line">
              <mark>exit.</mark>
            </span>
            <span className="line l-ghost">Before you need it.</span>
          </h1>
          <p className="rise" style={{ animationDelay: "140ms", maxWidth: 460 }}>
            Preview how much USDC your position could fetch, set a stop with a minimum you will accept, and see when your exit quote gets worse.
          </p>
          <div className="lp-cta rise" style={{ animationDelay: "200ms" }}>
            <Link href="/demo" className="pbtn dark">
              Try the demo <ArrowRight size={17} aria-hidden />
            </Link>
            <a href="#how" className="pbtn">
              How it works
            </a>
          </div>
          <p className="mono rise" style={{ animationDelay: "260ms", marginTop: 18, color: "var(--muted)" }}>
            sample data · no wallet, keys or funds · nothing is signed or sent
          </p>
        </div>

        <div className="lp-collage" aria-label="Example from the demo, using made-up numbers">
          <div className="tile t-chat pop" style={{ animationDelay: "150ms" }}>
            <span className="cap">sample position</span>
            <p>Sell 5 SOL. Stop at $130. Accept at least 625 USDC.</p>
          </div>

          <div className="tile t-art pop" style={{ animationDelay: "250ms" }}>
            <Honeycomb />
            <span className="art-word">exit</span>
          </div>

          <div className="tile t-review pop" style={{ animationDelay: "350ms" }}>
            <span className="cap">fresh quote at $129</span>
            <span className="l-stamp">615</span>
            <span className="cap dim">USDC · fixture</span>
          </div>

          <Link href="https://demo.usebeeline.xyz/app" className="tile t-block pop" style={{ animationDelay: "450ms" }}>
            <span className="l-bigic" aria-hidden>
              <Ban size={20} />
            </span>
            <div>
              <b>Price alert reached</b>
              <span className="mono">track your Solana holdings →</span>
            </div>
          </Link>
        </div>
      </section>

      {/* ---------- Why ---------- */}
      <section className="lp-wrap lp-sec">
        <div className="sec-head">
          <h2>
            A price alert
            <br />
            <span className="l-ghost">is half the story.</span>
          </h2>
          <p className="cap">it says a level was crossed. it does not say what your sale would fetch, or whether your stop filled.</p>
        </div>
        <div className="bento">
          {checks.map((c, i) => (
            <div className={`bcard b${i === 0 ? 0 : i + 1}`} key={c.title}>
              <div className="bcard-top">
                <span className="l-ic" aria-hidden>
                  {c.icon}
                </span>
                <span className="num">0{i + 1}</span>
              </div>
              <h3>{c.title}</h3>
              <p>{c.line}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="lp-wrap lp-sec" id="how">
        <div className="sec-head">
          <h2>
            Preview.
            <br />
            <span className="l-ghost">Then arm.</span>
          </h2>
        </div>
        <ol className="steps">
          <li>
            <span className="snum">1</span>
            <h3>Preview your exit</h3>
            <p>Pick a holding and an amount. See the expected USDC, the USD reference value and the quote’s age.</p>
          </li>
          <li>
            <span className="snum">2</span>
            <h3>Set your rule</h3>
            <p>A stop price, an optional heads-up price, a proceeds alert and the least USDC you will accept.</p>
          </li>
          <li>
            <span className="snum">3</span>
            <h3>Replay the market</h3>
            <p>Arm the demo stop and step through a falling market. Every alert and outcome is timestamped.</p>
          </li>
        </ol>
      </section>

      {/* ---------- Outcomes ---------- */}
      <section className="lp-wrap lp-sec">
        <div className="sec-head">
          <h2>
            Triggered
            <br />
            <span className="l-ghost">is not filled.</span>
          </h2>
          <p className="cap">the demo keeps the two apart, so you know whether anything was sold.</p>
        </div>
        <div className="proofs">
          {states.map((s) => (
            <div key={s.name} className={`pcard ${s.ok ? "ok" : "bad"}`}>
              <span className="pstate">
                {s.ok ? <Check size={14} aria-hidden /> : <Ban size={14} aria-hidden />} Simulated
              </span>
              <b>{s.name}</b>
              <p className="pnote">{s.line}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Status ---------- */}
      <section className="lp-wrap lp-sec">
        <div className="sec-head">
          <h2>
            What works
            <br />
            <span className="l-ghost">today.</span>
          </h2>
          <p className="cap">nothing here is called live unless it runs.</p>
        </div>
        <div className="proofs">
          {status.map((s) => (
            <div key={s.name} className="pcard">
              <span className="pstate">{s.state}</span>
              <b>{s.name}</b>
              <p className="pnote">{s.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="lp-wrap">
        <div className="lp-band">
          <div className="band-comb">
            <Honeycomb />
          </div>
          <h2>
            See the exit.
            <br />
            <span>Then decide.</span>
          </h2>
          <div className="lp-cta">
            <Link href="/demo" className="pbtn honey">
              Try the demo <ArrowRight size={17} aria-hidden />
            </Link>
            <a href={REPO_URL} className="pbtn ghost-btn" target="_blank" rel="noreferrer">
              <Github size={17} aria-hidden /> Source
            </a>
          </div>
        </div>
      </section>

      <footer className="lp-wrap lp-foot">
        <span>
          <BeeMark size={16} /> Beeline
        </span>
        <span>Demo on sample data · not financial advice · not audited</span>
      </footer>
    </div>
  );
}
