// ─── useFREDData ──────────────────────────────────────────────────────────────
// React hook that fetches all FRED series needed for the Crash Radar,
// merges them into the same shape as generateMacroData(),
// and falls back to mock data when API key is missing or request fails.
//
// Usage:
//   const { data, loading, error, lastUpdated, refresh } = useFREDData();

import { useState, useEffect, useCallback } from "react";
import {
  fetchFREDSeries,
  fetchFREDMultiple,
  alignSeries,
  toTrillions,
  bToTrillions,
  computeM2Growth,
} from "@/lib/fredApi";
import { generateMockMacroData } from "@/lib/macroMock";

// ── FRED series IDs ──────────────────────────────────────────────────────────
const FRED_SERIES = {
  vix:            "VIXCLS",         // VIX (daily)
  yieldSpread:    "T10Y2Y",         // 10Y-2Y (daily)
  creditSpread:   "BAMLH0A0HYM2",  // HY OAS spread (daily)
  financialStress:"STLFSI4",        // St. Louis FSI (weekly)
  fedBalanceRaw:  "WALCL",          // Fed assets in $M (weekly)
  rrpRaw:         "RRPONTSYD",      // Overnight RRP in $B (daily)
  tgaRaw:         "WTREGEN",        // TGA at Fed in $M (weekly)
  sp500:          "SP500",          // S&P 500 (daily)
};

// M2 fetched separately (monthly, needs YoY calc)
const M2_SERIES = "M2SL";

// Cache so we don't re-fetch on every tab switch (TTL: 30 minutes)
let _cache = null;
let _cacheTime = 0;
const CACHE_TTL_MS = 30 * 60 * 1000;

export default function useFREDData() {
  const [data,        setData]        = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState(null);
  const [isMock,      setIsMock]      = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);

    // Return cache if still fresh
    if (!forceRefresh && _cache && Date.now() - _cacheTime < CACHE_TTL_MS) {
      setData(_cache);
      setIsMock(false);
      setLastUpdated(new Date(_cacheTime).toLocaleTimeString("de-DE"));
      setLoading(false);
      return;
    }

    try {
      // ── Fetch all series in parallel ────────────────────────────────────
      const [rawSeries, m2Series] = await Promise.all([
        fetchFREDMultiple(FRED_SERIES),
        fetchFREDSeries(M2_SERIES, 400, "m"), // 400 months = ~33 years
      ]);

      // Check if any critical series failed
      const criticalFailed = ["vix","yieldSpread","creditSpread"].some(k => !rawSeries[k]);
      if (criticalFailed) {
        throw new Error("Critical FRED series failed to load (VIX / Yield / Credit)");
      }

      // ── Compute M2 YoY growth ────────────────────────────────────────────
      const m2Growth = computeM2Growth(m2Series) ?? 3.5;

      // ── Align all daily/weekly series to common dates ────────────────────
      const merged = alignSeries({
        vix:            rawSeries.vix,
        yieldSpread:    rawSeries.yieldSpread,
        creditSpread:   rawSeries.creditSpread,
        financialStress:rawSeries.financialStress,
        fedBalanceRaw:  rawSeries.fedBalanceRaw,
        rrpRaw:         rawSeries.rrpRaw,
        tgaRaw:         rawSeries.tgaRaw,
        sp500:          rawSeries.sp500,
      });

      // ── Convert units + add derived fields ──────────────────────────────
      // Keep last 365 data points for charts
      const history = merged.slice(-365).map(row => ({
        date:           formatDate(row.date),
        vix:            row.vix            ?? null,
        yieldSpread:    row.yieldSpread    ?? null,
        creditSpread:   row.creditSpread   ?? null,
        financialStress:row.financialStress ?? null,
        fedBalance:     toTrillions(row.fedBalanceRaw),  // $T
        rrp:            bToTrillions(row.rrpRaw),        // $T
        tga:            toTrillions(row.tgaRaw),         // $T
        sp500:          row.sp500          ?? null,
        m2Growth:       m2Growth,
        // BTC will be filled from Binance ticker (passed in from parent)
        btc:            null,
        // globalLiq proxy for legacy chart key
        globalLiq:      toTrillions(row.fedBalanceRaw) != null
                        ? toTrillions(row.fedBalanceRaw) + 4.8 + 5.2 + 6.1
                        : null,
      })).filter(row => row.vix !== null); // remove rows with no VIX data

      const last = history.at(-1);

      // ── Compute all scores + signals ─────────────────────────────────────
      const result = computeScores(last, history, m2Growth);

      _cache     = result;
      _cacheTime = Date.now();

      setData(result);
      setIsMock(false);
      setLastUpdated(new Date().toLocaleTimeString("de-DE") + " (FRED live)");
      setLoading(false);

    } catch (err) {
      console.error("[FRED] Load error, falling back to mock:", err.message);
      setError(`FRED Fehler: ${err.message} — Mock-Daten werden verwendet`);
      setData(generateMockMacroData());
      setIsMock(true);
      setLastUpdated("Mock (FRED error)");
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { data, loading, error, isMock, lastUpdated, refresh: () => load(true) };
}

