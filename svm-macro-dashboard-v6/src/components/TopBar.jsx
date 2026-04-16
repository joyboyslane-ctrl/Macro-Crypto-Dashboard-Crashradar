import T from "@/lib/theme";
import { PriceChange } from "@/components/ui";
import { fmt } from "@/lib/format";

const PAGES = [
  "Dashboard", "Heatmap", "SuperChart", "On-Chain",
  "Liq. Heatmap", "Liq. Map", "Indikator Builder", "Macro", "Crash Radar",
];

export default function TopBar({ tickers, page, setPage }) {
  const btc = tickers?.BTC;

  return (
    <header style={{
      background: T.bg1,
      borderBottom: `1px solid ${T.border}`,
      position: "sticky", top: 0, zIndex: 100,
      display: "flex", alignItems: "center", gap: 0,
    }}>
      {/* ── Logo ── */}
      <div style={{
        padding: "0 24px", borderRight: `1px solid ${T.border}`,
        height: 52, display: "flex", alignItems: "center", gap: 10, flexShrink: 0,
      }}>
        <div style={{
          width: 28, height: 28,
          background: `linear-gradient(135deg, ${T.green}, #00a8ff)`,
          borderRadius: 6, display: "flex", alignItems: "center",
          justifyContent: "center", fontSize: 13, fontWeight: 900,
          color: "#000", fontFamily: "monospace",
        }}>M</div>
        <span style={{
          fontSize: 13, fontWeight: 800, color: T.text0,
          letterSpacing: "-0.03em", fontFamily: "'DM Mono', monospace",
        }}>
          Save Your Money
          <span style={{ color: T.green }}> – </span>
          <span style={{ color: T.green }}>Macro.</span>
        </span>
      </div>

      {/* ── Navigation ── */}
      <nav style={{ display: "flex", flex: 1, height: 52, overflowX: "auto" }}>
        {PAGES.map(p => (
          <button
            key={p}
            onClick={() => setPage(p)}
            style={{
              height: "100%", padding: "0 18px",
              border: "none", background: "transparent",
              color: page === p ? T.text0 : T.text2,
              fontSize: 12, fontWeight: page === p ? 700 : 500,
              cursor: "pointer",
              borderBottom: `2px solid ${page === p ? T.green : "transparent"}`,
              transition: "all .15s", whiteSpace: "nowrap",
              letterSpacing: "0.02em",
            }}
          >
            {p}
          </button>
        ))}
      </nav>

      {/* ── BTC Live Price ── */}
      <div style={{
        padding: "0 20px", borderLeft: `1px solid ${T.border}`,
        height: 52, display: "flex", alignItems: "center", gap: 10, flexShrink: 0,
      }}>
        <div style={{
          width: 6, height: 6, borderRadius: "50%",
          background: btc ? T.green : T.text2,
          boxShadow: btc ? `0 0 6px ${T.green}` : "none",
        }} />
        <span style={{ fontSize: 11, color: T.text2, fontWeight: 600 }}>BTC/USDT</span>
        <span style={{ fontSize: 15, fontWeight: 800, color: T.text0, fontFamily: "monospace" }}>
          {btc ? "$" + btc.price.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "–"}
        </span>
        {btc && <PriceChange val={btc.change} />}
      </div>
    </header>
  );
}
