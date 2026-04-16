import { useState, useEffect, useRef, useCallback } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, ComposedChart,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell,
} from "recharts";
import T from "@/lib/theme";
import { fmt, fmtOI } from "@/lib/format";
import { Card } from "@/components/ui";
import { SYMBOL_MAP } from "@/lib/binance";
import { attachIndicators, FALLBACK_CHART } from "@/lib/indicators";
import useBinanceKlines from "@/hooks/useBinanceKlines";

// ── Canvas candlestick chart ──────────────────────────────────────────────────
function CandleChart({ data }) {
  const canvasRef = useRef(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data?.length) return;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth, H = canvas.clientHeight || 340;
    canvas.width = W * DPR; canvas.height = H * DPR;
    const ctx = canvas.getContext("2d");
    ctx.scale(DPR, DPR);

    const slice = data.slice(-80);
    const pad = { l: 0, r: 58, t: 10, b: 22 };
    const cw = (W - pad.l - pad.r) / slice.length;
    const prices = slice.flatMap(d => [d.high, d.low, d.ema21, d.ema50, d.ema200].filter(Boolean));
    const pMin = Math.min(...prices) * 0.999;
    const pMax = Math.max(...prices) * 1.001;
    const toX = i  => pad.l + i * cw;
    const toY = p  => pad.t + (H - pad.t - pad.b) * (1 - (p - pMin) / (pMax - pMin));

    ctx.fillStyle = T.bg2; ctx.fillRect(0, 0, W, H);
    ctx.setLineDash([1, 6]); ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 0.5;
    for (let i = 1; i < 6; i++) {
      const y = pad.t + (H - pad.t - pad.b) / 6 * i;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    }
    ctx.setLineDash([]);

    // EMA lines
    [["ema21", T.orange + "99", 1.2], ["ema50", T.blue + "99", 1.2], ["ema200", T.purple + "99", 1.5]].forEach(([key, color, lw]) => {
      ctx.strokeStyle = color; ctx.lineWidth = lw;
      ctx.beginPath();
      slice.forEach((d, i) => {
        if (d[key] == null) return;
        i === 0 ? ctx.moveTo(toX(i) + cw / 2, toY(d[key])) : ctx.lineTo(toX(i) + cw / 2, toY(d[key]));
      });
      ctx.stroke();
    });

    // Candles
    slice.forEach((d, i) => {
      const bull  = d.close >= d.open;
      const color = bull ? T.green : T.red;
      const bodyT = toY(Math.max(d.open, d.close));
      const bodyB = toY(Math.min(d.open, d.close));
      const cx = toX(i) + cw / 2;
      ctx.strokeStyle = color; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(cx, toY(d.high)); ctx.lineTo(cx, bodyT); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, bodyB);        ctx.lineTo(cx, toY(d.low)); ctx.stroke();
      ctx.fillStyle = color + "cc";
      ctx.fillRect(toX(i) + 1, bodyT, Math.max(cw - 2, 1), Math.max(bodyB - bodyT, 1));
    });

    // Last price line
    const last = slice.at(-1)?.close;
    if (last) {
      const y = toY(last);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = T.green; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = T.green; ctx.fillRect(W - pad.r, y - 10, pad.r, 20);
      ctx.fillStyle = "#000"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
      ctx.fillText("$" + fmt(last), W - pad.r / 2, y + 4);
    }

    // Price axis
    ctx.fillStyle = T.bg3; ctx.fillRect(W - pad.r, 0, pad.r, H);
    for (let i = 0; i <= 5; i++) {
      const price = pMin + (pMax - pMin) * (i / 5);
      const y = toY(price);
      ctx.fillStyle = T.text2; ctx.font = "9px monospace"; ctx.textAlign = "right";
      ctx.fillText("$" + (price >= 1000 ? (price / 1000).toFixed(1) + "K" : price.toFixed(price < 1 ? 3 : 0)), W - 3, y + 3);
    }
  }, [data]);

  useEffect(() => { draw(); }, [draw]);
  useEffect(() => {
    const obs = new ResizeObserver(draw);
    if (canvasRef.current) obs.observe(canvasRef.current);
    return () => obs.disconnect();
  }, [draw]);

  return <canvas ref={canvasRef} style={{ width: "100%", height: 340, display: "block", borderRadius: 8 }} />;
}

