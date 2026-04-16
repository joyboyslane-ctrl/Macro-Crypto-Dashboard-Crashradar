// ─── Formatting helpers ───────────────────────────────────────────────────────

/** Format a number with thousand separators, optional decimals */
export const fmt = (n, dec = 0) =>
  n?.toLocaleString("en-US", { maximumFractionDigits: dec });

/** Format a large USD number as $1.23B / $456M / $1,234 */
export const fmtUSD = (n) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B`
  : n >= 1e6 ? `$${(n / 1e6).toFixed(0)}M`
  : `$${fmt(n)}`;

/** Format OI / volume as $1.23B or $456M */
export const fmtOI = (v) =>
  v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : (v / 1e6).toFixed(0) + "M";

/** Format a price depending on magnitude */
export const fmtPrice = (v) =>
  v == null ? "–" : v < 1 ? v.toFixed(4) : fmt(v, 0);
