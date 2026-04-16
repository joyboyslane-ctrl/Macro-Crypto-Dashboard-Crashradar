// ─── FRED API – via Next.js server-side proxy ─────────────────────────────────
// Calls gehen an /api/fred (src/pages/api/fred.js) statt direkt an FRED.
// So wird CORS vermieden und der API Key bleibt sicher auf dem Server.
//
// .env.local braucht jetzt:
//   FRED_API_KEY=dein_key   (OHNE NEXT_PUBLIC_ prefix!)

export async function fetchFREDSeries(seriesId, limit = 365) {
  try {
    const res = await fetch(`/api/fred?seriesId=${seriesId}&limit=${limit}`);
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    const data = await res.json();
    return data.observations ?? null;
  } catch (e) {
    console.warn(`[FRED proxy] ${seriesId} failed:`, e.message);
    return null;
  }
}

export async function fetchFREDMultiple(seriesMap) {
  const entries = Object.entries(seriesMap);
  const results = await Promise.allSettled(
    entries.map(([, seriesId]) => fetchFREDSeries(seriesId))
  );
  const out = {};
  entries.forEach(([key], i) => {
    out[key] = results[i].status === "fulfilled" ? results[i].value : null;
  });
  return out;
}

export function alignSeries(seriesMap) {
  const allDates = new Set();
  Object.values(seriesMap).forEach(arr => {
    if (arr) arr.forEach(o => allDates.add(o.date));
  });
  const sortedDates = Array.from(allDates).sort();
  const lookups = {};
  Object.entries(seriesMap).forEach(([key, arr]) => {
    lookups[key] = {};
    if (arr) arr.forEach(o => { lookups[key][o.date] = o.value; });
  });
  const lastSeen = {};
  return sortedDates.map(date => {
    const row = { date };
    Object.keys(seriesMap).forEach(key => {
      if (lookups[key][date] !== undefined) lastSeen[key] = lookups[key][date];
      row[key] = lastSeen[key] ?? null;
    });
    return row;
  });
}

export const toTrillions  = v => v != null ? +(v / 1_000_000).toFixed(3) : null;
export const bToTrillions = v => v != null ? +(v / 1_000).toFixed(3) : null;

export function computeM2Growth(m2Series) {
  if (!m2Series || m2Series.length < 13) return null;
  const len  = m2Series.length;
  const curr = m2Series[len - 1]?.value;
  const prev = m2Series[Math.max(0, len - 13)]?.value;
  if (!curr || !prev) return null;
  return +((curr / prev - 1) * 100).toFixed(2);
}
