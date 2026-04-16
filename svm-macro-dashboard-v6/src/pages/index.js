import { useState } from "react";
import T from "@/lib/theme";
import TopBar   from "@/components/TopBar";
import TickerBar from "@/components/TickerBar";
import useBinanceTicker from "@/hooks/useBinanceTicker";

// Pages
import DashboardPage       from "@/pages/dashboard/DashboardPage";
import HeatmapPage         from "@/pages/HeatmapPage";
import SuperChartPage      from "@/pages/superchart/SuperChartPage";
import OnChainPage         from "@/pages/onchain/OnChainPage";
import IndicatorBuilderPage from "@/pages/IndicatorBuilderPage";
import MacroPage           from "@/pages/macro/MacroPage";
import CrashRadarPage      from "@/pages/crash-radar/CrashRadarPage";
import { LiquidationHeatmapPage, LiquidationMapPage } from "@/pages/liquidations/LiquidationPages";

export default function Home() {
  const [page, setPage] = useState("Dashboard");
  const { tickers }     = useBinanceTicker();

  const PAGES = {
    "Dashboard":          <DashboardPage tickers={tickers} />,
    "Heatmap":            <HeatmapPage   tickers={tickers} />,
    "SuperChart":         <SuperChartPage />,
    "On-Chain":           <OnChainPage />,
    "Liq. Heatmap":       <LiquidationHeatmapPage />,
    "Liq. Map":           <LiquidationMapPage />,
    "Indikator Builder":  <IndicatorBuilderPage />,
    "Macro":              <MacroPage />,
    "Crash Radar":        <CrashRadarPage />,
  };

  return (
    <div style={{ minHeight: "100vh", background: T.bg0, color: T.text0 }}>
      <TopBar   tickers={tickers} page={page} setPage={setPage} />
      <TickerBar tickers={tickers} />
      <main style={{ maxWidth: 1600, margin: "0 auto" }}>
        {PAGES[page]}
      </main>
    </div>
  );
}
