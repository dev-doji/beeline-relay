import type { Metadata } from "next";
import { Demo } from "./Demo";
import "../landing.css";
import "./demo.css";

export const metadata: Metadata = {
  title: "Demo | Beeline stop-loss preview",
  description: "Preview a Solana exit, arm a simulated stop-loss and replay the market. Sample data only: no wallet, keys or funds.",
};

export default function DemoPage() {
  return <Demo />;
}
