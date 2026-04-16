// ─── Shared UI building blocks ───────────────────────────────────────────────
import T from "@/lib/theme";

export function Tag({ children, color = T.text2, bg = T.bg3 }) {
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, color, background: bg,
      padding: "2px 7px", borderRadius: 4, letterSpacing: "0.06em",
    }}>
      {children}
    </span>
  );
}

export function PriceChange({ val }) {
  const pos = val >= 0;
  return (
    <span style={{ color: pos ? T.green : T.red, fontWeight: 700, fontSize: 13 }}>
      {pos ? "▲" : "▼"} {Math.abs(val).toFixed(2)}%
    </span>
  );
}

export function Card({ children, style = {}, glow }) {
  return (
    <div style={{
      background: T.bg2,
      border:     `1px solid ${T.border}`,
      borderRadius: 12,
      boxShadow: glow ? `0 0 24px ${T.green}18` : "none",
      ...style,
    }}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, sub }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h2 style={{
        margin: 0, fontSize: 18, fontWeight: 800, color: T.text0,
        letterSpacing: "-0.03em", fontFamily: "'DM Mono', monospace",
      }}>
        {children}
      </h2>
      {sub && <p style={{ margin: "4px 0 0", fontSize: 12, color: T.text2 }}>{sub}</p>}
    </div>
  );
}
