# SVM Macro Dashboard v4.0
### Save Your Money – Macro

Crypto & Macro Analytics Platform im CoinGlass/Ray-Dalio-Stil.
Live-Daten via Binance WebSocket + REST (kostenlos, kein API-Key nötig).

## Schnellstart

  cd svm-macro-dashboard-v4
  npm install
  npm run dev

Browser: http://localhost:3000

## Reiter

  Dashboard          | Live Binance Preise, Fear & Greed, Top Movers
  Heatmap            | Market Cap Heatmap, Volume by Hour
  SuperChart         | Live Candles, RSI, MACD, CVD, Spot CVD, OI
  On-Chain           | MVRV, Pi Cycle, S2F, Price Models (Stub)
  Liq. Heatmap       | Liquidations-Heatmap Canvas (Stub)
  Liq. Map           | Liquidations-Profil Chart (Stub)
  Indikator Builder  | Formel-Editor
  Macro              | Eigene Indikatoren, Top-10 Coins
  Crash Radar        | Ray Dalio Macro Stress Monitor (NEU v4.0)

## Crash Radar (v4.0)

  Overview    : Spider Chart, Crash-Gauge 0-100%, Indikator-Bars, Early Warning
  Liquidity   : Fed+ECB+BOJ+PBOC Bilanzen, Net Liquidity, RRP+TGA
  Cycle & BTC : Macro-Cycle-Quadrant, BTC Macro Signal
  History     : VIX, Yield Curve, Credit Spreads, BTC vs S&P500

## Echtdaten Crash Radar (FRED API - kostenlos)

  Registrierung: https://fred.stlouisfed.org/docs/api/api_key.html
  Dann in CrashRadarPage.jsx die Funktion generateMacroData() durch
  echte FRED-Aufrufe ersetzen (VIXCLS, T10Y2Y, BAMLH0A0HYM2, M2SL, STLFSI4)
