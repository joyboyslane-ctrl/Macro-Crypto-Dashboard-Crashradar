import { useState, useEffect, useRef, useCallback } from "react";
import T from "@/lib/theme";
import { fmt } from "@/lib/format";

function Card({ children, style = {} }) {
  return <div style={{ background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 12, ...style }}>{children}</div>;
}

function genOHLC(days=180,startPrice=65000){
  const data=[];let price=startPrice;const now=Date.now();
  for(let i=days;i>=0;i--){
    const vol=price*(0.01+Math.random()*0.04);
    const open=price;const close=price+(Math.random()-0.48)*vol;
    const high=Math.max(open,close)+Math.random()*vol*0.5;
    const low=Math.min(open,close)-Math.random()*vol*0.5;
    const volume=Math.random()*8e9+2e9;
    data.push({time:now-i*86400000,date:new Date(now-i*86400000).toLocaleDateString("en",{month:"short",day:"numeric"}),open,high,low,close,volume});
    price=close;
  }
  return data;
}
const OHLC_DATA=genOHLC(180);
// ─── LIQUIDATION HEATMAP PAGE ─────────────────────────────────────────────────
// CoinGlass-style: Zeit×Preis Canvas-Heatmap, Thermalbild Schwarz→Lila→Orange→Gelb
// Candlestick overlay on top, Preis-Achse rechts, Zeit-Achse unten, Crosshair Tooltip

