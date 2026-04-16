// ─── GLOBAL MACRO CRASH RADAR ────────────────────────────────────────────────
// Ray Dalio-style macro stress dashboard mit echten FRED-Daten.
// Datenquellen: FRED API (VIX, Yield Curve, Credit Spreads, M2, Fed Balance Sheet,
//               RRP, TGA, Financial Stress Index) + S&P 500
//
// Einrichtung (einmalig):
//   1. Kostenlosen FRED API Key holen: https://fred.stlouisfed.org/docs/api/api_key.html
//   2. Datei  svm-macro-dashboard-v2/.env.local  erstellen:
//        NEXT_PUBLIC_FRED_API_KEY=dein_key_hier
//   3. npm run dev  → automatisch echte Daten
//
// Fallback: Wenn kein Key gesetzt ist, werden Mock-Daten verwendet.

import { useState, useEffect, useRef } from "react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import T from "@/lib/theme";
import { fmt } from "@/lib/format";
import useFREDData from "@/hooks/useFREDData";

// generateMacroData() wurde durch useFREDData() Hook ersetzt (siehe unten).
// Mock-Fallback liegt in src/lib/macroMock.js

// ── Colour helpers ─────────────────────────────────────────────────────────────
function scoreColor(s) {
  return s >= 75 ? "#ff2244" : s >= 55 ? T.orange : s >= 35 ? T.yellow : T.green;
}
function crashColor(s) {
  return s >= 80 ? "#ff0033" : s >= 60 ? "#ff4466" : s >= 40 ? T.orange : s >= 20 ? T.yellow : T.green;
}
function warningColor(w) {
  return w === "High Risk" ? "#ff0033" : w === "Warning" ? T.red : w === "Watch" ? T.orange : T.green;
}
function btcSignalColor(s) {
  return s === "Bullish" ? T.green : s === "Bearish" ? T.red : T.yellow;
}
function cycleColor(c) {
  return c === "Goldilocks" ? T.green : c === "Reflation" ? T.orange : c === "Stagflation" ? T.red : T.purple;
}
function liqColor(t) {
  return t === "Expanding" ? T.green : t === "Contracting" ? T.red : T.yellow;
}

// ── Reusable components ────────────────────────────────────────────────────────
function Card({ children, style = {} }) {
  return <div style={{ background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 12, ...style }}>{children}</div>;
}

function StatCard({ label, value, sub, color, glow }) {
  return (
    <Card style={{ padding: "16px 20px", border: `1px solid ${color}44`, background: glow ? color + "10" : T.bg2 }}>
      <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.08em", marginBottom: 6, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 900, color, fontFamily: "monospace", marginBottom: sub ? 4 : 0 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: T.text2 }}>{sub}</div>}
    </Card>
  );
}

