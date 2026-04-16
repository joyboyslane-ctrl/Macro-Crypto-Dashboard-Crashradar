// ─── Technical indicator calculations ────────────────────────────────────────
// Pure functions – no React dependencies.

/** Attach EMA21/50/200, RSI, MACD, CVD proxy, OI proxy to a candle array */
export function attachIndicators(candles) {
  if (!candles?.length) return [];
  const closes = candles.map(d => d.close);

  // EMA helper
  const ema = (n) => {
    const k = 2 / (n + 1);
    let e = closes[0];
    return closes.map(c => { e = c * k + e * (1 - k); return e; });
  };

  const e21 = ema(21), e50 = ema(50), e200 = ema(200);
  const e12  = ema(12), e26  = ema(26);

  // RSI(14)
  const rsiArr = closes.map((_, i) => {
    if (i < 14) return null;
    let g = 0, l = 0;
    for (let j = i - 13; j <= i; j++) {
      const d = closes[j] - closes[j - 1];
      d > 0 ? (g += d) : (l -= d);
    }
    return +(100 - 100 / (1 + g / (l || 0.001))).toFixed(1);
  });

  // MACD(12,26,9)
  const macdLine   = e12.map((v, i) => v - e26[i]);
  const macdSignal = macdLine.map((_, i) => {
    if (i < 9) return null;
    return macdLine.slice(i - 8, i + 1).reduce((s, v) => s + v, 0) / 9;
  });

  // CVD + OI proxy (derived from candle direction & volume)
  let cvd = 0, spotCvd = 0, oi = 8e9;
  const cvdArr = candles.map((d) => {
    const bull = d.close >= d.open;
    cvd     += (bull ? 1 : -1) * d.volume * (0.52 + Math.random() * 0.06);
    spotCvd += (bull ? 1 : -1) * d.volume * 0.28;
    oi       = Math.max(4e9, oi + (bull ? 1 : -1) * d.volume * 0.12);
    return { cvd: +cvd.toFixed(0), spotCvd: +spotCvd.toFixed(0), oi: +oi.toFixed(0) };
  });

  return candles.map((d, i) => ({
    ...d,
    ema21: e21[i],  ema50: e50[i],  ema200: e200[i],
    rsi:   rsiArr[i],
    macd:  macdLine[i],  macdSignal: macdSignal[i],
    macdHist: macdSignal[i] != null ? macdLine[i] - macdSignal[i] : null,
    cvd:     cvdArr[i].cvd,
    spotCvd: cvdArr[i].spotCvd,
    oi:      cvdArr[i].oi,
  }));
}

/** Generate fallback OHLC mock data when Binance is unreachable */
export function genFallbackOHLC(days = 180, startPrice = 65000) {
  const data = [];
  let price = startPrice;
  const now = Date.now();
  for (let i = days; i >= 0; i--) {
    const vol   = price * (0.01 + Math.random() * 0.04);
    const open  = price;
    const close = price + (Math.random() - 0.48) * vol;
    const high  = Math.max(open, close) + Math.random() * vol * 0.5;
    const low   = Math.min(open, close) - Math.random() * vol * 0.5;
    data.push({
      time:   now - i * 86400000,
      date:   new Date(now - i * 86400000).toLocaleDateString("en", { month: "short", day: "numeric" }),
      open, high, low, close,
      volume: Math.random() * 8e9 + 2e9,
    });
    price = close;
  }
  return data;
}

// Pre-computed fallback (module-level singleton)
const FALLBACK_OHLC = genFallbackOHLC(180);
export const FALLBACK_CHART = attachIndicators(FALLBACK_OHLC);
