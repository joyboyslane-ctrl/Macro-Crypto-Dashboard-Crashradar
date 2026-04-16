// src/pages/api/fred.js
// Server-seitiger Proxy für FRED API Calls
// Der Key bleibt sicher auf dem Server, kein CORS-Problem

const FRED_BASE = "https://api.stlouisfed.org/fred/series/observations";

export default async function handler(req, res) {
  const { seriesId, limit = 365 } = req.query;

  if (!seriesId) {
    return res.status(400).json({ error: "seriesId required" });
  }

  const API_KEY = process.env.FRED_API_KEY; // Server-seitig (kein NEXT_PUBLIC_)

  if (!API_KEY) {
    return res.status(500).json({ error: "FRED_API_KEY not configured" });
  }

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(limit) - 30);
  const startStr = startDate.toISOString().slice(0, 10);

  const url = `${FRED_BASE}?series_id=${seriesId}&api_key=${API_KEY}&file_type=json&sort_order=desc&limit=${limit}&observation_start=${startStr}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`FRED HTTP ${response.status}`);
    }
    const data = await response.json();

    if (data.error_message) {
      return res.status(400).json({ error: data.error_message });
    }

    // Parse + clean
    const observations = data.observations
      .filter(o => o.value !== ".")
      .map(o => ({ date: o.date, value: parseFloat(o.value) }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Cache 30 Minuten
    res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate");
    return res.status(200).json({ observations });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
