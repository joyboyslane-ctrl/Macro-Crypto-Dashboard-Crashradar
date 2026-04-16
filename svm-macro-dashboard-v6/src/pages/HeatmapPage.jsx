import { useState } from "react";
import T from "@/lib/theme";
import { Card, SectionTitle } from "@/components/ui";

const HEATMAP_COINS = [
  { s: "BTC",   cap: 1280, chg:  2.4 }, { s: "ETH",  cap: 420, chg: -1.2 },
  { s: "BNB",   cap: 88,   chg:  0.8 }, { s: "SOL",  cap: 76,  chg:  5.1 },
  { s: "XRP",   cap: 68,   chg: -3.4 }, { s: "DOGE", cap: 44,  chg:  8.2 },
  { s: "ADA",   cap: 22,   chg: -0.5 }, { s: "AVAX", cap: 18,  chg:  3.7 },
  { s: "LINK",  cap: 14,   chg:  1.2 }, { s: "DOT",  cap: 12,  chg: -2.1 },
  { s: "UNI",   cap: 9,    chg:  0.4 }, { s: "MATIC",cap: 8,   chg: -4.8 },
  { s: "ATOM",  cap: 7,    chg:  2.9 }, { s: "LTC",  cap: 6,   chg: -1.7 },
  { s: "OP",    cap: 5,    chg:  6.3 }, { s: "ARB",  cap: 4,   chg: -0.9 },
];

export default function HeatmapPage({ tickers }) {
  const [mode, setMode] = useState("1d");
  const modes = ["1h", "4h", "1d", "7d", "30d"];

  const getColor = (chg) => {
    const abs = Math.abs(chg);
    if (chg > 0) return abs > 5 ? "#00ffcc" : abs > 2 ? T.green : "#00a87a";
    return abs > 5 ? "#ff2244" : abs > 2 ? T.red : "#cc3355";
  };

  // Merge live changes if available
  const coins = HEATMAP_COINS.map(c => ({
    ...c,
    chg: tickers?.[c.s]?.change ?? c.chg,
  }));

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <SectionTitle sub="Crypto market capitalisation heatmap">Market Heatmap</SectionTitle>
        <div style={{ display: "flex", gap: 4 }}>
          {modes.map(m => (
            <button key={m} onClick={() => setMode(m)} style={{
              padding: "6px 14px", borderRadius: 6,
              border:  `1px solid ${mode === m ? T.green : T.border}`,
              background: mode === m ? T.greenDim : "transparent",
              color:   mode === m ? T.green : T.text2,
              fontSize: 12, fontWeight: 700, cursor: "pointer",
            }}>{m}</button>
          ))}
        </div>
      </div>

      {/* Market Cap Heatmap */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {coins.map(c => {
            const size = Math.sqrt(c.cap) * 10;
            const bg   = getColor(c.chg);
            return (
              <div key={c.s} style={{
                width:  Math.max(size, 80), height: Math.max(size * 0.65, 60),
                background: bg + "33", border: `1px solid ${bg}66`,
                borderRadius: 10, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                cursor: "pointer", transition: "all .2s", position: "relative", overflow: "hidden",
              }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = bg; e.currentTarget.style.background = bg + "55"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = bg + "66"; e.currentTarget.style.background = bg + "33"; }}>
                <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 30% 30%, ${bg}22, transparent 70%)` }} />
                <div style={{ fontSize: Math.max(size / 6, 12), fontWeight: 900, color: "#fff" }}>{c.s}</div>
                <div style={{ fontSize: Math.max(size / 8, 10), fontWeight: 700, color: bg }}>{c.chg >= 0 ? "+" : ""}{c.chg.toFixed(1)}%</div>
                {size > 60 && <div style={{ fontSize: 9, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>${c.cap}B</div>}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, marginTop: 20, paddingTop: 16, borderTop: `1px solid ${T.border}` }}>
          {[["< -5%", "#ff2244"], ["-2 to -5%", T.red], ["-2 to 0%", "#cc3355"], ["0 to +2%", "#00a87a"], ["+2 to +5%", T.green], ["> +5%", "#00ffcc"]].map(([l, c]) => (
            <div key={l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: c }} />
              <span style={{ fontSize: 10, color: T.text2 }}>{l}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Volume Heatmap by Hour */}
      <Card style={{ padding: 20, marginTop: 16 }}>
        <SectionTitle sub="Average BTC trading volume by hour (UTC)">Volume Heatmap by Hour</SectionTitle>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(24, 1fr)", gap: 3 }}>
          {Array.from({ length: 7 }, (_, day) =>
            Array.from({ length: 24 }, (_, hr) => {
              const v   = Math.random();
              const col = v > 0.8 ? T.green : v > 0.6 ? "#00a87a" : v > 0.4 ? T.border2 : v > 0.2 ? "#1a2236" : T.bg3;
              return <div key={`${day}-${hr}`} title={`${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][day]} ${hr}:00`}
                style={{ height: 18, borderRadius: 2, background: col }} />;
            })
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} style={{ fontSize: 8, color: T.text2, width: "4.16%", textAlign: "center" }}>{i % 4 === 0 ? i : ""}</span>
          ))}
        </div>
      </Card>
    </div>
  );
}
