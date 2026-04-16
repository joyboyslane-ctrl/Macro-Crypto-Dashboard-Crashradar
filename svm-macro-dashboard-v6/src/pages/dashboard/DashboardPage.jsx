import { AreaChart, Area, BarChart, Bar, Tooltip, ResponsiveContainer } from "recharts";
import T from "@/lib/theme";
import { fmt } from "@/lib/format";
import { Card, SectionTitle, PriceChange, Tag } from "@/components/ui";
import { FALLBACK_CHART } from "@/lib/indicators";

// Static mock data for liquidations bar chart
const LIQUIDATIONS_DATA = Array.from({ length: 24 }, (_, i) => ({
  hour: `${i}:00`,
  longs:  Math.random() * 200,
  shorts: Math.random() * 180,
}));

const HEATMAP_COINS = [
  { s: "BTC",  chg:  2.4 }, { s: "ETH",  chg: -1.2 }, { s: "BNB",  chg:  0.8 },
  { s: "SOL",  chg:  5.1 }, { s: "XRP",  chg: -3.4 }, { s: "DOGE", chg:  8.2 },
  { s: "AVAX", chg:  3.7 }, { s: "LINK", chg:  1.2 },
];

export default function DashboardPage({ tickers }) {
  const fearVal   = 68;
  const fearColor = fearVal >= 75 ? T.green : fearVal >= 50 ? T.yellow : fearVal >= 25 ? T.orange : T.red;
  const fearLabel = fearVal >= 75 ? "EXTREME GREED" : fearVal >= 50 ? "GREED" : fearVal >= 25 ? "FEAR" : "EXTREME FEAR";

  const btc = tickers?.BTC;
  const btcMini = FALLBACK_CHART.slice(-30);

  const marketStats = [
    { label: "Market Cap", value: "$2.41T",  change:  1.8 },
    { label: "24h Volume", value: "$94.2B",  change: -3.1 },
    { label: "BTC Dom.",   value: "54.2%",   change:  0.4 },
    { label: "ETH/BTC",   value: "0.0531",  change: -3.4 },
    { label: "Open Int.",  value: "$28.4B",  change:  5.2 },
    { label: "Funding",   value: "0.012%",  change:  0   },
  ];

  return (
    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>

      {/* Market Stats Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 10 }}>
        {marketStats.map(s => (
          <Card key={s.label} style={{ padding: "14px 18px" }}>
            <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.08em", marginBottom: 6, textTransform: "uppercase" }}>{s.label}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: T.text0, fontFamily: "monospace", marginBottom: 4 }}>{s.value}</div>
            <PriceChange val={s.change} />
          </Card>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 300px", gap: 16 }}>
        {/* BTC Mini Chart */}
        <Card style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: 11, color: T.text2, fontWeight: 700, letterSpacing: "0.08em" }}>BITCOIN</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: T.text0, fontFamily: "monospace", letterSpacing: "-0.04em" }}>
                {btc ? "$" + btc.price.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "$67,420"}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <PriceChange val={btc?.change ?? 2.4} />
            </div>
          </div>
          <ResponsiveContainer width="100%" height={120}>
            <AreaChart data={btcMini}>
              <defs>
                <linearGradient id="btcGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor={T.green} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={T.green} stopOpacity={0}   />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="close" stroke={T.green} strokeWidth={2} fill="url(#btcGrad)" dot={false} />
              <Tooltip
                contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }}
                formatter={v => [`$${fmt(v)}`, "BTC"]} labelFormatter={() => ""} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        {/* Liquidations Mini */}
        <Card style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: 11, color: T.text2, fontWeight: 700, letterSpacing: "0.08em" }}>LIQUIDATIONS 24H</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: T.red, fontFamily: "monospace" }}>$284M</div>
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ textAlign: "center" }}><div style={{ fontSize: 10, color: T.green }}>SHORTS LIQ.</div><div style={{ fontWeight: 800, color: T.green, fontSize: 14, fontFamily: "monospace" }}>$142M</div></div>
              <div style={{ textAlign: "center" }}><div style={{ fontSize: 10, color: T.red }}>LONGS LIQ.</div><div style={{ fontWeight: 800, color: T.red, fontSize: 14, fontFamily: "monospace" }}>$142M</div></div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={LIQUIDATIONS_DATA.slice(0, 12)} barSize={8}>
              <Bar dataKey="longs"  fill={T.red}   radius={[2,2,0,0]} />
              <Bar dataKey="shorts" fill={T.green} radius={[2,2,0,0]} />
              <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} formatter={v => [`$${v.toFixed(0)}M`]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Fear & Greed */}
        <Card style={{ padding: 20, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <div style={{ fontSize: 11, color: T.text2, fontWeight: 700, letterSpacing: "0.08em" }}>FEAR & GREED INDEX</div>
          <svg width={140} height={140} viewBox="0 0 140 140">
            <circle cx={70} cy={70} r={54} fill="none" stroke={T.border2} strokeWidth={14} strokeDasharray="254 340" strokeDashoffset="-43" strokeLinecap="round" transform="rotate(-225 70 70)" />
            <circle cx={70} cy={70} r={54} fill="none" stroke={fearColor} strokeWidth={14}
              strokeDasharray={`${fearVal / 100 * 254} 340`} strokeDashoffset="-43"
              strokeLinecap="round" transform="rotate(-225 70 70)"
              style={{ filter: `drop-shadow(0 0 8px ${fearColor})` }} />
            <text x={70} y={65} textAnchor="middle" fill={T.text0} fontSize={28} fontWeight={900} fontFamily="monospace">{fearVal}</text>
            <text x={70} y={84} textAnchor="middle" fill={fearColor} fontSize={9} fontWeight={700} letterSpacing={1}>{fearLabel}</text>
          </svg>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, width: "100%" }}>
            <div style={{ textAlign: "center", background: T.bg3, borderRadius: 8, padding: 8 }}><div style={{ fontSize: 9, color: T.text2 }}>YESTERDAY</div><div style={{ fontWeight: 800, color: T.text0, fontSize: 14 }}>62</div></div>
            <div style={{ textAlign: "center", background: T.bg3, borderRadius: 8, padding: 8 }}><div style={{ fontSize: 9, color: T.text2 }}>LAST WEEK</div><div style={{ fontWeight: 800, color: T.text0, fontSize: 14 }}>55</div></div>
          </div>
        </Card>
      </div>

      {/* Top Movers */}
      <Card style={{ padding: 20 }}>
        <SectionTitle>Top Movers <span style={{ fontSize: 12, color: T.text2, fontWeight: 400 }}>24h</span></SectionTitle>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8,1fr)", gap: 8 }}>
          {HEATMAP_COINS.map(c => {
            const live = tickers?.[c.s];
            const chg = live ? live.change : c.chg;
            return (
              <div key={c.s} style={{ background: chg >= 0 ? T.greenDim : T.redDim, border: `1px solid ${chg >= 0 ? T.green + "44" : T.red + "44"}`, borderRadius: 10, padding: "14px 10px", textAlign: "center" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 4 }}>{c.s}</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: chg >= 0 ? T.green : T.red, fontFamily: "monospace" }}>{chg >= 0 ? "+" : ""}{chg.toFixed(1)}%</div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* On-Chain Snapshot */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        {[
          { label: "MVRV Ratio", value: "2.14",     signal: "Neutral",    color: T.yellow },
          { label: "SOPR",       value: "1.0042",   signal: "Bullish",    color: T.green  },
          { label: "NVT Signal", value: "74.2",     signal: "Overvalued", color: T.red    },
          { label: "Hashrate",   value: "612 EH/s", signal: "ATH",        color: T.green  },
        ].map(m => (
          <Card key={m.label} style={{ padding: 16 }}>
            <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.08em", marginBottom: 8 }}>{m.label}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: T.text0, fontFamily: "monospace", marginBottom: 6 }}>{m.value}</div>
            <Tag color={m.color} bg={m.color + "22"}>{m.signal}</Tag>
          </Card>
        ))}
      </div>
    </div>
  );
}