// Crash score gauge (SVG arc)
function CrashGauge({ score }) {
  const col  = crashColor(score);
  const arc  = (score / 100) * 220;   // 220° sweep
  const r    = 68;
  const cx   = 90, cy = 90;
  const startAngle = -200;            // degrees, counter-clockwise from right
  const polarToCart = (deg, radius) => {
    const rad = (deg * Math.PI) / 180;
    return [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)];
  };
  const describeArc = (startDeg, sweepDeg) => {
    const [sx, sy] = polarToCart(startDeg, r);
    const [ex, ey] = polarToCart(startDeg + sweepDeg, r);
    const large = sweepDeg > 180 ? 1 : 0;
    return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
  };

  const label = score >= 80 ? "CRASH LIKELY" : score >= 60 ? "RISK-OFF" : score >= 40 ? "CORRECTION" : score >= 20 ? "ELEVATED" : "NORMAL";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <svg width={180} height={120} viewBox="0 0 180 120">
        {/* Background track */}
        <path d={describeArc(startAngle, 220)} fill="none" stroke={T.border2} strokeWidth={14} strokeLinecap="round" />
        {/* Score arc */}
        {score > 0 && (
          <path d={describeArc(startAngle, arc)} fill="none" stroke={col} strokeWidth={14} strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${col})` }} />
        )}
        {/* Score value */}
        <text x={90} y={76} textAnchor="middle" fill={col} fontSize={28} fontWeight={900} fontFamily="monospace">{score}</text>
        <text x={90} y={96} textAnchor="middle" fill={T.text2} fontSize={9} fontWeight={700} letterSpacing={1}>{label}</text>
        {/* Tick marks */}
        {[0, 20, 40, 60, 80, 100].map(v => {
          const [tx, ty] = polarToCart(startAngle + (v / 100) * 220, r + 14);
          return <text key={v} x={tx} y={ty} textAnchor="middle" fill={T.text2} fontSize={7}>{v}</text>;
        })}
      </svg>
    </div>
  );
}

// Horizontal bar indicator
function IndicatorBar({ label, score, description }) {
  const col  = scoreColor(score);
  const pct  = Math.min(100, Math.max(0, score));
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: T.text1 }}>{label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 11, fontFamily: "monospace", color: col, fontWeight: 700 }}>{Math.round(pct)}</span>
          <span style={{ fontSize: 9, color: col, background: col + "22", padding: "1px 6px", borderRadius: 3, fontWeight: 700 }}>
            {pct >= 75 ? "CRITICAL" : pct >= 55 ? "HIGH" : pct >= 35 ? "WATCH" : "NORMAL"}
          </span>
        </div>
      </div>
      <div style={{ height: 6, background: T.border, borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: pct + "%", height: "100%", background: `linear-gradient(to right, ${T.green}, ${col})`, borderRadius: 3, transition: "width 0.8s ease" }} />
      </div>
      {description && <div style={{ fontSize: 9, color: T.text2, marginTop: 2 }}>{description}</div>}
    </div>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────────────────────
export default function CrashRadarPage() {
  const [activeTab, setActiveTab] = useState("overview");

  // ── FRED Live Data (mit Mock-Fallback) ──────────────────────────────────────
  const { data, loading, error, isMock, lastUpdated, refresh } = useFREDData();

  if (loading || !data) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400, color: T.text2, fontSize: 14, flexDirection: "column", gap: 16 }}>
      <div style={{ width: 48, height: 48, border: `3px solid ${T.border2}`, borderTopColor: T.orange, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <span>⚡ Lade FRED Macro-Daten…</span>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );

  const {
    last, history, radarData,
    vixScore, creditScore, yieldScore, liqScore, bankingScore, qeScore,
    globalNetLiq, liqTrend, liqRegime,
    macroCycle, inflation, growth,
    crashScore,
    warnings, earlyWarning,
    btcSignal,
  } = data;

  const earlyCol  = warningColor(earlyWarning);
  const btcCol    = btcSignalColor(btcSignal);
  const cycleCol  = cycleColor(macroCycle);
  const liqCol    = liqColor(liqTrend);

  // Sub-tabs
  const TABS = ["overview", "liquidity", "cycle & btc", "history"];

  return (
    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>

      {/* ── Page Header ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: T.text0, letterSpacing: "-0.03em", fontFamily: "monospace" }}>
            🌍 Global Macro <span style={{ color: crashColor(crashScore) }}>Crash Radar</span>
          </h2>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4, flexWrap: "wrap" }}>
            <p style={{ margin: 0, fontSize: 12, color: T.text2 }}>
              Ray Dalio-inspirierter Makro-Stress-Monitor · {lastUpdated}
            </p>
            {/* Live / Mock Badge */}
            <span style={{
              fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 4,
              color:       isMock ? T.orange : T.green,
              background:  isMock ? T.orangeDim : T.greenDim,
              border:     `1px solid ${isMock ? T.orange : T.green}44`,
            }}>
              {isMock ? "⚠ MOCK DATEN" : "● FRED LIVE"}
            </span>
            {isMock && (
              <span style={{ fontSize: 10, color: T.text2 }}>
                → <code style={{ color: T.green }}>.env.local</code>: NEXT_PUBLIC_FRED_API_KEY=dein_key
              </span>
            )}
            {error && (
              <span style={{ fontSize: 10, color: T.orange }}>⚠ {error}</span>
            )}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {/* Sub-tab switcher */}
          {TABS.map(t => (
            <button key={t} onClick={() => setActiveTab(t)} style={{
              padding: "6px 14px", borderRadius: 7, border: `1px solid ${activeTab === t ? T.orange : T.border}`,
              background: activeTab === t ? T.orangeDim : "transparent",
              color: activeTab === t ? T.orange : T.text2,
              fontSize: 11, fontWeight: 700, cursor: "pointer", textTransform: "capitalize",
            }}>{t}</button>
          ))}
          <button onClick={refresh} style={{ padding: "6px 14px", borderRadius: 7, border: `1px solid ${T.green}`, background: T.greenDim, color: T.green, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* ════ TAB: OVERVIEW ════ */}
      {activeTab === "overview" && (<>

        {/* Top KPI strip */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10 }}>
          <StatCard label="Crash Score"    value={crashScore + "%"}                    color={crashColor(crashScore)}  glow />
          <StatCard label="Early Warning"  value={earlyWarning}                        color={earlyCol}                glow />
          <StatCard label="BTC Signal"     value={btcSignal}                           color={btcCol} />
          <StatCard label="Macro Cycle"    value={macroCycle}                          color={cycleCol} sub={`Growth: ${growth}  Inflation: ${inflation}`} />
          <StatCard label="Liq. Regime"    value={liqRegime}                           color={liqCol} sub={liqTrend + " liquidity"} />
          <StatCard label="Market Regime"  value={crashScore > 55 ? "Risk-Off" : "Risk-On"} color={crashScore > 55 ? T.red : T.green} />
        </div>

        {/* Main grid: Radar + Gauge + Warnings */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 220px 1fr", gap: 16 }}>

          {/* Radar Chart */}
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 4 }}>Macro Stress Radar</div>
            <div style={{ fontSize: 11, color: T.text2, marginBottom: 14 }}>0 = normal · 100 = extreme stress. Outer = higher risk.</div>
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={radarData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                <PolarGrid stroke={T.border2} />
                <PolarAngleAxis dataKey="axis" tick={{ fill: T.text2, fontSize: 11, fontWeight: 700 }} />
                <Radar name="Stress" dataKey="score" stroke={crashColor(crashScore)} fill={crashColor(crashScore)} fillOpacity={0.25} strokeWidth={2} />
                <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }}
                  formatter={v => [Math.round(v), "Stress Score"]} />
              </RadarChart>
            </ResponsiveContainer>
          </Card>

          {/* Crash Gauge */}
          <Card style={{ padding: 20, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: T.text0, textAlign: "center" }}>Crash Probability</div>
            <CrashGauge score={crashScore} />
            <div style={{ width: "100%", fontSize: 11, color: T.text2, lineHeight: 1.6 }}>
              {[["0–20", T.green, "Normal"], ["20–40", T.yellow, "Elevated"], ["40–60", T.orange, "Correction"], ["60–80", T.red, "Risk-Off"], ["80–100", "#ff0033", "Crash likely"]].map(([r, c, l]) => (
                <div key={r} style={{ display: "flex", justifyContent: "space-between", padding: "2px 0", borderBottom: `1px solid ${T.border}` }}>
                  <span style={{ color: c, fontFamily: "monospace", fontWeight: 700, fontSize: 10 }}>{r}%</span>
                  <span style={{ color: T.text1, fontSize: 10 }}>{l}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Indicator Bars */}
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 16 }}>Einzel-Indikatoren</div>
            <IndicatorBar label={`VIX: ${last.vix.toFixed(1)}`}               score={vixScore}     description="CBOE Volatilitätsindex → Panik-Messer" />
            <IndicatorBar label={`Credit Spread: ${last.creditSpread.toFixed(2)}%`} score={creditScore} description="High-Yield Spread → Kreditrisiko" />
            <IndicatorBar label={`Yield Curve: ${last.yieldSpread.toFixed(2)}%`}    score={yieldScore}  description="10Y – 2Y Treasury Spread (invertiert = hohes Risiko)" />
            <IndicatorBar label={`Financial Stress: ${last.financialStress.toFixed(2)}`} score={bankingScore} description="St. Louis Fed STLFSI → Banking-Stress" />
            <IndicatorBar label={`M2 Growth: ${last.m2Growth.toFixed(1)}%`}         score={qeScore}     description="Geldmengenwachstum M2 → Liquiditätsdruck" />
            <IndicatorBar label="Global Liquidity"                              score={liqScore}     description="Fed+ECB+BOJ+PBOC netto Bilanz → Liquiditätsdruck" />
          </Card>
        </div>

        {/* Early Warning System */}
        <Card style={{ padding: 20, border: `1px solid ${earlyCol}44`, background: earlyCol + "08" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <div style={{ width: 12, height: 12, borderRadius: "50%", background: earlyCol, boxShadow: `0 0 10px ${earlyCol}` }} />
            <span style={{ fontSize: 15, fontWeight: 900, color: earlyCol }}>Early Warning System: {earlyWarning}</span>
            <span style={{ fontSize: 11, color: T.text2, marginLeft: 8 }}>2008/2020-Crash-Muster Erkennung</span>
          </div>
          {warnings.length === 0 ? (
            <div style={{ fontSize: 12, color: T.green }}>✓ Keine aktiven Warnsignale erkannt</div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {warnings.map((w, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, background: T.redDim, border: `1px solid ${T.red}44`, borderRadius: 8, padding: "6px 12px" }}>
                  <span style={{ color: T.red, fontSize: 12 }}>⚠</span>
                  <span style={{ fontSize: 12, color: T.red, fontWeight: 700 }}>{w}</span>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
            {[
              ["Liquidity Tightening", liqTrend === "Contracting"],
              ["Rising Credit Spreads", last.creditSpread > 5.5],
              ["Yield Curve Inversion", last.yieldSpread < -0.2],
              ["Volatility Spike", last.vix > 28],
              ["Banking Stress", last.financialStress > 0.9],
            ].map(([label, active]) => (
              <div key={label} style={{ background: active ? T.redDim : T.greenDim, border: `1px solid ${active ? T.red : T.green}44`, borderRadius: 8, padding: "10px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 18, marginBottom: 4 }}>{active ? "🔴" : "🟢"}</div>
                <div style={{ fontSize: 10, color: active ? T.red : T.green, fontWeight: 700, lineHeight: 1.3 }}>{label}</div>
              </div>
            ))}
          </div>
        </Card>

      {/* ════ LEGENDE / HOW TO READ ════ */}
        <Card style={{ padding: 24, border: `1px solid ${T.border2}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
            <span style={{ fontSize: 18 }}>📖</span>
            <span style={{ fontSize: 15, fontWeight: 900, color: T.text0 }}>Legende – So liest du den Crash Radar</span>
          </div>

          {/* ── Radar Spider Chart ── */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: T.orange, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <span>🕸️</span> Macro Stress Radar (Spider Chart)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {[
                ["VIX", T.orange, "CBOE Volatilitätsindex", "< 15 = ruhig · 15–25 = erhöht · 25–35 = Stress · > 35 = Panik", "Misst Angst am Aktienmarkt. Steigt VIX über 30 während Märkte fallen = klassisches Crash-Signal."],
                ["Banking", T.purple, "Financial Stress Index (STLFSI)", "< 0 = stabil · 0–1 = leicht erhöht · > 1 = Bankenstress · > 2 = Krise", "St. Louis Fed Index. Erfasst Spread-Ausweitungen, Kreditrisiko und Bankensystemdruck. 2008 = über 5."],
                ["Liquidity", T.blue, "Global Net Liquidity", "Steigend = Risk-On · Fallend = Risk-Off · Formel: Fed+ECB+BOJ+PBOC – RRP – TGA", "Wichtigster BTC-Treiber. Steigt die Netto-Liquidität → steigen Risikoanlagen. Fällt sie → korrigieren BTC und Aktien."],
                ["Yield Crv.", T.green, "10Y – 2Y Treasury Spread", "> 0% = normal · 0 bis –0.5% = Warnung · < –0.5% = invertiert = Rezessionssignal", "Invertierte Yield Curve (kurzfristige Zinsen höher als langfristige) hat jede US-Rezession der letzten 50 Jahre vorhergesagt."],
                ["Credit Sprd", T.red, "High Yield OAS Spread (BAMLH0A0HYM2)", "< 4% = normal · 4–6% = erhöht · 6–8% = Stress · > 8% = Krise (2008: 20%)", "Risikoprämie für Hochzinsanleihen. Weitet sich der Spread aus, fliehen Investoren aus risikoreichen Assets → schlechtes Zeichen für BTC."],
                ["QE/QT", T.yellow, "M2 Geldmengenwachstum (YoY)", "> 6% = expansiv (QE) · 2–6% = neutral · < 2% = kontraktiv (QT) · < 0% = deflationär", "Misst ob die Notenbanken Geld drucken (QE) oder entziehen (QT). QE → mehr Liquidität → Risk-On. QT → weniger Liquidität → Risk-Off."],
              ].map(([name, col, source, levels, explain]) => (
                <div key={name} style={{ background: T.bg3, borderRadius: 10, padding: "14px 16px", border: `1px solid ${col}33` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: col, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, fontWeight: 800, color: col }}>{name}</span>
                  </div>
                  <div style={{ fontSize: 10, color: T.text2, marginBottom: 6 }}>📡 {source}</div>
                  <div style={{ fontSize: 10, color: T.text1, background: col + "11", padding: "4px 8px", borderRadius: 5, marginBottom: 6, lineHeight: 1.5 }}>
                    <b style={{ color: col }}>Levels:</b> {levels}
                  </div>
                  <div style={{ fontSize: 10, color: T.text2, lineHeight: 1.5 }}>{explain}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Crash Score ── */}
          <div style={{ marginBottom: 20, padding: "16px 18px", background: T.bg3, borderRadius: 10, border: `1px solid ${T.border2}` }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: T.red, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <span>🎯</span> Crash Score (0–100%)
            </div>
            <div style={{ fontSize: 11, color: T.text2, marginBottom: 10, lineHeight: 1.6 }}>
              Gewichteter Composite-Score aus allen 5 Stressindikatoren. <b style={{ color: T.text0 }}>Gewichtung:</b> VIX 28% · Credit Spreads 22% · Yield Curve 20% · Liquidity 18% · Banking Stress 12%
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[
                ["0–20%",  T.green,  "NORMAL",    "Märkte ruhig, keine systemischen Risiken. Risk-On Umfeld."],
                ["20–40%", T.yellow, "ELEVATED",  "Leicht erhöhte Volatilität. Vorsicht bei übergroßen Positionen."],
                ["40–60%", T.orange, "CORRECTION","Correction wahrscheinlich. Hedges aufbauen, Positionen reduzieren."],
                ["60–80%", T.red,    "RISK-OFF",  "Starke Korrektur oder Crash möglich. Defensive Positionierung."],
                ["80–100%","#ff0033","CRASH",     "Systemisches Risikoszenario. Historisch: 2008, 2020 März."],
              ].map(([range, col, label, desc]) => (
                <div key={range} style={{ flex: 1, minWidth: 140, background: col + "15", border: `1px solid ${col}44`, borderRadius: 8, padding: "10px 12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontFamily: "monospace", fontWeight: 800, color: col }}>{range}</span>
                    <span style={{ fontSize: 9, color: col, fontWeight: 800, background: col + "22", padding: "1px 6px", borderRadius: 3 }}>{label}</span>
                  </div>
                  <div style={{ fontSize: 9, color: T.text2, lineHeight: 1.5 }}>{desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Macro Cycle + BTC Signal ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
            <div style={{ background: T.bg3, borderRadius: 10, padding: "16px 18px", border: `1px solid ${T.border2}` }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: T.blue, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                <span>🔄</span> Macro Cycle – 4 Phasen
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {[
                  ["🟢 Goldilocks", T.green,  "Hohes Wachstum + niedrige Inflation", "Beste Phase für Aktien & BTC. Fed ist entspannt, Wirtschaft wächst ohne Überhitzung."],
                  ["🟠 Reflation",  T.orange, "Hohes Wachstum + hohe Inflation",    "Gut für Rohstoffe & Gold. Aktien OK aber Fed erhöht Zinsen → Druck auf Bewertungen."],
                  ["🟣 Deflation",  T.purple, "Niedriges Wachstum + niedrige Inflation", "Bonds outperformen. Fed senkt Zinsen. Vorsicht bei Risikoanlagen."],
                  ["🔴 Stagflation",T.red,    "Niedriges Wachstum + hohe Inflation","Schlimmste Phase. Aktien & BTC unter Druck. Gold als Schutz. Historisch: 1970er."],
                ].map(([phase, col, short, detail]) => (
                  <div key={phase} style={{ background: col + "10", border: `1px solid ${col}33`, borderRadius: 7, padding: "10px 10px" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: col, marginBottom: 3 }}>{phase}</div>
                    <div style={{ fontSize: 9, color: T.text1, fontWeight: 600, marginBottom: 4 }}>{short}</div>
                    <div style={{ fontSize: 9, color: T.text2, lineHeight: 1.5 }}>{detail}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ background: T.bg3, borderRadius: 10, padding: "16px 18px", border: `1px solid ${T.border2}` }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#f7931a", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                <span>₿</span> BTC Macro Signal
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[
                  ["🟢 Bullish",  T.green,  "Liquidität steigt + Crash Score < 45 + Goldilocks/Reflation", "BTC historisch outperformend wenn globale Liquidität zunimmt. Beste Kaufsignale bei niedrigem Crash Score + expandierender Geldmenge."],
                  ["🟡 Sideways", T.yellow, "Gemischte Signale · Neutrales Liquiditätsumfeld",             "Abwarten. Kein klarer Trend. Range-Trading oder kleine Positionen sinnvoll."],
                  ["🔴 Bearish",  T.red,    "Liquidität fällt ODER Crash Score > 65",                     "Risikoreduktion empfohlen. Historisch verliert BTC 50–80% wenn Liquidität stark kontrahiert (2022: –75%)."],
                ].map(([sig, col, trigger, detail]) => (
                  <div key={sig} style={{ background: col + "10", border: `1px solid ${col}33`, borderRadius: 7, padding: "10px 12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: col }}>{sig}</span>
                    </div>
                    <div style={{ fontSize: 9, color: col, background: col + "15", padding: "2px 6px", borderRadius: 3, marginBottom: 5, fontFamily: "monospace" }}>Trigger: {trigger}</div>
                    <div style={{ fontSize: 9, color: T.text2, lineHeight: 1.5 }}>{detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Early Warning ── */}
          <div style={{ background: T.bg3, borderRadius: 10, padding: "16px 18px", border: `1px solid ${T.border2}` }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: T.red, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <span>⚠️</span> Early Warning System – 2008/2020 Muster
            </div>
            <div style={{ fontSize: 11, color: T.text2, marginBottom: 12, lineHeight: 1.6 }}>
              Das System erkennt klassische Crash-Vorboten. Werden <b style={{ color: T.text0 }}>2+ Signale</b> gleichzeitig ausgelöst → Watch.
              <b style={{ color: T.orange }}> 3+ Signale</b> → Warning. <b style={{ color: T.red }}> 4+ Signale</b> → High Risk.
              In 2008 feuerten alle 5 gleichzeitig.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
              {[
                ["💧 Liquidity Tightening", "RRP sinkt, Fed schrumpft Bilanz", "Löst aus wenn: Net Liq fällt >$150Mrd in 4 Wochen", T.blue],
                ["📈 Rising Credit Spreads", "HY Spread > 5.5%", "Investoren fordern mehr Risikoprämie → Stress im Kreditmarkt", T.red],
                ["📉 Yield Curve Inversion", "10Y–2Y < –0.2%", "Klassischer Rezessionsindikator. Hat jede US-Rezession vorhergesagt.", T.orange],
                ["⚡ Volatility Spike", "VIX > 28", "Panikindikator. Überschreitet VIX 30 → Kapitulation nahe, aber auch Kaufchance.", T.yellow],
                ["🏦 Banking Stress", "STLFSI > 0.9", "Stress im Bankensystem. 2008 überstieg er 5. Schon >1 = Warnstufe.", T.purple],
              ].map(([name, trigger, detail, col]) => (
                <div key={name} style={{ background: col + "10", border: `1px solid ${col}33`, borderRadius: 8, padding: "10px 10px" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: col, marginBottom: 4, lineHeight: 1.3 }}>{name}</div>
                  <div style={{ fontSize: 9, color: T.text1, background: col + "20", padding: "2px 6px", borderRadius: 3, marginBottom: 5, fontFamily: "monospace", lineHeight: 1.4 }}>{trigger}</div>
                  <div style={{ fontSize: 9, color: T.text2, lineHeight: 1.5 }}>{detail}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>

      </>)}

      {/* ════ TAB: LIQUIDITY ════ */}
      {activeTab === "liquidity" && (<>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
          {[
            ["Fed Balance Sheet", last.fedBalance.toFixed(2) + "T", T.blue],
            ["ECB Balance Sheet", "4.80T", T.orange],
            ["BOJ Balance Sheet", "5.20T", T.purple],
            ["PBOC Balance Sheet", "6.10T", T.yellow],
            ["Reverse Repo (RRP)", last.rrp.toFixed(2) + "T", T.red],
            ["Treasury Gen. Acct.", last.tga.toFixed(2) + "T", T.red],
            ["Net Global Liquidity", globalNetLiq.toFixed(2) + "T", liqCol],
            ["Liquidity Trend", liqTrend, liqCol],
          ].map(([l, v, c]) => (
            <StatCard key={l} label={l} value={"$" + v} color={c} />
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>
              Global Net Liquidity Trend
              <span style={{ marginLeft: 12, fontSize: 12, color: liqCol, fontWeight: 700 }}>
                {liqTrend === "Expanding" ? "▲ Expanding → Risk-On" : liqTrend === "Contracting" ? "▼ Contracting → Risk-Off" : "→ Neutral"}
              </span>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="liqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={T.blue} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={T.blue} stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
                <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={42} tickFormatter={v => v.toFixed(1) + "T"} />
                <Area type="monotone" dataKey="fedBalance" stroke={T.blue} strokeWidth={2} fill="url(#liqGrad)" name="Fed Balance" />
                <Line type="monotone" dataKey="m2Growth"   stroke={T.green}  strokeWidth={1.5} dot={false} name="M2 Growth %" />
                <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>Liquidity Regime</div>
            <div style={{ textAlign: "center", padding: "30px 0" }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>{liqTrend === "Expanding" ? "🟢" : liqTrend === "Contracting" ? "🔴" : "🟡"}</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: liqCol, fontFamily: "monospace" }}>{liqTrend}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: T.text1, marginTop: 8 }}>→ {liqRegime}</div>
            </div>
            <div style={{ fontSize: 11, color: T.text2, lineHeight: 1.7, padding: "12px 14px", background: T.bg3, borderRadius: 8 }}>
              <b style={{ color: T.text0 }}>Formula:</b> Net Liq = Fed + ECB + BOJ + PBOC – RRP – TGA<br />
              <b style={{ color: liqCol }}>Current: ${globalNetLiq.toFixed(2)}T</b><br />
              Expanding → Risk-On (BTC ↑, Equities ↑)<br />
              Contracting → Risk-Off (BTC ↓, Cash ↑)
            </div>
          </Card>
        </div>

        {/* RRP + TGA chart */}
        <Card style={{ padding: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>
            Reverse Repo (RRP) & Treasury General Account (TGA)
            <span style={{ fontSize: 11, color: T.text2, marginLeft: 10, fontWeight: 400 }}>Beide drainieren Liquidität aus dem System</span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
              <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={42} tickFormatter={v => v.toFixed(2) + "T"} />
              <Line type="monotone" dataKey="rrp" stroke={T.red}    strokeWidth={2} dot={false} name="RRP" />
              <Line type="monotone" dataKey="tga" stroke={T.orange} strokeWidth={2} dot={false} name="TGA" />
              <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </>)}

      {/* ════ TAB: CYCLE & BTC ════ */}
      {activeTab === "cycle & btc" && (<>
        {/* Macro Cycle Quadrant */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Card style={{ padding: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 18 }}>Macro Cycle Quadrant</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, position: "relative" }}>
              {[
                ["Goldilocks",  "HIGH GROWTH\nLOW INFLATION",  "↑ Equities ↑ BTC", T.green,  growth === "High" && inflation === "Low"],
                ["Reflation",   "HIGH GROWTH\nHIGH INFLATION", "↑ Gold ↑ Commodities", T.orange, growth === "High" && inflation === "High"],
                ["Deflation",   "LOW GROWTH\nLOW INFLATION",   "↑ Bonds ↑ Cash", T.purple, growth === "Low" && inflation === "Low"],
                ["Stagflation", "LOW GROWTH\nHIGH INFLATION",  "↑ Gold ↓ Equities", T.red,    growth === "Low" && inflation === "High"],
              ].map(([name, desc, signal, col, active]) => (
                <div key={name} style={{
                  border: `2px solid ${active ? col : T.border}`,
                  background: active ? col + "18" : T.bg3,
                  borderRadius: 10, padding: "16px 14px", textAlign: "center",
                  boxShadow: active ? `0 0 20px ${col}22` : "none",
                }}>
                  <div style={{ fontSize: 14, fontWeight: 900, color: active ? col : T.text2, marginBottom: 6 }}>{name}</div>
                  <div style={{ fontSize: 9, color: T.text2, lineHeight: 1.5, marginBottom: 6, whiteSpace: "pre-line" }}>{desc}</div>
                  <div style={{ fontSize: 10, color: active ? col : T.text2, fontWeight: 700 }}>{signal}</div>
                  {active && <div style={{ marginTop: 8, fontSize: 11, color: col, fontWeight: 800 }}>◀ AKTIV</div>}
                </div>
              ))}
            </div>
            {/* Axis labels */}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 10, color: T.text2 }}>
              <span>↓ Low Inflation</span>
              <span>High Inflation ↑</span>
            </div>
          </Card>

          {/* BTC Macro Signal */}
          <Card style={{ padding: 24, border: `1px solid ${btcCol}44`, background: btcCol + "08" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 18 }}>BTC Macro Signal</div>
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <div style={{ fontSize: 52, marginBottom: 12 }}>
                {btcSignal === "Bullish" ? "₿🟢" : btcSignal === "Bearish" ? "₿🔴" : "₿🟡"}
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: btcCol, fontFamily: "monospace" }}>{btcSignal}</div>
              <div style={{ fontSize: 13, color: T.text2, marginTop: 8, lineHeight: 1.6, maxWidth: 280, margin: "12px auto 0" }}>
                {btcSignal === "Bullish" ? "Liquidität steigt + niedriger Crash-Score → günstig für BTC"
                  : btcSignal === "Bearish" ? "Liquiditätskontraktion oder hoher Crash-Score → Risiko für BTC"
                  : "Gemischte Signale → Seitwärtsbewegung wahrscheinlich"}
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 16 }}>
              {[["Crash Score", crashScore + "%", crashColor(crashScore)], ["Liq. Trend", liqTrend, liqCol], ["Macro Cycle", macroCycle, cycleCol]].map(([l, v, c]) => (
                <div key={l} style={{ background: T.bg3, borderRadius: 8, padding: "10px", textAlign: "center" }}>
                  <div style={{ fontSize: 9, color: T.text2, marginBottom: 4, fontWeight: 700 }}>{l}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: c }}>{v}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Historical crash score */}
        <Card style={{ padding: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>
            Historische Stress-Indikatoren (52 Wochen)
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
              <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={36} />
              <ReferenceLine y={30} stroke={T.red} strokeDasharray="4 3" strokeWidth={1} label={{ value: "Stress Level", fill: T.red, fontSize: 9, position: "right" }} />
              <Line type="monotone" dataKey="vix"          stroke={T.orange} strokeWidth={1.5} dot={false} name="VIX" />
              <Line type="monotone" dataKey="creditSpread" stroke={T.red}    strokeWidth={1.5} dot={false} name="Credit Spread" />
              <Line type="monotone" dataKey="financialStress" stroke={T.purple} strokeWidth={1.5} dot={false} name="Financial Stress" />
              <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </>)}

      {/* ════ TAB: HISTORY ════ */}
      {activeTab === "history" && (<>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>VIX – Volatilitätsindex (52W)</div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={history}>
                <defs><linearGradient id="vixG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.orange} stopOpacity={0.4}/><stop offset="100%" stopColor={T.orange} stopOpacity={0.02}/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
                <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={30} />
                <ReferenceLine y={20} stroke={T.yellow} strokeDasharray="4 3" label={{ value: "20 (Watch)", fill: T.yellow, fontSize: 8 }} />
                <ReferenceLine y={30} stroke={T.red}    strokeDasharray="4 3" label={{ value: "30 (Panic)", fill: T.red, fontSize: 8 }} />
                <Area type="monotone" dataKey="vix" stroke={T.orange} strokeWidth={2} fill="url(#vixG)" dot={false} />
                <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>Yield Curve 10Y–2Y (52W)</div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="ycG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={T.blue} stopOpacity={0.4}/>
                    <stop offset="100%" stopColor={T.blue} stopOpacity={0.02}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
                <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={36} tickFormatter={v => v.toFixed(1) + "%"} />
                <ReferenceLine y={0} stroke={T.red} strokeDasharray="4 3" strokeWidth={1.5} label={{ value: "Inversion", fill: T.red, fontSize: 9, position: "right" }} />
                <Area type="monotone" dataKey="yieldSpread" stroke={T.blue} strokeWidth={2} fill="url(#ycG)" dot={false} />
                <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} formatter={v => [v.toFixed(3) + "%", "10Y–2Y"]} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>Credit Spreads – High Yield (52W)</div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={history}>
                <defs><linearGradient id="csG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.red} stopOpacity={0.4}/><stop offset="100%" stopColor={T.red} stopOpacity={0.02}/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
                <YAxis tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} width={30} tickFormatter={v => v.toFixed(1) + "%"} />
                <ReferenceLine y={5} stroke={T.orange} strokeDasharray="4 3" label={{ value: "5% (Stress)", fill: T.orange, fontSize: 8 }} />
                <ReferenceLine y={7} stroke={T.red}    strokeDasharray="4 3" label={{ value: "7% (Crisis)", fill: T.red, fontSize: 8 }} />
                <Area type="monotone" dataKey="creditSpread" stroke={T.red} strokeWidth={2} fill="url(#csG)" dot={false} />
                <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }} formatter={v => [v.toFixed(2) + "%", "HY Spread"]} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.text0, marginBottom: 14 }}>BTC vs. S&P 500 (52W)</div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                <XAxis dataKey="date" tick={{ fill: T.text2, fontSize: 9 }} axisLine={false} tickLine={false} interval={8} />
                <YAxis yAxisId="btc" orientation="right" tick={{ fill: "#f7931a", fontSize: 9 }} axisLine={false} tickLine={false} width={55} tickFormatter={v => "$" + (v/1000).toFixed(0) + "K"} />
                <YAxis yAxisId="sp"  orientation="left"  tick={{ fill: T.blue,    fontSize: 9 }} axisLine={false} tickLine={false} width={42} tickFormatter={v => (v/1000).toFixed(1) + "K"} />
                <Line yAxisId="sp"  type="monotone" dataKey="sp500" stroke={T.blue}    strokeWidth={1.5} dot={false} name="S&P 500" />
                <Line yAxisId="btc" type="monotone" dataKey="btc"   stroke="#f7931a"   strokeWidth={1.5} dot={false} name="BTC"     />
                <Tooltip contentStyle={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 }}
                  formatter={(v, n) => [n === "BTC" ? "$" + fmt(v, 0) : "$" + fmt(v, 0), n]} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* Data source note */}
        <Card style={{ padding: 16, background: T.bg1 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: T.text0, marginBottom: 8 }}>📋 Datenquellen & Update-Zeitplan</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {[
              ["VIX", "CBOE / Yahoo Finance", "Täglich", T.orange],
              ["Yield Curve", "US Treasury / FRED", "Täglich", T.blue],
              ["Credit Spreads", "ICE BofA / FRED (BAMLH0A0HYM2)", "Täglich", T.red],
              ["Fed Balance Sheet", "Federal Reserve H.4.1", "Wöchentlich", T.purple],
              ["M2 Money Supply", "FRED (M2SL)", "Wöchentlich", T.green],
              ["Financial Stress", "St. Louis Fed (STLFSI4)", "Wöchentlich", T.yellow],
              ["ECB / BOJ / PBOC", "ECB / BOJ / PBoC Websites", "Monatlich", T.text1],
              ["BTC Price", "Binance WS (live)", "Live", "#f7931a"],
              ["S&P 500", "Yahoo Finance / Alpha Vantage", "Täglich", T.blue],
            ].map(([name, src, freq, col]) => (
              <div key={name} style={{ background: T.bg3, borderRadius: 8, padding: "10px 12px" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: col }}>{name}</div>
                <div style={{ fontSize: 10, color: T.text2, marginTop: 2 }}>{src}</div>
                <div style={{ fontSize: 9, color: T.text2, marginTop: 1 }}>🔄 {freq}</div>
              </div>
            ))}
          </div>
        </Card>
      </>)}
    </div>
  );
}