// ── SuperChartPage ────────────────────────────────────────────────────────────
const TF_MAP = { "1m":"1m","5m":"5m","15m":"15m","1H":"1h","4H":"4h","1D":"1d","1W":"1w" };

export default function SuperChartPage() {
  const [tf,   setTf]   = useState("1D");
  const [coin, setCoin] = useState("BTC");
  const [indicators, setIndicators] = useState({
    ema: true, volume: true, rsi: true, macd: false, cvd: true, spotCvd: false, oi: true,
  });
  const toggleInd = k => setIndicators(p => ({ ...p, [k]: !p[k] }));

  const symbol   = SYMBOL_MAP[coin] ?? "BTCUSDT";
  const { candles: raw, loading, error, connected } = useBinanceKlines(symbol, TF_MAP[tf] ?? "1d", 181);
  const chartData  = raw ? attachIndicators(raw) : FALLBACK_CHART;
  const slice      = chartData.slice(-60);
  const last       = slice.at(-1);
  const fmtPrice = v => v == null ? "–" : v < 1 ? v.toFixed(4) : fmt(v, 0);

  const indCfg = {
    ema:     { label: "EMA",      color: T.orange  },
    volume:  { label: "Volume",   color: T.blue    },
    rsi:     { label: "RSI",      color: T.purple  },
    macd:    { label: "MACD",     color: T.blue    },
    cvd:     { label: "CVD",      color: T.green   },
    spotCvd: { label: "Spot CVD", color: "#00ffcc" },
    oi:      { label: "OI",       color: T.orange  },
  };
  const sp  = { margin: { left: 0, right: 8, top: 4, bottom: 0 } };
  const ax  = { fill: T.text2, fontSize: 9 };
  const tts = { background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 11 };

  const RSITooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const r = payload[0]?.value;
    return <div style={{ background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 6, padding: "6px 10px", fontSize: 11 }}>
      <span style={{ color: r > 70 ? T.red : r < 30 ? T.green : T.yellow }}>RSI: {r}</span>
    </div>;
  };

  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>

      {/* Controls */}
      <Card style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {/* Coin selector */}
        <div style={{ display: "flex", background: T.bg3, border: `1px solid ${T.border}`, borderRadius: 6, overflow: "hidden" }}>
          {Object.keys(SYMBOL_MAP).map(c => (
            <button key={c} onClick={() => setCoin(c)} style={{ padding: "5px 9px", border: "none", background: coin === c ? T.green : "transparent", color: coin === c ? "#000" : T.text2, fontSize: 10, fontWeight: 700, cursor: "pointer" }}>{c}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 20, background: T.border }} />
        {/* Timeframe */}
        <div style={{ display: "flex", gap: 2 }}>
          {["1m","5m","15m","1H","4H","1D","1W"].map(t => (
            <button key={t} onClick={() => setTf(t)} style={{ padding: "5px 10px", borderRadius: 5, border: "none", background: tf === t ? T.blue : T.bg3, color: tf === t ? "#fff" : T.text2, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{t}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 20, background: T.border }} />
        <span style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.06em" }}>OVERLAY</span>
        {["ema","volume"].map(k => { const c = indCfg[k]; const on = indicators[k];
          return <button key={k} onClick={() => toggleInd(k)} style={{ padding: "4px 10px", borderRadius: 5, border: `1px solid ${on?c.color:T.border}`, background: on?c.color+"22":"transparent", color: on?c.color:T.text2, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{c.label}</button>;
        })}
        <div style={{ width: 1, height: 20, background: T.border }} />
        <span style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.06em" }}>PANELS</span>
        {["rsi","macd","cvd","spotCvd","oi"].map(k => { const c = indCfg[k]; const on = indicators[k];
          return <button key={k} onClick={() => toggleInd(k)} style={{ padding: "4px 10px", borderRadius: 5, border: `1px solid ${on?c.color:T.border}`, background: on?c.color+"22":"transparent", color: on?c.color:T.text2, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{c.label}</button>;
        })}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          {loading && <span style={{ fontSize: 10, color: T.text2 }}>Lade Binance-Daten…</span>}
          {!loading && (
            <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, fontWeight: 700 }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: connected ? T.green : T.orange, boxShadow: connected ? `0 0 6px ${T.green}` : "none", display: "inline-block" }} />
              <span style={{ color: connected ? T.green : T.orange }}>{connected ? "LIVE · Binance WS" : "MOCK DATA"}</span>
            </span>
          )}
          <span style={{ fontSize: 11, color: T.text2 }}>{coin}/USDT</span>
        </div>
      </Card>

      {/* Candles */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: "flex", gap: 14, fontSize: 11, marginBottom: 10, flexWrap: "wrap" }}>
          {[["O", last?.open, T.text0], ["H", last?.high, T.green], ["L", last?.low, T.red], ["C", last?.close, T.text0]].map(([l, v, c]) => (
            <span key={l} style={{ color: T.text2 }}>{l} <span style={{ color: c, fontFamily: "monospace" }}>{fmtPrice(v)}</span></span>
          ))}
          {indicators.ema && <>
            <span style={{ color: T.orange + "cc", fontSize: 10, fontFamily: "monospace" }}>EMA21</span>
            <span style={{ color: T.blue   + "cc", fontSize: 10, fontFamily: "monospace" }}>EMA50</span>
            <span style={{ color: T.purple + "cc", fontSize: 10, fontFamily: "monospace" }}>EMA200</span>
          </>}
        </div>
        <CandleChart data={chartData} />
        {indicators.volume && (
          <div style={{ marginTop: 2 }}>
            <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 2 }}>Volume · <span style={{ color: T.blue, fontFamily: "monospace" }}>{fmtOI(last?.volume ?? 0)}</span></div>
            <ResponsiveContainer width="100%" height={52}>
              <BarChart data={slice} barSize={6} {...sp}>
                <Bar dataKey="volume">{slice.map((d, i) => <Cell key={i} fill={d.close >= d.open ? T.green + "88" : T.red + "88"} />)}</Bar>
                <Tooltip contentStyle={{ display: "none" }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* RSI */}
      {indicators.rsi && (
        <Card style={{ padding: "10px 16px" }}>
          <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6 }}>
            RSI (14) · <span style={{ color: last?.rsi > 70 ? T.red : last?.rsi < 30 ? T.green : T.yellow, fontFamily: "monospace" }}>{last?.rsi}</span>
          </div>
          <ResponsiveContainer width="100%" height={72}>
            <LineChart data={slice} {...sp}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
              <YAxis domain={[0, 100]} tick={ax} width={24} ticks={[30, 50, 70]} />
              <ReferenceLine y={70} stroke={T.red}   strokeDasharray="3 3" strokeWidth={1} />
              <ReferenceLine y={30} stroke={T.green} strokeDasharray="3 3" strokeWidth={1} />
              <Line type="monotone" dataKey="rsi" stroke={T.purple} strokeWidth={1.5} dot={false} />
              <Tooltip content={<RSITooltip />} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* MACD */}
      {indicators.macd && (
        <Card style={{ padding: "10px 16px" }}>
          <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6 }}>MACD (12,26,9)</div>
          <ResponsiveContainer width="100%" height={72}>
            <ComposedChart data={slice} {...sp}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
              <YAxis tick={ax} width={36} />
              <Bar dataKey="macdHist">{slice.map((d, i) => <Cell key={i} fill={(d.macdHist ?? 0) >= 0 ? T.green + "99" : T.red + "99"} />)}</Bar>
              <Line type="monotone" dataKey="macd"       stroke={T.blue}   strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="macdSignal" stroke={T.orange} strokeWidth={1.5} dot={false} />
              <Tooltip contentStyle={tts} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* CVD */}
      {indicators.cvd && (
        <Card style={{ padding: "10px 16px" }}>
          <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6 }}>
            CVD <span style={{ marginLeft: 10, color: (last?.cvd ?? 0) >= 0 ? T.green : T.red, fontFamily: "monospace" }}>{((last?.cvd ?? 0) / 1e9).toFixed(3)}B</span>
          </div>
          <ResponsiveContainer width="100%" height={80}>
            <ComposedChart data={slice} {...sp}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
              <YAxis tick={ax} width={48} tickFormatter={v => (v / 1e9).toFixed(1) + "B"} />
              <ReferenceLine y={0} stroke={T.text2} strokeDasharray="2 4" strokeWidth={0.8} />
              <defs><linearGradient id="cvdGr" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={T.green} stopOpacity={0.5} /><stop offset="95%" stopColor={T.green} stopOpacity={0.05} /></linearGradient></defs>
              <Area type="monotone" dataKey="cvd" stroke={T.green} strokeWidth={1.8} fill="url(#cvdGr)" dot={false} />
              <Tooltip contentStyle={tts} formatter={v => [(v / 1e9).toFixed(3) + "B", "CVD"]} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Spot CVD */}
      {indicators.spotCvd && (
        <Card style={{ padding: "10px 16px" }}>
          <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6 }}>
            Spot CVD <span style={{ marginLeft: 10, color: "#00ffcc", fontFamily: "monospace" }}>{((last?.spotCvd ?? 0) / 1e9).toFixed(3)}B</span>
          </div>
          <ResponsiveContainer width="100%" height={80}>
            <ComposedChart data={slice} {...sp}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
              <YAxis tick={ax} width={48} tickFormatter={v => (v / 1e9).toFixed(2) + "B"} />
              <ReferenceLine y={0} stroke={T.text2} strokeDasharray="2 4" strokeWidth={0.8} />
              <defs><linearGradient id="scGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#00ffcc" stopOpacity={0.4} /><stop offset="100%" stopColor="#00ffcc" stopOpacity={0.02} /></linearGradient></defs>
              <Area type="monotone" dataKey="spotCvd" stroke="#00ffcc" strokeWidth={1.8} fill="url(#scGr)" dot={false} />
              <Tooltip contentStyle={tts} formatter={v => [(v / 1e9).toFixed(3) + "B", "Spot CVD"]} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* OI */}
      {indicators.oi && (() => {
        const lastOI  = last?.oi ?? 0;
        const firstOI = slice.at(0)?.oi ?? lastOI;
        const oiChg   = ((lastOI / firstOI - 1) * 100).toFixed(2);
        const oiCol   = +oiChg >= 0 ? T.green : T.red;
        const priceChg = (((last?.close ?? 1) / (slice.at(0)?.close ?? 1) - 1) * 100).toFixed(2);
        const div = +priceChg > 0 && +oiChg < 0 ? "⚠ Bearish Div." : +priceChg < 0 && +oiChg > 0 ? "⚠ Bullish Div." : +oiChg > 0 ? "↑ Rising OI" : "↓ Falling OI";
        const divCol = div.includes("Bearish") ? T.red : div.includes("Bullish") ? T.green : oiCol;
        return (
          <Card style={{ padding: "10px 16px" }}>
            <div style={{ fontSize: 10, color: T.text2, fontWeight: 700, marginBottom: 6 }}>
              Open Interest · <span style={{ color: T.orange, fontFamily: "monospace" }}>${fmtOI(lastOI)}</span>
              <span style={{ marginLeft: 8, color: oiCol }}>{+oiChg >= 0 ? "+" : ""}{oiChg}%</span>
              <span style={{ marginLeft: 10, color: divCol, background: divCol + "22", padding: "1px 7px", borderRadius: 4, fontWeight: 700 }}>{div}</span>
            </div>
            <ResponsiveContainer width="100%" height={80}>
              <ComposedChart data={slice} {...sp}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
                <YAxis tick={ax} width={48} tickFormatter={v => "$" + (v / 1e9).toFixed(1) + "B"} />
                <defs><linearGradient id="oiGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.orange} stopOpacity={0.45} /><stop offset="100%" stopColor={T.orange} stopOpacity={0.03} /></linearGradient></defs>
                <Area type="monotone" dataKey="oi" stroke={T.orange} strokeWidth={2} fill="url(#oiGr)" dot={false} />
                <Tooltip contentStyle={tts} formatter={v => ["$" + fmtOI(v), "Open Interest"]} />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>
        );
      })()}
    </div>
  );
}
