import { useState } from "react";
import {
  ComposedChart as CC, Area as A, Line as L, Bar as B,
  XAxis as X, YAxis as Y, CartesianGrid as CG,
  Tooltip as TT, ResponsiveContainer as RC, ReferenceLine as RL,
} from "recharts";
import T from "@/lib/theme";
import { Card } from "@/components/ui";

// ── Data generation ───────────────────────────────────────────────────────────
const BASE_PRICES = {
  BTC: 67420, ETH: 3580, BNB: 412, SOL: 148, XRP: 0.52,
  DOGE: 0.142, ADA: 0.44, AVAX: 34.2, LINK: 14.8, DOT: 7.2,
};
const COINS       = Object.keys(BASE_PRICES);
const CHART_TYPES = ["line", "area", "bar"];

function genMacroSeries(coin, days = 180) {
  const base = BASE_PRICES[coin] ?? 100;
  const smallCoin = ["XRP","DOGE","ADA"].includes(coin);
  let p = base * 0.55;
  const now = Date.now();
  const data = [];
  for (let i = days; i >= 0; i--) {
    p = Math.max(base * 0.05, p * (1 + (Math.random() - 0.478) * 0.038));
    data.push({
      date:  new Date(now - i * 86400e3).toLocaleDateString("en", { month: "short", day: "numeric" }),
      price: +p.toFixed(smallCoin ? 4 : 2),
    });
  }
  const closes = data.map(d => d.price);
  const ema = (n) => { const k = 2 / (n + 1); let e = closes[0]; return closes.map(c => { e = c * k + e * (1 - k); return +e.toFixed(5); }); };
  const e21 = ema(21), e50 = ema(50), e200 = ema(200);
  const rsiArr = closes.map((_, i) => {
    if (i < 14) return null;
    let g = 0, l = 0;
    for (let j = i - 13; j <= i; j++) { const d = closes[j] - closes[j-1]; d > 0 ? g += d : l -= d; }
    return +(100 - 100 / (1 + g / (l || 0.001))).toFixed(1);
  });
  return data.map((d, i) => ({ ...d, ema21: e21[i], ema50: e50[i], ema200: e200[i], rsi: rsiArr[i] }));
}

const CACHE = {};
const getData = (coin) => { if (!CACHE[coin]) CACHE[coin] = genMacroSeries(coin); return CACHE[coin]; };

// ── Formula evaluator ─────────────────────────────────────────────────────────
function evalFormula(formula, row) {
  try {
    const { price, ema21, ema50, ema200, rsi } = row;
    // eslint-disable-next-line no-new-func
    const val = new Function("price","ema21","ema50","ema200","rsi","Math",
      `"use strict"; return (${formula})`)(price, ema21, ema50, ema200, rsi, Math);
    return typeof val === "number" && isFinite(val) ? +val.toFixed(5) : null;
  } catch { return null; }
}

const PRESETS = [
  { name: "Price",             formula: "price",                                 color: "#00d4aa", type: "line"  },
  { name: "EMA Cross %",       formula: "(ema21 - ema50) / ema50 * 100",         color: "#f59e0b", type: "line"  },
  { name: "RSI",               formula: "rsi",                                   color: "#8b5cf6", type: "line"  },
  { name: "EMA Spread",        formula: "(ema50 - ema200) / ema200 * 100",       color: "#3b82f6", type: "line"  },
  { name: "Price vs EMA200 %", formula: "(price - ema200) / ema200 * 100",       color: "#ff6b35", type: "area"  },
  { name: "Volatility",        formula: "Math.abs(price - ema21) / ema21 * 100", color: "#e84142", type: "bar"   },
  { name: "Momentum",          formula: "(price - ema50) / ema50 * 100",         color: "#00ffcc", type: "area"  },
  { name: "EMA21 / Price",     formula: "ema21 / price",                         color: "#c2a633", type: "line"  },
];

