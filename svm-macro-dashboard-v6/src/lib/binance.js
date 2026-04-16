// ─── Binance API constants & helpers ─────────────────────────────────────────
// Public endpoints – no API key required.

export const BINANCE_REST = "https://api.binance.com/api/v3";
export const BINANCE_WS   = "wss://stream.binance.com:9443/stream";

/** Coin ticker → Binance trading pair */
export const SYMBOL_MAP = {
  BTC:  "BTCUSDT",
  ETH:  "ETHUSDT",
  BNB:  "BNBUSDT",
  SOL:  "SOLUSDT",
  XRP:  "XRPUSDT",
  DOGE: "DOGEUSDT",
  ADA:  "ADAUSDT",
  AVAX: "AVAXUSDT",
  LINK: "LINKUSDT",
  DOT:  "DOTUSDT",
};

/** Parse a raw Binance kline array into our internal OHLC object */
export function parseKline(k) {
  const t = new Date(k[0]);
  return {
    time:   k[0],
    date:   t.toLocaleDateString("en", { month: "short", day: "numeric" }),
    open:   parseFloat(k[1]),
    high:   parseFloat(k[2]),
    low:    parseFloat(k[3]),
    close:  parseFloat(k[4]),
    volume: parseFloat(k[5]),
  };
}

/** Fetch historical klines via REST (returns null on failure) */
export async function fetchKlines(symbol, interval = "1d", limit = 181) {
  try {
    const r = await fetch(
      `${BINANCE_REST}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`
    );
    if (!r.ok) throw new Error("HTTP " + r.status);
    const raw = await r.json();
    return raw.map(parseKline);
  } catch (e) {
    console.warn("Binance REST klines error:", e.message);
    return null;
  }
}

/** Fetch 24-hour tickers for multiple symbols (returns null on failure) */
export async function fetch24hTickers(symbols) {
  try {
    const joined = symbols.map(s => `"${s}"`).join(",");
    const r = await fetch(`${BINANCE_REST}/ticker/24hr?symbols=[${joined}]`);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } catch (e) {
    console.warn("Binance REST ticker error:", e.message);
    return null;
  }
}
