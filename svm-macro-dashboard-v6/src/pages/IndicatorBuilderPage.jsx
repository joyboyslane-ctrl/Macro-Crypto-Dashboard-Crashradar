import { useState, useCallback } from "react";
import { ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import T from "@/lib/theme";
import { Card, SectionTitle } from "@/components/ui";
import { FALLBACK_CHART } from "@/lib/indicators";

const BLOCKS = [
  { cat: "Price",  items: ["close", "open", "high", "low"] },
  { cat: "EMA",    items: ["ema21", "ema50", "ema200"] },
  { cat: "Math",   items: ["+", "-", "*", "/", "(", ")", "Math.abs()", "Math.log()"] },
  { cat: "Values", items: ["0.5", "100", "period"] },
];

const TEMPLATES = [
  { label: "Price Momentum", formula: "(close - ema50) / ema50 * 100" },
  { label: "EMA Cross %",    formula: "(ema21 - ema50) / ema50 * 100" },
  { label: "True Range %",   formula: "(high - low) / close * 100" },
  { label: "EMA Spread",     formula: "(ema50 - ema200) / ema200 * 100" },
];

export default function IndicatorBuilderPage() {
  const [name,    setName]    = useState("My Signal");
  const [formula, setFormula] = useState("(ema21 - ema50) / close * 100");
  const [period,  setPeriod]  = useState(14);
  const [color,   setColor]   = useState("#00d4aa");
  const [preview, setPreview] = useState([]);
  const [error,   setError]   = useState(null);
  const [saved,   setSaved]   = useState([
    { name: "EMA Cross Signal",    formula: "(ema21 - ema50) / close * 100",  color: "#3b82f6" },
    { name: "Momentum Oscillator", formula: "(close - ema50) / ema50 * 100",  color: "#f59e0b" },
    { name: "Volatility Index",    formula: "(high - low) / close * 100",      color: "#8b5cf6" },
  ]);

  const runFormula = useCallback(() => {
    try {
      const result = FALLBACK_CHART.map(d => {
        const { close, open, high, low, ema21, ema50, ema200 } = d;
        // eslint-disable-next-line no-new-func
        const val = new Function(
          "close", "open", "high", "low", "ema21", "ema50", "ema200", "period",
          `return ${formula}`
        )(close, open, high, low, ema21, ema50, ema200, period);
        return { ...d, custom: typeof val === "number" && isFinite(val) ? val : null };
      });
      setPreview(result.slice(-60));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [formula, period]);

  const saveIndicator = () => setSaved(p => [...p, { name, formula, color }]);

  return (
    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
      <SectionTitle sub="Build custom technical indicators with formula editor">Indicator Builder</SectionTitle>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 16 }}>
        {/* Left – editor */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 11, color: T.text2, fontWeight: 700, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>Indicator Name</div>
            <input value={name} onChange={e => setName(e.target.value)}
              style={{ width: "100%", background: T.bg3, border: `1px solid ${T.border2}`, borderRadius: 8, padding: "10px 14px", color: T.text0, fontSize: 14, fontWeight: 600, outline: "none", boxSizing: "border-box" }} />

            <div style={{ fontSize: 11, color: T.text2, fontWeight: 700, marginTop: 16, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>Formula Editor</div>
            <div style={{ background: T.bg0, border: `1px solid ${error ? T.red : T.border2}`, borderRadius: 8, padding: 4 }}>
              <textarea value={formula} onChange={e => setFormula(e.target.value)}
                style={{ width: "100%", minHeight: 80, background: "transparent", border: "none", color: T.green, fontSize: 14, fontFamily: "'DM Mono','Courier New',monospace", padding: 10, resize: "vertical", outline: "none", lineHeight: 1.6, boxSizing: "border-box" }} />
            </div>
            {error && <div style={{ fontSize: 11, color: T.red, marginTop: 6, fontFamily: "monospace" }}>⚠ {error}</div>}

            {/* Block inserter */}
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 8, letterSpacing: "0.08em" }}>INSERT BLOCK</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {BLOCKS.map(b => (
                  <div key={b.cat} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 9, color: T.text2, width: 36, fontWeight: 700, textTransform: "uppercase" }}>{b.cat}</span>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {b.items.map(item => (
                        <button key={item} onClick={() => setFormula(f => f + item)}
                          style={{ padding: "3px 8px", background: T.bg3, border: `1px solid ${T.border2}`, borderRadius: 4, color: T.blue, fontSize: 11, fontFamily: "monospace", cursor: "pointer", fontWeight: 600 }}>
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Period + Color */}
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 16 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6, letterSpacing: "0.08em" }}>PERIOD</div>
                <input type="number" value={period} onChange={e => setPeriod(+e.target.value)}
                  style={{ width: "100%", background: T.bg3, border: `1px solid ${T.border2}`, borderRadius: 6, padding: "8px 12px", color: T.text0, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6, letterSpacing: "0.08em" }}>COLOR</div>
                <input type="color" value={color} onChange={e => setColor(e.target.value)}
                  style={{ width: "100%", height: 38, background: T.bg3, border: `1px solid ${T.border2}`, borderRadius: 6, padding: 2, cursor: "pointer", boxSizing: "border-box" }} />
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button onClick={runFormula}    style={{ flex: 2, padding: 11, borderRadius: 8, border: "none", background: T.green, color: "#000", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>▶ RUN PREVIEW</button>
              <button onClick={saveIndicator} style={{ flex: 1, padding: 11, borderRadius: 8, border: `1px solid ${T.border2}`, background: T.bg3, color: T.text1, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>💾 SAVE</button>
            </div>
          </Card>

          {/* Preview Chart */}
          {preview.length > 0 && (
            <Card style={{ padding: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.text0, marginBottom: 12 }}>
                Preview: <span style={{ color }}>{name}</span>
              </div>
              <ResponsiveContainer width="100%" height={160}>
                <ComposedChart data={preview}>
                  <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                  <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={9} />
                  <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={50} />
                  <ReferenceLine y={0} stroke={T.border2} />
                  <Line type="monotone" dataKey="custom" stroke={color} strokeWidth={2} dot={false} name={name} />
                  <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }}
                    formatter={v => [typeof v === "number" ? v.toFixed(4) : v, name]} />
                </ComposedChart>
              </ResponsiveContainer>
            </Card>
          )}
        </div>

        {/* Right – saved + templates */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: T.text0, marginBottom: 14 }}>Saved Indicators</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {saved.map((ind, i) => (
                <div key={i}
                  onClick={() => { setName(ind.name); setFormula(ind.formula); setColor(ind.color); }}
                  style={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, padding: "12px 14px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: ind.color }}>{ind.name}</div>
                    <div style={{ fontSize: 10, color: T.text2, fontFamily: "monospace", marginTop: 3, maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ind.formula}</div>
                  </div>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: ind.color, flexShrink: 0 }} />
                </div>
              ))}
            </div>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: T.text0, marginBottom: 14 }}>Quick Templates</div>
            {TEMPLATES.map((t, i) => (
              <button key={i}
                onClick={() => { setFormula(t.formula); setName(t.label); }}
                style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 12px", background: "transparent", border: `1px solid ${T.border}`, borderRadius: 7, color: T.text1, fontSize: 12, cursor: "pointer", marginBottom: 6, fontFamily: "monospace", transition: "border-color .15s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = T.green}
                onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                <span style={{ color: T.text2, display: "block", fontSize: 10, marginBottom: 2, fontFamily: "sans-serif", fontWeight: 700 }}>{t.label}</span>
                {t.formula}
              </button>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