// ── Panel editor component ─────────────────────────────────────────────────────
function MacroPanelEditor({ panel, onChange, onRemove, onDuplicate, idx }) {
  const [collapsed, setCollapsed] = useState(false);
  const [error,     setError]     = useState(null);

  const slice    = getData(panel.coin).slice(-({ "1M": 30, "3M": 90, "6M": 180 }[panel.range] ?? 90));
  const computed = slice.map(row => ({ date: row.date, value: evalFormula(panel.formula, row) }));
  const hasData  = computed.some(d => d.value !== null);
  const vals     = computed.filter(d => d.value !== null);
  const lastVal  = vals.at(-1)?.value;
  const firstVal = vals.at(0)?.value;
  const pct      = firstVal && lastVal ? ((lastVal / firstVal - 1) * 100).toFixed(2) : null;
  const pctCol   = pct == null ? T.text2 : +pct >= 0 ? T.green : T.red;
  const gradId   = `mpg${idx}`;

  const iStyle = {
    background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 6,
    color: T.text0, fontSize: 11, padding: "5px 10px", outline: "none", fontFamily: "monospace",
  };

  return (
    <Card style={{ overflow: "hidden", border: `1px solid ${error ? T.red + "66" : panel.color + "44"}` }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: T.bg3, borderBottom: collapsed ? "none" : `1px solid ${T.border}`, cursor: "pointer" }}
        onClick={() => setCollapsed(c => !c)}>
        <div style={{ width: 10, height: 10, borderRadius: "50%", background: panel.color, flexShrink: 0, boxShadow: `0 0 6px ${panel.color}88` }} />
        <span style={{ fontSize: 13, fontWeight: 700, color: T.text0, flex: 1 }}>{panel.name || "Unnamed"}</span>
        {lastVal != null && <span style={{ fontSize: 11, fontFamily: "monospace", color: panel.color, fontWeight: 700, marginRight: 4 }}>{lastVal.toFixed(Math.abs(lastVal) < 1 ? 4 : 2)}</span>}
        {pct != null && <span style={{ fontSize: 10, color: pctCol, background: pctCol + "22", padding: "1px 7px", borderRadius: 4, fontWeight: 700 }}>{+pct >= 0 ? "+" : ""}{pct}%</span>}
        <div style={{ display: "flex", gap: 4, marginLeft: 8 }} onClick={e => e.stopPropagation()}>
          <button onClick={onDuplicate} style={{ padding: "2px 7px", fontSize: 10, border: `1px solid ${T.border}`, borderRadius: 4, background: "transparent", color: T.text2, cursor: "pointer" }}>⧉</button>
          <button onClick={onRemove}    style={{ padding: "2px 7px", fontSize: 10, border: `1px solid ${T.red}44`,   borderRadius: 4, background: "transparent", color: T.red,   cursor: "pointer" }}>✕</button>
        </div>
        <span style={{ fontSize: 10, color: T.text2, marginLeft: 4 }}>{collapsed ? "▶" : "▼"}</span>
      </div>

      {!collapsed && (
        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Controls */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input value={panel.name} onChange={e => onChange({ name: e.target.value })} placeholder="Panel name" style={{ ...iStyle, width: 150 }} />
            <select value={panel.coin} onChange={e => onChange({ coin: e.target.value })} style={{ ...iStyle, cursor: "pointer" }}>
              {COINS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            {/* Range */}
            <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 6, overflow: "hidden" }}>
              {["1M","3M","6M"].map(r => (
                <button key={r} onClick={() => onChange({ range: r })} style={{ padding: "4px 10px", border: "none", background: panel.range === r ? "#1a2236" : "transparent", color: panel.range === r ? T.text0 : T.text2, fontSize: 11, fontWeight: panel.range === r ? 700 : 400, cursor: "pointer" }}>{r}</button>
              ))}
            </div>
            {/* Chart type */}
            <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 6, overflow: "hidden" }}>
              {CHART_TYPES.map(ct => (
                <button key={ct} onClick={() => onChange({ chartType: ct })} style={{ padding: "4px 10px", border: "none", background: panel.chartType === ct ? panel.color + "33" : "transparent", color: panel.chartType === ct ? panel.color : T.text2, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{ct}</button>
              ))}
            </div>
            {/* Color */}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 10, color: T.text2 }}>Color</span>
              <input type="color" value={panel.color} onChange={e => onChange({ color: e.target.value })} style={{ width: 30, height: 26, border: "none", borderRadius: 4, background: "transparent", cursor: "pointer", padding: 0 }} />
            </div>
            {/* Preset selector */}
            <select defaultValue="" onChange={e => {
              if (!e.target.value) return;
              const p = PRESETS[+e.target.value];
              onChange({ name: p.name, formula: p.formula, color: p.color, chartType: p.type });
              e.target.value = "";
            }} style={{ ...iStyle, cursor: "pointer" }}>
              <option value="">Preset…</option>
              {PRESETS.map((p, i) => <option key={i} value={i}>{p.name}</option>)}
            </select>
          </div>

          {/* Formula editor */}
          <div>
            <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6 }}>
              FORMEL — vars:
              {[["price",T.green],["ema21",T.orange],["ema50",T.blue],["ema200",T.purple],["rsi",T.yellow]].map(([v,c]) => (
                <code key={v} style={{ color: c, background: c + "18", padding: "1px 5px", borderRadius: 3, fontSize: 10, marginLeft: 6 }}>{v}</code>
              ))}
            </div>
            <textarea value={panel.formula}
              onChange={e => { onChange({ formula: e.target.value }); setError(null); }}
              onBlur={e => { const t = evalFormula(e.target.value, { price: 100, ema21: 98, ema50: 95, ema200: 90, rsi: 55 }); setError(t === null ? "Formel-Fehler – Syntax prüfen" : null); }}
              rows={2}
              style={{ ...iStyle, width: "100%", resize: "vertical", lineHeight: 1.6, fontSize: 12, border: `1px solid ${error ? T.red : T.border}` }}
              spellCheck={false} />
            {error && <div style={{ fontSize: 10, color: T.red, marginTop: 4 }}>⚠ {error}</div>}
          </div>

          {/* Quick-insert tokens */}
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {[["price",T.green],["ema21",T.orange],["ema50",T.blue],["ema200",T.purple],["rsi",T.yellow],["+",T.text1],["-",T.text1],["*",T.text1],["/",T.text1],["( )",T.text1],["Math.abs()",T.text1],["Math.log()",T.text1],["100",T.text1]].map(([tok,col]) => (
              <button key={tok} onClick={() => onChange({ formula: panel.formula + (panel.formula.slice(-1) === " " ? "" : " ") + tok + " " })}
                style={{ padding: "2px 8px", border: `1px solid ${col}44`, borderRadius: 4, background: col + "11", color: col, fontSize: 10, fontFamily: "monospace", cursor: "pointer", fontWeight: 600 }}>{tok}</button>
            ))}
          </div>

          {/* Chart */}
          {hasData ? (
            <RC width="100%" height={180}>
              <CC data={computed} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor={panel.color} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={panel.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CG strokeDasharray="3 3" stroke={T.border} vertical={false} />
                <X dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={Math.floor(computed.length / 6)} />
                <Y tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={54}
                  tickFormatter={v => Math.abs(v) >= 1000 ? (v/1000).toFixed(1)+"K" : Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(4)}
                  domain={["auto","auto"]} />
                <RL y={0} stroke={T.text2} strokeDasharray="2 4" strokeWidth={0.7} />
                <TT contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }}
                  formatter={v => [v != null ? v.toFixed(Math.abs(v) < 1 ? 5 : 3) : "–", panel.name]} />
                {panel.chartType === "area" && <A type="monotone" dataKey="value" stroke={panel.color} strokeWidth={2} fill={`url(#${gradId})`} dot={false} connectNulls />}
                {panel.chartType === "line" && <L type="monotone" dataKey="value" stroke={panel.color} strokeWidth={2} dot={false} connectNulls />}
                {panel.chartType === "bar"  && <B dataKey="value" fill={panel.color + "99"} radius={[2,2,0,0]} />}
              </CC>
            </RC>
          ) : (
            <div style={{ height: 80, display: "flex", alignItems: "center", justifyContent: "center", color: T.red, fontSize: 12 }}>
              ⚠ Formel ergibt keine gültigen Daten — Syntax prüfen
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// ── MacroPage ─────────────────────────────────────────────────────────────────
export default function MacroPage() {
  const [panels, setPanels] = useState([
    { id: 1, name: "BTC Price",   coin: "BTC", formula: "price",                         color: "#f7931a", range: "3M", chartType: "area" },
    { id: 2, name: "EMA Cross %", coin: "BTC", formula: "(ema21 - ema50) / ema50 * 100", color: "#f59e0b", range: "3M", chartType: "line" },
    { id: 3, name: "RSI",         coin: "BTC", formula: "rsi",                           color: "#8b5cf6", range: "3M", chartType: "line" },
  ]);
  const [nextId, setNextId] = useState(4);

  const addPanel = (preset = null) => {
    const p = preset ?? { name: "Custom Indicator", formula: "price", color: "#00d4aa", chartType: "line", coin: "BTC", range: "3M" };
    setPanels(prev => [...prev, { ...p, id: nextId }]);
    setNextId(n => n + 1);
  };
  const updatePanel   = (id, patch) => setPanels(prev => prev.map(p => p.id === id ? { ...p, ...patch } : p));
  const removePanel   = (id) => setPanels(prev => prev.filter(p => p.id !== id));
  const duplicatePanel = (id) => {
    const src = panels.find(p => p.id === id);
    if (src) { setPanels(prev => [...prev, { ...src, id: nextId, name: src.name + " (copy)" }]); setNextId(n => n + 1); }
  };

  return (
    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: T.text0, letterSpacing: "-0.03em", fontFamily: "'DM Mono', monospace" }}>
            Macro <span style={{ color: T.green }}>Studio</span>
          </h2>
          <p style={{ margin: "5px 0 0", fontSize: 12, color: T.text2 }}>Eigene Indikatoren · Formel-Editor · Coin-auswählbar · Line / Area / Bar</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {PRESETS.slice(0, 4).map((p, i) => (
            <button key={i} onClick={() => addPanel({ ...p, coin: "BTC", range: "3M" })}
              style={{ padding: "6px 13px", borderRadius: 7, border: `1px solid ${p.color}66`, background: p.color + "18", color: p.color, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
              + {p.name}
            </button>
          ))}
          <button onClick={() => addPanel()} style={{ padding: "6px 16px", borderRadius: 7, border: `1px solid ${T.green}`, background: T.greenDim, color: T.green, fontSize: 12, fontWeight: 800, cursor: "pointer" }}>
            + Neues Panel
          </button>
        </div>
      </div>

      {/* Reference card */}
      <Card style={{ padding: "14px 18px", background: T.bg1 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: T.text0, marginBottom: 8 }}>📖 Variablen & Beispiele</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
          {[["price",T.green,"Schlusskurs"],["ema21",T.orange,"21-EMA"],["ema50",T.blue,"50-EMA"],["ema200",T.purple,"200-EMA"],["rsi",T.yellow,"RSI(14)"],["Math.*",T.text1,"abs / log / sqrt"]].map(([v,c,d]) => (
            <div key={v} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <code style={{ color: c, background: c + "18", padding: "2px 7px", borderRadius: 4, fontSize: 11, fontFamily: "monospace", flexShrink: 0 }}>{v}</code>
              <span style={{ fontSize: 11, color: T.text2 }}>{d}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Panels */}
      {panels.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 20px", color: T.text2, fontSize: 13 }}>Klicke <b style={{ color: T.green }}>+ Neues Panel</b> oder wähle einen Preset.</div>
      ) : panels.map((panel, idx) => (
        <MacroPanelEditor key={panel.id} idx={idx} panel={panel}
          onChange={patch => updatePanel(panel.id, patch)}
          onRemove={() => removePanel(panel.id)}
          onDuplicate={() => duplicatePanel(panel.id)} />
      ))}

      {panels.length > 0 && (
        <button onClick={() => addPanel()} style={{ padding: "12px", borderRadius: 10, border: `1px dashed ${T.border2}`, background: "transparent", color: T.text2, fontSize: 12, fontWeight: 600, cursor: "pointer", width: "100%" }}>
          + Weiteres Panel hinzufügen
        </button>
      )}
    </div>
  );
}