function LiquidationHeatmapPage() {
  const canvasRef = useRef(null);
  const [tf, setTf] = useState("12h");
  const [coin, setCoin] = useState("BTC");
  const [model, setModel] = useState("Model 1");
  const [threshold, setThreshold] = useState(0.85);
  const [tooltip, setTooltip] = useState(null);
  const [crosshair, setCrosshair] = useState(null);
  const heatRef = useRef(null);
  const animRef = useRef(null);

  const tfs    = ["1h","4h","12h","24h","3d","7d","30d"];
  const coins  = ["BTC","ETH","SOL","BNB","XRP"];
  const models = ["Model 1","Model 2","Model 3"];
  const COLS = 90, ROWS = 80;

  // ── colour ramp: black → deep-purple → purple → vivid-orange → bright yellow ──
  const toRGBA = (v, thresh) => {
    const n = Math.min(v / Math.max(thresh, 0.01), 1);
    if (n < 0.04)  return `rgba(4,5,12,${n*5})`;
    if (n < 0.18)  { const f=n/0.18; return `rgba(${~~(8+18*f)},0,${~~(14+48*f)},${0.5+f*0.35})`; }
    if (n < 0.38)  { const f=(n-.18)/.20; return `rgba(${~~(26+68*f)},0,${~~(62+58*f)},${0.82+f*.1})`; }
    if (n < 0.58)  { const f=(n-.38)/.20; return `rgba(${~~(94+86*f)},${~~(f*12)},${~~(120-50*f)},0.92)`; }
    if (n < 0.78)  { const f=(n-.58)/.20; return `rgba(${~~(180+65*f)},${~~(12+80*f)},${~~(70-50*f)},0.96)`; }
    const f=(n-.78)/.22; return `rgba(255,${~~(92+158*f)},${~~(20-20*f)},1)`;
  };

  // ── build intensity matrix ───────────────────────────────────────────────────
  const buildMatrix = useCallback(() => {
    const slice = OHLC_DATA.slice(-COLS);
    const prices = slice.flatMap(d => [d.low, d.high]);
    const pMin = Math.min(...prices) * 0.978;
    const pMax = Math.max(...prices) * 1.022;

    const offsets = [0.016, 0.030, 0.052, 0.085, 0.130, 0.190];
    const weights  = [1.00,  0.80,  0.60,  0.40,  0.24,  0.14];

    const matrix = Array.from({ length: COLS }, (_, col) => {
      const d = slice[col];
      return Array.from({ length: ROWS }, (_, row) => {
        const price = pMax - (row / ROWS) * (pMax - pMin);
        const band = d.close * 0.005;
        let v = 0;
        offsets.forEach((z, zi) => {
          const w = weights[zi];
          const seed1 = Math.sin(col * 7.31 + row * 3.17 + zi * 5.1) * 0.5 + 0.5;
          const seed2 = Math.sin(col * 4.97 + row * 2.53 + zi * 3.7 + 1) * 0.5 + 0.5;
          if (Math.abs(price - d.close * (1 - z)) < band)
            v += w * (0.5 + seed1 * 0.5);
          if (Math.abs(price - d.close * (1 + z)) < band)
            v += w * 0.7 * (0.5 + seed2 * 0.5);
        });
        // soft proximity glow
        const dist = Math.abs(price - d.close) / d.close;
        v += Math.max(0, 0.16 - dist * 10) * 0.35;
        v += Math.sin(row * 0.52 + col * 0.11) * 0.008;
        return Math.min(1, Math.max(0, v));
      });
    });
    heatRef.current = { matrix, pMin, pMax, slice };
  }, [tf, coin, model]);

  // ── draw ─────────────────────────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !heatRef.current) return;
    const { matrix, pMin, pMax, slice } = heatRef.current;

    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width  = W * DPR;
    canvas.height = H * DPR;
    const ctx = canvas.getContext("2d");
    ctx.scale(DPR, DPR);

    const PAD = { r: 76, b: 32, t: 14, l: 0 };
    const cw = (W - PAD.l - PAD.r) / COLS;
    const rh = (H - PAD.t - PAD.b) / ROWS;
    const chartW = W - PAD.l - PAD.r;
    const chartH = H - PAD.t - PAD.b;
    const toX = i  => PAD.l + i * cw;
    const toY = p  => PAD.t + chartH * (1 - (p - pMin) / (pMax - pMin));

    // ── background ──────────────────────────────────────────────────────────
    ctx.fillStyle = "#04050c";
    ctx.fillRect(0, 0, W, H);

    // ── heatmap cells ────────────────────────────────────────────────────────
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const v = matrix[col][row];
        if (v < 0.04) continue;
        ctx.fillStyle = toRGBA(v, threshold);
        ctx.fillRect(toX(col), PAD.t + row * rh, cw + 0.8, rh + 0.8);
      }
    }

    // ── subtle grid ──────────────────────────────────────────────────────────
    ctx.setLineDash([1, 8]);
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    for (let i = 1; i < 8; i++) {
      const y = PAD.t + chartH / 8 * i;
      ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(W - PAD.r, y); ctx.stroke();
    }
    ctx.setLineDash([]);

    // ── candlesticks ─────────────────────────────────────────────────────────
    slice.forEach((d, i) => {
      const x  = toX(i) + cw / 2;
      const bull = d.close >= d.open;
      const cc = bull ? "rgba(0,212,160,0.9)" : "rgba(255,55,95,0.9)";
      const bodyT = toY(Math.max(d.open, d.close));
      const bodyB = toY(Math.min(d.open, d.close));
      ctx.strokeStyle = cc; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(x, toY(d.high)); ctx.lineTo(x, bodyT); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, bodyB);        ctx.lineTo(x, toY(d.low));  ctx.stroke();
      ctx.fillStyle = cc;
      ctx.fillRect(toX(i) + 1, bodyT, Math.max(cw - 2, 1), Math.max(bodyB - bodyT, 1));
    });

    // ── current price dash ──────────────────────────────────────────────────
    const lastClose = slice.at(-1).close;
    const py = toY(lastClose);
    ctx.setLineDash([5, 4]); ctx.strokeStyle = "#00d4aa"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PAD.l, py); ctx.lineTo(W - PAD.r, py); ctx.stroke();
    ctx.setLineDash([]);

    // ── right price axis ────────────────────────────────────────────────────
    ctx.fillStyle = "#070b15";
    ctx.fillRect(W - PAD.r, 0, PAD.r, H);
    ctx.strokeStyle = "#1a2236"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W - PAD.r, 0); ctx.lineTo(W - PAD.r, H); ctx.stroke();

    const TICKS = 10;
    for (let i = 0; i <= TICKS; i++) {
      const price = pMin + (pMax - pMin) * (i / TICKS);
      const y = toY(price);
      ctx.fillStyle = "#4a5a7a"; ctx.font = "9.5px monospace";
      ctx.textAlign = "right";
      ctx.fillText("$" + price.toLocaleString("en-US", { maximumFractionDigits: 0 }), W - 5, y + 3.5);
      ctx.strokeStyle = "rgba(255,255,255,0.04)"; ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(W - PAD.r, y); ctx.stroke();
    }
    // current price badge
    ctx.fillStyle = "#00d4aa";
    ctx.beginPath(); ctx.roundRect(W - PAD.r + 1, py - 11, PAD.r - 2, 22, 4); ctx.fill();
    ctx.fillStyle = "#000"; ctx.font = "bold 9.5px monospace"; ctx.textAlign = "center";
    ctx.fillText("$" + lastClose.toLocaleString("en-US",{maximumFractionDigits:0}), W - PAD.r + PAD.r / 2, py + 3.5);

    // ── bottom time axis ────────────────────────────────────────────────────
    ctx.fillStyle = "#070b15";
    ctx.fillRect(0, H - PAD.b, W - PAD.r, PAD.b);
    ctx.strokeStyle = "#1a2236"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD.l, H - PAD.b); ctx.lineTo(W - PAD.r, H - PAD.b); ctx.stroke();
    slice.forEach((d, i) => {
      if (i % 15 === 0) {
        const x = toX(i) + cw / 2;
        ctx.fillStyle = "#4a5a7a"; ctx.font = "9px monospace"; ctx.textAlign = "center";
        ctx.fillText(d.date, x, H - PAD.b + 18);
        ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 0.4;
        ctx.beginPath(); ctx.moveTo(x, PAD.t); ctx.lineTo(x, H - PAD.b); ctx.stroke();
      }
    });

    // ── crosshair ───────────────────────────────────────────────────────────
    if (crosshair) {
      ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(crosshair.x, PAD.t); ctx.lineTo(crosshair.x, H - PAD.b); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(PAD.l, crosshair.y); ctx.lineTo(W - PAD.r, crosshair.y); ctx.stroke();
      ctx.setLineDash([]);
      // price label on right axis
      ctx.fillStyle = "#1f2d45";
      ctx.beginPath(); ctx.roundRect(W - PAD.r + 1, crosshair.y - 10, PAD.r - 2, 20, 3); ctx.fill();
      ctx.fillStyle = "#a8b8d8"; ctx.font = "9px monospace"; ctx.textAlign = "center";
      ctx.fillText("$" + crosshair.price.toLocaleString("en-US",{maximumFractionDigits:0}), W - PAD.r + PAD.r / 2, crosshair.y + 3.5);
    }

    // Store render params for mouse lookup
    canvas._render = { pMin, pMax, slice, cw, COLS, PAD, chartH, W, H };
  }, [threshold, crosshair]);

  useEffect(() => { buildMatrix(); }, [buildMatrix]);
  useEffect(() => { draw(); }, [draw, threshold, crosshair]);
  // Rebuild + redraw when controls change
  useEffect(() => { buildMatrix(); setTimeout(draw, 0); }, [tf, coin, model, threshold]);

  useEffect(() => {
    const obs = new ResizeObserver(() => { if (heatRef.current) draw(); });
    if (canvasRef.current) obs.observe(canvasRef.current);
    return () => obs.disconnect();
  }, [draw]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas?._render || !heatRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const { pMin, pMax, slice, cw, PAD, chartH } = canvas._render;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const price = pMax - ((my - PAD.t) / chartH) * (pMax - pMin);
    const col   = Math.floor(mx / cw);
    if (mx > rect.width - PAD.r || my < PAD.t || my > rect.height - PAD.b) {
      setCrosshair(null); setTooltip(null); return;
    }
    setCrosshair({ x: mx, y: my, price });
    if (col >= 0 && col < slice.length) {
      const d = slice[col];
      setTooltip({ x: e.clientX, y: e.clientY, date: d.date, price: Math.round(price), close: Math.round(d.close), high: Math.round(d.high), low: Math.round(d.low) });
    }
  };
  const handleMouseLeave = () => { setCrosshair(null); setTooltip(null); };

  return (
    <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10, height: "calc(100vh - 86px)" }}>

      {/* ── Toolbar ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flexShrink: 0 }}>
        {/* Coin */}
        <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 7, overflow: "hidden" }}>
          {coins.map(c => (
            <button key={c} onClick={() => setCoin(c)} style={{ padding: "5px 13px", border: "none", background: coin === c ? T.green : "transparent", color: coin === c ? "#000" : T.text2, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{c}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Timeframe */}
        <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 7, overflow: "hidden" }}>
          {tfs.map(t => (
            <button key={t} onClick={() => setTf(t)} style={{ padding: "5px 11px", border: "none", background: "transparent", color: tf === t ? T.text0 : T.text2, fontSize: 12, fontWeight: tf === t ? 700 : 400, cursor: "pointer", borderBottom: `2px solid ${tf === t ? T.green : "transparent"}` }}>{t}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Models */}
        {models.map(m => (
          <button key={m} onClick={() => setModel(m)} style={{ padding: "4px 11px", borderRadius: 6, border: `1px solid ${model === m ? T.purple : T.border}`, background: model === m ? T.purpleDim : "transparent", color: model === m ? T.purple : T.text2, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{m}</button>
        ))}
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Threshold */}
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span style={{ fontSize: 11, color: T.text2, fontWeight: 700, whiteSpace: "nowrap" }}>Liquidity Threshold</span>
          <input type="range" min="0.4" max="1" step="0.05" value={threshold}
            onChange={e => setThreshold(+e.target.value)}
            style={{ width: 100, accentColor: T.green, cursor: "pointer" }} />
          <span style={{ fontSize: 12, color: T.green, fontFamily: "monospace", fontWeight: 800, minWidth: 30 }}>{threshold.toFixed(2)}</span>
        </div>
        <div style={{ marginLeft: "auto", fontSize: 12, color: T.text2 }}>
          <span style={{ color: T.text0, fontWeight: 700 }}>Binance {coin}/USDT</span>
          <span style={{ marginLeft: 8 }}>Liquidation Heatmap</span>
        </div>
      </div>

      {/* ── Colour legend ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <span style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.07em" }}>LOW</span>
        <div style={{ flex: 1, maxWidth: 320, height: 9, borderRadius: 5, background: "linear-gradient(to right,#04050c 0%,#160032 20%,#580090 38%,#b81800 58%,#f06000 78%,#ffe000 100%)", border: `1px solid ${T.border}` }} />
        <span style={{ fontSize: 10, color: T.text2, fontWeight: 700, letterSpacing: "0.07em" }}>HIGH</span>
        <div style={{ marginLeft: 16, display: "flex", gap: 14, fontSize: 10 }}>
          <span style={{ color: "rgba(0,212,160,0.9)" }}>▮ Bull Candle</span>
          <span style={{ color: "rgba(255,55,95,0.9)"  }}>▮ Bear Candle</span>
          <span style={{ color: T.green, borderBottom: "1px dashed #00d4aa" }}>─ ─ Current Price</span>
        </div>
      </div>

      {/* ── Canvas ── */}
      <div style={{ flex: 1, position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${T.border}`, minHeight: 0 }}>
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block", cursor: "crosshair" }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        />
        {tooltip && (
          <div style={{ position: "fixed", left: tooltip.x + 16, top: tooltip.y - 12, background: "#0d1424", border: `1px solid ${T.border2}`, borderRadius: 8, padding: "9px 13px", fontSize: 11, pointerEvents: "none", zIndex: 999, lineHeight: 1.8, boxShadow: "0 4px 24px rgba(0,0,0,0.7)" }}>
            <div style={{ color: T.text2, fontWeight: 600, marginBottom: 4 }}>{tooltip.date}</div>
            <div>Price: <b style={{ color: T.text0, fontFamily: "monospace" }}>${tooltip.price.toLocaleString()}</b></div>
            <div style={{ color: T.text2 }}>Close: <span style={{ color: T.green, fontFamily: "monospace" }}>${tooltip.close.toLocaleString()}</span></div>
            <div style={{ color: T.text2 }}>H: <span style={{ color: T.green, fontFamily: "monospace" }}>${tooltip.high.toLocaleString()}</span>  L: <span style={{ color: T.red, fontFamily: "monospace" }}>${tooltip.low.toLocaleString()}</span></div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── LIQUIDATION MAP PAGE ─────────────────────────────────────────────────────
// CoinGlass-style: Horizontales Preis-Profil Chart
// X-Achse = Preis, Y-Achse = Liquidationsvolumen, Long=grün unten, Short=rot oben
// Aktuelle Preis-Linie in der Mitte, Hover-Tooltip mit genauen Werten
function LiquidationMapPage() {
  const canvasRef = useRef(null);
  const [coin, setCoin]       = useState("BTC");
  const [exchange, setExchange] = useState("Binance");
  const [side, setSide]       = useState("Both");
  const [leverage, setLeverage] = useState("All");
  const [range, setRange]     = useState("10%");
  const [tooltip, setTooltip] = useState(null);
  const dataRef = useRef(null);

  const coins     = ["BTC","ETH","SOL","BNB","XRP"];
  const exchanges = ["Binance","Bybit","OKX","All"];
  const leverages = ["All","10x","25x","50x","100x","125x"];
  const ranges    = ["5%","10%","20%","50%"];
  const CURRENT_PRICE = OHLC_DATA.at(-1).close;

  // ── generate liquidation profile ──────────────────────────────────────────
  const buildProfile = useCallback(() => {
    const rangeMulti = parseFloat(range) / 100;
    const pMin  = CURRENT_PRICE * (1 - rangeMulti);
    const pMax  = CURRENT_PRICE * (1 + rangeMulti);
    const STEPS = 300;
    const levels = [];

    // Long clusters (below current): traders with longs get liq'd when price falls
    const longPeaks = [
      { p: CURRENT_PRICE * 0.983, v: 460 },
      { p: CURRENT_PRICE * 0.968, v: 820 },
      { p: CURRENT_PRICE * 0.952, v: 540 },
      { p: CURRENT_PRICE * 0.934, v: 1100 },
      { p: CURRENT_PRICE * 0.915, v: 380 },
      { p: CURRENT_PRICE * 0.895, v: 260 },
      { p: Math.round(CURRENT_PRICE / 1000) * 1000 - 2000, v: 1350 }, // big round number
      { p: Math.round(CURRENT_PRICE / 1000) * 1000 - 5000, v: 680 },
    ];
    // Short clusters (above current): traders with shorts get liq'd when price rises
    const shortPeaks = [
      { p: CURRENT_PRICE * 1.014, v: 390 },
      { p: CURRENT_PRICE * 1.028, v: 720 },
      { p: CURRENT_PRICE * 1.045, v: 510 },
      { p: CURRENT_PRICE * 1.062, v: 960 },
      { p: CURRENT_PRICE * 1.082, v: 340 },
      { p: CURRENT_PRICE * 1.104, v: 220 },
      { p: Math.round(CURRENT_PRICE / 1000) * 1000 + 3000, v: 1180 },
      { p: Math.round(CURRENT_PRICE / 1000) * 1000 + 7000, v: 590 },
    ];

    const gaussian = (x, mu, sigma) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2);

    for (let i = 0; i <= STEPS; i++) {
      const price = pMin + (i / STEPS) * (pMax - pMin);
      let longVol = 0, shortVol = 0;
      const sigma = CURRENT_PRICE * 0.005; // bandwidth

      longPeaks.forEach(pk => { longVol += pk.v * gaussian(price, pk.p, sigma * (0.8 + pk.v / 800)); });
      shortPeaks.forEach(pk => { shortVol += pk.v * gaussian(price, pk.p, sigma * (0.8 + pk.v / 800)); });

      // leverage filter multiplier
      const lvMul = leverage === "All" ? 1 : leverage === "10x" ? 0.3 : leverage === "25x" ? 0.55 : leverage === "50x" ? 0.75 : leverage === "100x" ? 0.9 : 1;
      levels.push({ price, longVol: longVol * lvMul, shortVol: shortVol * lvMul, total: (longVol + shortVol) * lvMul });
    }
    dataRef.current = { levels, pMin, pMax };
  }, [coin, exchange, leverage, range]);

  // ── draw ─────────────────────────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !dataRef.current) return;
    const { levels, pMin, pMax } = dataRef.current;

    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width  = W * DPR;
    canvas.height = H * DPR;
    const ctx = canvas.getContext("2d");
    ctx.scale(DPR, DPR);

    const PAD = { l: 14, r: 14, t: 48, b: 54 };
    const chartW = W - PAD.l - PAD.r;
    const chartH = (H - PAD.t - PAD.b) / 2; // half for long, half for short (mirrored)
    const midY   = PAD.t + chartH; // centre line = current price zone
    const toX    = p => PAD.l + (p - pMin) / (pMax - pMin) * chartW;
    const cpX    = toX(CURRENT_PRICE);

    const showLong  = side === "Both" || side === "Long";
    const showShort = side === "Both" || side === "Short";

    const maxVol = Math.max(...levels.map(l => Math.max(l.longVol, l.shortVol)));

    // ── background ──────────────────────────────────────────────────────────
    ctx.fillStyle = "#04050c"; ctx.fillRect(0, 0, W, H);

    // subtle vertical grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 0.5; ctx.setLineDash([2, 8]);
    for (let i = 1; i < 14; i++) {
      const x = PAD.l + chartW / 14 * i;
      ctx.beginPath(); ctx.moveTo(x, PAD.t); ctx.lineTo(x, H - PAD.b); ctx.stroke();
    }
    ctx.setLineDash([]);

    // midline divider
    ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD.l, midY); ctx.lineTo(W - PAD.r, midY); ctx.stroke();

    // ── short bars (above midline, pointing up) ──────────────────────────────
    if (showShort) {
      levels.forEach(l => {
        if (l.shortVol < 1) return;
        const x = toX(l.price);
        const barH = (l.shortVol / maxVol) * chartH * 0.92;
        const alpha = 0.15 + (l.shortVol / maxVol) * 0.75;
        const grad = ctx.createLinearGradient(0, midY - barH, 0, midY);
        grad.addColorStop(0, `rgba(255,55,95,${alpha})`);
        grad.addColorStop(1, `rgba(255,55,95,0.05)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x - 1, midY - barH, 2.5, barH);
      });
      // area fill
      ctx.beginPath();
      ctx.moveTo(toX(levels[0].price), midY);
      levels.forEach(l => ctx.lineTo(toX(l.price), midY - (l.shortVol / maxVol) * chartH * 0.92));
      ctx.lineTo(toX(levels.at(-1).price), midY);
      ctx.closePath();
      const sg = ctx.createLinearGradient(0, PAD.t, 0, midY);
      sg.addColorStop(0, "rgba(255,55,95,0.18)");
      sg.addColorStop(1, "rgba(255,55,95,0.02)");
      ctx.fillStyle = sg; ctx.fill();
      // line
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255,55,95,0.7)"; ctx.lineWidth = 1.4;
      levels.forEach((l, i) => {
        const y = midY - (l.shortVol / maxVol) * chartH * 0.92;
        i === 0 ? ctx.moveTo(toX(l.price), y) : ctx.lineTo(toX(l.price), y);
      });
      ctx.stroke();
    }

    // ── long bars (below midline, pointing down) ─────────────────────────────
    if (showLong) {
      levels.forEach(l => {
        if (l.longVol < 1) return;
        const x = toX(l.price);
        const barH = (l.longVol / maxVol) * chartH * 0.92;
        const alpha = 0.15 + (l.longVol / maxVol) * 0.75;
        const grad = ctx.createLinearGradient(0, midY, 0, midY + barH);
        grad.addColorStop(0, `rgba(0,212,160,0.05)`);
        grad.addColorStop(1, `rgba(0,212,160,${alpha})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x - 1, midY, 2.5, barH);
      });
      // area fill
      ctx.beginPath();
      ctx.moveTo(toX(levels[0].price), midY);
      levels.forEach(l => ctx.lineTo(toX(l.price), midY + (l.longVol / maxVol) * chartH * 0.92));
      ctx.lineTo(toX(levels.at(-1).price), midY);
      ctx.closePath();
      const lg = ctx.createLinearGradient(0, midY, 0, H - PAD.b);
      lg.addColorStop(0, "rgba(0,212,160,0.02)");
      lg.addColorStop(1, "rgba(0,212,160,0.18)");
      ctx.fillStyle = lg; ctx.fill();
      // line
      ctx.beginPath();
      ctx.strokeStyle = "rgba(0,212,160,0.7)"; ctx.lineWidth = 1.4;
      levels.forEach((l, i) => {
        const y = midY + (l.longVol / maxVol) * chartH * 0.92;
        i === 0 ? ctx.moveTo(toX(l.price), y) : ctx.lineTo(toX(l.price), y);
      });
      ctx.stroke();
    }

    // ── current price vertical line ──────────────────────────────────────────
    ctx.strokeStyle = "#00d4aa"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(cpX, PAD.t - 2); ctx.lineTo(cpX, H - PAD.b + 2); ctx.stroke();
    ctx.setLineDash([]);
    // badge
    const tagW = 86;
    ctx.fillStyle = "#00d4aa";
    ctx.beginPath(); ctx.roundRect(cpX - tagW / 2, PAD.t - 22, tagW, 20, 4); ctx.fill();
    ctx.fillStyle = "#000"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
    ctx.fillText("$" + CURRENT_PRICE.toLocaleString("en-US",{maximumFractionDigits:0}), cpX, PAD.t - 8);

    // "LONG LIQ" / "SHORT LIQ" side labels
    ctx.fillStyle = "rgba(0,212,160,0.45)"; ctx.font = "bold 11px monospace"; ctx.textAlign = "left";
    ctx.fillText("▼ LONG LIQ.", PAD.l + 8, midY + 22);
    ctx.fillStyle = "rgba(255,55,95,0.45)";
    ctx.fillText("▲ SHORT LIQ.", PAD.l + 8, midY - 10);

    // ── bottom price axis ─────────────────────────────────────────────────────
    ctx.fillStyle = "#070b15"; ctx.fillRect(0, H - PAD.b, W, PAD.b);
    ctx.strokeStyle = "#1a2236"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD.l, H - PAD.b); ctx.lineTo(W - PAD.r, H - PAD.b); ctx.stroke();

    const PRICE_TICKS = 16;
    for (let i = 0; i <= PRICE_TICKS; i++) {
      const p = pMin + (pMax - pMin) * (i / PRICE_TICKS);
      const x = toX(p);
      const isCurrent = Math.abs(p - CURRENT_PRICE) / CURRENT_PRICE < 0.008;
      ctx.fillStyle = isCurrent ? T.green : "#4a5a7a";
      ctx.font = isCurrent ? "bold 9px monospace" : "9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("$" + p.toLocaleString("en-US",{maximumFractionDigits:0}), x, H - PAD.b + 16);
      // distance %
      const pct = ((p - CURRENT_PRICE) / CURRENT_PRICE * 100).toFixed(1);
      ctx.fillStyle = +pct < 0 ? "rgba(255,55,95,0.55)" : +pct > 0 ? "rgba(0,212,160,0.55)" : T.green;
      ctx.font = "8px monospace";
      ctx.fillText((+pct > 0 ? "+" : "") + pct + "%", x, H - PAD.b + 30);
      ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(x, PAD.t); ctx.lineTo(x, H - PAD.b); ctx.stroke();
    }

    // Y-axis vol labels
    [0.25, 0.5, 0.75, 1].forEach(f => {
      const vol = maxVol * f;
      const y1 = midY - chartH * f * 0.92;
      const y2 = midY + chartH * f * 0.92;
      ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.font = "8px monospace"; ctx.textAlign = "right";
      if (showShort) ctx.fillText("$" + (vol/1000).toFixed(1)+"B", PAD.l + 50, y1 + 3);
      if (showLong)  ctx.fillText("$" + (vol/1000).toFixed(1)+"B", PAD.l + 50, y2 + 3);
    });

    // Store for hover
    canvas._mapData = { levels, pMin, pMax, PAD, chartW, chartH, midY, maxVol, W };
  }, [side, exchange]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas?._mapData) return;
    const { levels, pMin, pMax, PAD, chartW, midY, maxVol } = canvas._mapData;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const price = pMin + (mx - PAD.l) / chartW * (pMax - pMin);
    if (price < pMin || price > pMax) { setTooltip(null); return; }
    // find nearest level
    const nearest = levels.reduce((best, l) => Math.abs(l.price - price) < Math.abs(best.price - price) ? l : best, levels[0]);
    setTooltip({ x: e.clientX, y: e.clientY, price: nearest.price, longVol: nearest.longVol, shortVol: nearest.shortVol, total: nearest.total });
  };

  useEffect(() => { buildProfile(); setTimeout(draw, 0); }, [coin, exchange, leverage, range, side]);
  useEffect(() => {
    const obs = new ResizeObserver(() => { if (dataRef.current) draw(); });
    if (canvasRef.current) obs.observe(canvasRef.current);
    return () => obs.disconnect();
  }, [draw]);

  const totalLong  = (dataRef.current?.levels || []).reduce((s,l) => s + l.longVol,  0);
  const totalShort = (dataRef.current?.levels || []).reduce((s,l) => s + l.shortVol, 0);

  return (
    <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10, height: "calc(100vh - 86px)" }}>

      {/* ── Toolbar ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flexShrink: 0 }}>
        {/* Coin */}
        <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 7, overflow: "hidden" }}>
          {coins.map(c => (
            <button key={c} onClick={() => setCoin(c)} style={{ padding: "5px 13px", border: "none", background: coin === c ? T.green : "transparent", color: coin === c ? "#000" : T.text2, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{c}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Exchange */}
        <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 7, overflow: "hidden" }}>
          {exchanges.map(ex => (
            <button key={ex} onClick={() => setExchange(ex)} style={{ padding: "5px 12px", border: "none", background: "transparent", color: exchange === ex ? T.text0 : T.text2, fontSize: 12, fontWeight: exchange === ex ? 700 : 400, cursor: "pointer", borderBottom: `2px solid ${exchange === ex ? T.blue : "transparent"}` }}>{ex}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Long / Both / Short */}
        {["Long","Both","Short"].map(s => (
          <button key={s} onClick={() => setSide(s)} style={{ padding: "4px 14px", borderRadius: 6, border: `1px solid ${side===s ? (s==="Long"?T.green:s==="Short"?T.red:T.blue) : T.border}`, background: side===s ? (s==="Long"?T.greenDim:s==="Short"?T.redDim:T.blueDim) : "transparent", color: side===s ? (s==="Long"?T.green:s==="Short"?T.red:T.blue) : T.text2, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{s}</button>
        ))}
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Leverage */}
        <span style={{ fontSize: 11, color: T.text2, fontWeight: 700 }}>Leverage:</span>
        <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 7, overflow: "hidden" }}>
          {leverages.map(lv => (
            <button key={lv} onClick={() => setLeverage(lv)} style={{ padding: "4px 9px", border: "none", background: leverage===lv ? "#1a2236" : "transparent", color: leverage===lv ? T.text0 : T.text2, fontSize: 11, fontWeight: leverage===lv ? 700 : 400, cursor: "pointer" }}>{lv}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 22, background: T.border }} />
        {/* Range */}
        <span style={{ fontSize: 11, color: T.text2, fontWeight: 700 }}>Range:</span>
        <div style={{ display: "flex", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 7, overflow: "hidden" }}>
          {ranges.map(rv => (
            <button key={rv} onClick={() => setRange(rv)} style={{ padding: "4px 10px", border: "none", background: range===rv ? "#1a2236" : "transparent", color: range===rv ? T.text0 : T.text2, fontSize: 11, fontWeight: range===rv ? 700 : 400, cursor: "pointer" }}>{rv}</button>
          ))}
        </div>
        {/* Stats */}
        <div style={{ marginLeft: "auto", display: "flex", gap: 16, fontSize: 12 }}>
          <span>Long Liq: <b style={{ color: T.green, fontFamily: "monospace" }}>${(totalLong/1000).toFixed(1)}B</b></span>
          <span>Short Liq: <b style={{ color: T.red,   fontFamily: "monospace" }}>${(totalShort/1000).toFixed(1)}B</b></span>
        </div>
      </div>

      {/* ── Legend ── */}
      <div style={{ display: "flex", gap: 18, fontSize: 11, flexShrink: 0, alignItems: "center" }}>
        <span style={{ color: "rgba(0,212,160,0.8)" }}>▼ Long Liquidations — below current price (longs get wiped if price drops)</span>
        <span style={{ color: "rgba(255,55,95,0.8)"  }}>▲ Short Liquidations — above current price (shorts get wiped if price rises)</span>
      </div>

      {/* ── Canvas ── */}
      <div style={{ flex: 1, position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${T.border}`, minHeight: 0 }}>
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block", cursor: "crosshair" }}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTooltip(null)}
        />
        {tooltip && (
          <div style={{ position: "fixed", left: tooltip.x + 16, top: tooltip.y - 60, background: "#0d1424", border: `1px solid ${T.border2}`, borderRadius: 8, padding: "10px 14px", fontSize: 11, pointerEvents: "none", zIndex: 999, lineHeight: 1.9, boxShadow: "0 4px 24px rgba(0,0,0,0.75)", minWidth: 180 }}>
            <div style={{ fontFamily: "monospace", fontWeight: 800, color: T.text0, marginBottom: 6, fontSize: 13 }}>
              ${tooltip.price.toLocaleString("en-US",{maximumFractionDigits:0})}
              <span style={{ fontSize: 10, color: T.text2, fontWeight: 400, marginLeft: 8 }}>
                {((tooltip.price - CURRENT_PRICE)/CURRENT_PRICE*100).toFixed(2)}%
              </span>
            </div>
            <div style={{ display:"flex",justifyContent:"space-between",gap:20 }}>
              <span style={{ color: T.red }}>Long Liq.</span>
              <b style={{ color: T.text0, fontFamily:"monospace" }}>${tooltip.longVol.toFixed(0)}M</b>
            </div>
            <div style={{ display:"flex",justifyContent:"space-between",gap:20 }}>
              <span style={{ color: T.green }}>Short Liq.</span>
              <b style={{ color: T.text0, fontFamily:"monospace" }}>${tooltip.shortVol.toFixed(0)}M</b>
            </div>
            <div style={{ display:"flex",justifyContent:"space-between",gap:20,borderTop:`1px solid ${T.border}`,paddingTop:5,marginTop:4 }}>
              <span style={{ color: T.text2 }}>Total</span>
              <b style={{ color: T.yellow, fontFamily:"monospace" }}>${tooltip.total.toFixed(0)}M</b>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export { LiquidationHeatmapPage, LiquidationMapPage };
export default LiquidationHeatmapPage;
