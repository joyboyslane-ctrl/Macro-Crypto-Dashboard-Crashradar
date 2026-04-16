import T from "@/lib/theme";
import { fmt } from "@/lib/format";

const FALLBACK_COINS = [
  { s: "BTC",  p: 67420,  c: 2.4  },
  { s: "ETH",  p: 3580,   c: -1.2 },
  { s: "SOL",  p: 148,    c: 5.1  },
  { s: "BNB",  p: 412,    c: 0.8  },
  { s: "XRP",  p: 0.52,   c: -3.4 },
  { s: "DOGE", p: 0.142,  c: 8.2  },
  { s: "AVAX", p: 34.2,   c: 3.7  },
  { s: "LINK", p: 14.8,   c: 1.2  },
  { s: "DOT",  p: 7.2,    c: -2.1 },
  { s: "ADA",  p: 0.44,   c: -0.5 },
];

export default function TickerBar({ tickers }) {
  // Merge live data over fallback
  const coins = FALLBACK_COINS.map(f => {
    const live = tickers?.[f.s];
    return live ? { s: f.s, p: live.price, c: live.change } : f;
  });

  // Duplicate for seamless loop
  const items = [...coins, ...coins];

  return (
    <div style={{
      background: T.bg1,
      borderBottom: `1px solid ${T.border}`,
      overflow: "hidden", height: 32,
      display: "flex", alignItems: "center",
    }}>
      <div style={{
        display: "flex", gap: 0,
        animation: "ticker 30s linear infinite",
        whiteSpace: "nowrap",
      }}>
        {items.map((c, i) => (
          <span
            key={i}
            style={{ padding: "0 20px", fontSize: 11, color: T.text1, borderRight: `1px solid ${T.border}` }}
          >
            <span style={{ color: T.text2, marginRight: 6, fontWeight: 700 }}>{c.s}</span>
            <span style={{ fontFamily: "monospace", marginRight: 6 }}>
              ${c.p < 1 ? c.p.toFixed(4) : fmt(c.p, 2)}
            </span>
            <span style={{ color: c.c >= 0 ? T.green : T.red, fontWeight: 700 }}>
              {c.c >= 0 ? "+" : ""}{c.c.toFixed(2)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