// ── Score computation (same logic as generateMockMacroData) ──────────────────
function computeScores(last, history, m2Growth) {
  if (!last) return generateMockMacroData();

  const vixScore       = clamp((last.vix - 12) / 48 * 100);
  const creditScore    = clamp((last.creditSpread - 2) / 8 * 100);
  const yieldScore     = clamp((-last.yieldSpread + 0.5) / 2.5 * 100);
  const liqScore       = clamp(100 - ((last.globalLiq ?? 21) - 80) / 40 * 100);
  const bankingScore   = clamp(((last.financialStress ?? 0) + 0.5) / 3 * 100);
  const qeScore        = clamp(60 - (m2Growth - 2) / 8 * 60);

  const globalNetLiq = (last.fedBalance ?? 7) + 4.8 + 5.2 + 6.1 - (last.rrp ?? 0.5) - (last.tga ?? 0.4);
  const prev5        = history.at(-6) ?? history.at(0);
  const prevNetLiq   = (prev5?.fedBalance ?? 7) + 4.8 + 5.2 + 6.1 - (prev5?.rrp ?? 0.5) - (prev5?.tga ?? 0.4);
  const liqTrend     = globalNetLiq > prevNetLiq + 0.15 ? "Expanding"
                     : globalNetLiq < prevNetLiq - 0.15 ? "Contracting" : "Neutral";
  const liqRegime    = liqTrend === "Expanding" ? "Risk-On" : liqTrend === "Contracting" ? "Risk-Off" : "Neutral";

  const gdpGrowth = 2.1 - (last.yieldSpread < 0 ? 0.8 : 0);
  const inflation  = m2Growth > 5 ? "High" : "Low";
  const growth     = gdpGrowth > 1.5 ? "High" : "Low";
  const macroCycle = growth === "High" && inflation === "Low"  ? "Goldilocks"
                   : growth === "High" && inflation === "High" ? "Reflation"
                   : growth === "Low"  && inflation === "High" ? "Stagflation"
                   :                                             "Deflation";

  const crashScore = Math.round(
    vixScore * 0.28 + creditScore * 0.22 + yieldScore * 0.20 +
    liqScore * 0.18 + bankingScore * 0.12
  );

  const warnings = [];
  if ((last.yieldSpread ?? 0) < -0.3)          warnings.push("Yield curve inverted");
  if ((last.vix ?? 0) > 30)                    warnings.push("VIX elevated");
  if ((last.creditSpread ?? 0) > 6)            warnings.push("Credit spreads wide");
  if (liqTrend === "Contracting")              warnings.push("Liquidity tightening");
  if ((last.financialStress ?? 0) > 1)         warnings.push("Banking stress high");

  const earlyWarning = warnings.length >= 4 ? "High Risk"
                     : warnings.length >= 3 ? "Warning"
                     : warnings.length >= 2 ? "Watch"
                     : "Normal";

  const btcSignal = liqRegime === "Risk-On" && crashScore < 45 ? "Bullish"
                  : liqRegime === "Risk-Off" || crashScore > 65 ? "Bearish"
                  : "Sideways";

  const radarData = [
    { axis: "VIX",         score: vixScore     },
    { axis: "Banking",     score: bankingScore  },
    { axis: "Liquidity",   score: liqScore      },
    { axis: "Yield Crv.",  score: yieldScore    },
    { axis: "Credit Sprd", score: creditScore   },
    { axis: "QE/QT",       score: qeScore       },
  ];

  return {
    last: { ...last, m2Growth },
    history,
    radarData,
    vixScore, creditScore, yieldScore, liqScore, bankingScore, qeScore,
    globalNetLiq, liqTrend, liqRegime,
    gdpGrowth, inflation, growth, macroCycle,
    crashScore,
    warnings, earlyWarning,
    btcSignal,
  };
}

function clamp(v) { return Math.min(100, Math.max(0, v)); }

function formatDate(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  return d.toLocaleDateString("en", { month: "short", day: "numeric" });
}
