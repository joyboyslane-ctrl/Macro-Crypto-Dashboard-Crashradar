import { useState, useEffect, useRef } from "react";
import { BINANCE_WS, fetchKlines } from "@/lib/binance";

/**
 * Loads historical klines via REST then subscribes to the live kline WebSocket.
 *
 * @param {string} symbol   - Binance symbol, e.g. "BTCUSDT"
 * @param {string} interval - Binance interval string, e.g. "1d", "1h", "15m"
 * @param {number} limit    - Number of historical candles to fetch (max 1000)
 * @returns {{ candles, loading, error, connected }}
 */
export default function useBinanceKlines(
  symbol   = "BTCUSDT",
  interval = "1d",
  limit    = 181
) {
  const [candles,   setCandles]   = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setCandles(null);

    // ── 1. Historical snapshot via REST ──────────────────────────────────────
    fetchKlines(symbol, interval, limit).then(data => {
      if (cancelled) return;
      if (data) {
        setCandles(data);
        setError(null);
      } else {
        setError("Binance REST failed – using mock data");
      }
      setLoading(false);
    });

    // ── 2. Live kline stream via WebSocket ───────────────────────────────────
    const streamName = `${symbol.toLowerCase()}@kline_${interval}`;
    const ws = new WebSocket(`${BINANCE_WS}?streams=${streamName}`);
    wsRef.current = ws;

    ws.onopen  = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => {
      setConnected(false);
      setError(prev => prev || "WebSocket error");
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        const k   = msg.data?.k;
        if (!k) return;

        const updated = {
          time:   k.t,
          date:   new Date(k.t).toLocaleDateString("en", { month: "short", day: "numeric" }),
          open:   parseFloat(k.o),
          high:   parseFloat(k.h),
          low:    parseFloat(k.l),
          close:  parseFloat(k.c),
          volume: parseFloat(k.v),
        };

        setCandles(prev => {
          if (!prev) return prev;
          const last = prev[prev.length - 1];
          if (last && last.time === updated.time) {
            // Update the current (open) candle in-place
            return [...prev.slice(0, -1), updated];
          } else if (k.x) {
            // Candle closed → slide the window forward
            return [...prev.slice(1), updated];
          }
          return prev;
        });
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      cancelled = true;
      ws.close();
    };
  }, [symbol, interval, limit]);

  return { candles, loading, error, connected };
}
