// Stub pages – replace with full implementations from marco-onchain.jsx
// and marco-liquidations.jsx when ready.
import T from "@/lib/theme";

function Stub({ title, icon, desc, tags = [], artifact }) {
  return (
    <div style={{ padding: 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, minHeight: 380 }}>
      <div style={{ width: 52, height: 52, background: "linear-gradient(135deg,#00d4aa,#3b82f6)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>{icon}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: T.text0 }}>{title}</div>
      <div style={{ fontSize: 13, color: T.text2, textAlign: "center", maxWidth: 440, lineHeight: 1.7 }}>{desc}</div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
        {tags.map(tag => (
          <span key={tag} style={{ fontSize: 11, fontWeight: 700, color: T.orange, background: T.orangeDim, padding: "5px 12px", borderRadius: 20, border: `1px solid ${T.orange}44` }}>{tag}</span>
        ))}
      </div>
      {artifact && (
        <div style={{ fontSize: 11, color: T.text2, background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 10, padding: "12px 20px", textAlign: "center" }}>
          👉 Vollständige Implementierung in <b style={{ color: T.text0 }}>{artifact}</b>
        </div>
      )}
    </div>
  );
}

export function OnChainPage() {
  return <Stub title="On-Chain Analytics" icon="📊"
    desc="MVRV Z-Score, Pi Cycle Top, Stock-to-Flow Model, Realized / Balanced / Terminal Price. Alle Top-10 Coins auswählbar."
    tags={["MVRV Z-Score","Pi Cycle Top","Stock-to-Flow","Realized Price","Terminal Price","Top-10 Coins"]}
    artifact="marco-onchain.jsx" />;
}

export function LiquidationHeatmapPage() {
  return <Stub title="Liquidation Heatmap" icon="🌡️"
    desc="CoinGlass-style Zeit×Preis Canvas-Heatmap. Schwarz→Lila→Orange→Gelb zeigt Liquidationscluster-Dichte. Candlestick-Overlay, Preis-Achse, Crosshair."
    tags={["BTC ETH SOL BNB XRP","1h · 4h · 12h · 24h · 30d","Model 1/2/3","Threshold Slider","Canvas"]}
    artifact="marco-liquidations.jsx" />;
}

export function LiquidationMapPage() {
  return <Stub title="Liquidation Map" icon="📊"
    desc="Preis-Profil Chart. Shorts oben (rot) · Longs unten (grün). Gaussian-geglättete Cluster an Schlüsselniveaus."
    tags={["Long / Short / Both","Leverage 10x–125x","Range 5–50%","Binance · Bybit · OKX","Hover Tooltip"]}
    artifact="marco-liquidations.jsx" />;
}
