import { useState, useEffect, useRef } from "react";
import { BINANCE_WS, SYMBOL_MAP, fetch24hTickers } from "@/lib/binance";

/**
 * Streams real-time 24h ticker data for all coins in SYMBOL_MAP.
 * Starts with a REST snapshot, then updates via WebSocket miniTicker.
 *
 * @returns {{ tickers: Record<string,{price,change}>, connected: boolean }}
 */
export default function useBinanceTicker() {
  const [tickers,   setTickers]   = useState({});
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    // ── 1. REST snapshot ─────────────────────────────────────────────────────
    const symbols = Object.values(SYMBOL_MAP);
    fetch24hTickers(symbols).then(data => {
      if (!data) return;
      const map = {};
      data.forEach(t => {
        const coin = Object.entries(SYMBOL_MAP).find(([, s]) => s === t.symbol)?.[0];
        if (coin) {
          map[coin] = {
            price:  parseFloat(t.lastPrice),
            change: parseFloat(t.priceChangePercent),
          };
        }
      });
      setTickers(map);
    });

    // ── 2. Live miniTicker stream ─────────────────────────────────────────────
    const streams = symbols
      .map(s => `${s.toLowerCase()}@miniTicker`)
      .join("/");

    const ws = new WebSocket(`${BINANCE_WS}?streams=${streams}`);
    wsRef.current = ws;

    ws.onopen  = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (evt) => {
      try {
        const msg  = JSON.parse(evt.data);
        const t    = msg.data;
        if (!t?.s) return;
        const coin = Object.entries(SYMBOL_MAP).find(([, s]) => s === t.s)?.[0];
        if (!coin) return;
        setTickers(prev => ({
          ...prev,
          [coin]: {
            price:  parseFloat(t.c),
            change: +((parseFloat(t.c) - parseFloat(t.o)) / parseFloat(t.o) * 100).toFixed(2),
          },
        }));
      } catch {
        // Ignore parse errors
      }
    };

    return () => ws.close();
  }, []);

  return { tickers, connected };
}
