// ─── Mock Macro Data ─────────────────────────────────────────────────────────
// Fallback when FRED API key is not set or request fails.
// Identical output shape to what useFREDData() returns.

export function generateMockMacroData() {
  const now   = Date.now();
  const weeks = 52;

  const history = Array.from({ length: weeks }, (_, i) => {
    const t  = new Date(now - (weeks - i) * 7 * 86400e3);
    const wk = i / weeks;
    return {
      date:           t.toLocaleDateString("en", { month: "short", day: "numeric" }),
      vix:            12 + Math.sin(wk * Math.PI * 3) * 18 + Math.random() * 4 + wk * 8,
      creditSpread:   3.2 + Math.sin(wk * Math.PI * 2) * 2.1 + Math.random() * 0.4 + wk * 1.2,
      yieldSpread:    0.8 - wk * 1.9 + Math.sin(wk * Math.PI * 4) * 0.5 + Math.random() * 0.15,
      globalLiq:      100 + Math.sin(wk * Math.PI * 2 + 1) * 12 + wk * 8,
      m2Growth:       4.2 + Math.sin(wk * Math.PI * 3) * 3.1 + Math.random() * 0.5,
      fedBalance:     7.2 + wk * 0.4 + Math.sin(wk * Math.PI * 2) * 0.3,
      rrp:            0.5 + Math.sin(wk * Math.PI * 4) * 0.4 + Math.random() * 0.1,
      tga:            0.4 + Math.random() * 0.3,
      sp500:          4200 + wk * 800 + Math.sin(wk * Math.PI * 3) * 300 + Math.random() * 80,
      btc:            28000 + wk * 25000 + Math.sin(wk * Math.PI * 4) * 8000,
      financialStress:- 0.3 + Math.sin(wk * Math.PI * 3) * 0.8 + wk * 0.6 + Math.random() * 0.2,
    };
  });

  const last = history.at(-1);

  const vixScore       = clamp((last.vix - 12) / 48 * 100);
  const creditScore    = clamp((last.creditSpread - 2) / 8 * 100);
  const yieldScore     = clamp((-last.yieldSpread + 0.5) / 2.5 * 100);
  const liqScore       = clamp(100 - (last.globalLiq - 80) / 40 * 100);
  const bankingScore   = clamp((last.financialStress + 0.5) / 3 * 100);
  const qeScore        = clamp(60 - (last.m2Growth - 2) / 8 * 60);

  const globalNetLiq = last.fedBalance + 4.8 + 5.2 + 6.1 - last.rrp - last.tga;
  const prev5        = history.at(-6);
  const prevNetLiq   = prev5.fedBalance + 4.7 + 5.1 + 6.0 - prev5.rrp - prev5.tga;
  const liqTrend     = globalNetLiq > prevNetLiq + 0.15 ? "Expanding"
                     : globalNetLiq < prevNetLiq - 0.15 ? "Contracting" : "Neutral";
  const liqRegime    = liqTrend === "Expanding" ? "Risk-On" : liqTrend === "Contracting" ? "Risk-Off" : "Neutral";

  const gdpGrowth = 2.1 - (last.yieldSpread < 0 ? 0.8 : 0);
  const inflation  = last.m2Growth > 5 ? "High" : "Low";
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
  if (last.yieldSpread < -0.3)     warnings.push("Yield curve inverted");
  if (last.vix > 30)               warnings.push("VIX elevated");
  if (last.creditSpread > 6)       warnings.push("Credit spreads wide");
  if (liqTrend === "Contracting")  warnings.push("Liquidity tightening");
  if (last.financialStress > 1)    warnings.push("Banking stress high");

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
    last, history, radarData,
    vixScore, creditScore, yieldScore, liqScore, bankingScore, qeScore,
    globalNetLiq, liqTrend, liqRegime,
    gdpGrowth, inflation, growth, macroCycle,
    crashScore,
    warnings, earlyWarning,
    btcSignal,
  };
}

function clamp(v) { return Math.min(100, Math.max(0, v)); }
