"use client"

import { useState, useEffect, useRef } from "react"
import Image from "next/image"
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts"
import { ExternalLink, ChevronRight } from "lucide-react"
import {
  BioFrame, Trade, Position, CatState,
  getBtc, tickBtc, genFrame, nextState, signalTrade,
  STATE_META, txHash,
} from "@/lib/midas"

// ── seed ──────────────────────────────────────────────────────────────────────
function seedBio(): BioFrame[] {
  let s: CatState = "LOAF"
  return Array.from({ length: 80 }, (_, i) => {
    const h = new Date(Date.now() - (80 - i) * 8000).getHours()
    s = nextState(h, s)
    return { ...genFrame(s), timestamp: Date.now() - (80 - i) * 8000, state: s }
  })
}

function seedTrades(): Trade[] {
  const base = getBtc()
  const rows: [CatState, Trade["side"], number, string][] = [
    ["HUNTING_MODE",  "LONG",  10, "low crouch for ~90s. pupils dilated. entered long."],
    ["GROOMING",      "CLOSE", 10, "started grooming right after entry. took profit."],
    ["ZOOMIES_3AM",   "LONG",  20, "3:17am. absolute chaos. max size. no questions."],
    ["KNOCKING_OFF",  "SHORT",  5, "knocked the keyboard off the desk. short opened."],
    ["GROOMING",      "CLOSE",  5, "calm now. closed position. moved to food bowl."],
    ["CHIRPING",      "LONG",  10, "chirping at something on the window. long signal."],
    ["STARING_VOID",  "LONG",  15, "east wall. 11 minutes. unblinking. we trust."],
    ["AGITATED",      "SHORT",  5, "tail. the tail says everything."],
    ["GROOMING",      "CLOSE", 15, "settled down and started cleaning paw. closed."],
    ["LOAF",          "LONG",   5, "loaf position initiated. small long. respectful."],
    ["KNOCKING_OFF",  "SHORT",  5, "third item knocked off table. conviction short."],
  ]
  return rows.map(([state, side, lev, note], i) => {
    const p   = base + (Math.random() - 0.5) * 900
    const not = 120 + Math.random() * 600
    const sz  = +(not / p).toFixed(6)
    const isC = side === "CLOSE"
    const pP  = isC ? +(Math.random() * 28 - 6).toFixed(2) : undefined
    const pU  = pP !== undefined ? +(not * pP / 100).toFixed(2) : undefined
    const isL = side === "LONG"
    return {
      id: Math.random().toString(36).slice(2),
      timestamp: Date.now() - (rows.length - i) * 1_900_000 + Math.random() * 400_000,
      state, side, size: sz,
      notional: +not.toFixed(2),
      leverage: lev,
      entry: +p.toFixed(2),
      liqPrice: isL ? +(p * (1 - 0.95 / lev)).toFixed(2) : +(p * (1 + 0.95 / lev)).toFixed(2),
      pnlUsd: pU, pnlPct: pP,
      txHash: txHash(),
      note,
    }
  }).reverse()
}

function seedPos(): Position {
  const p = getBtc(), e = p - 240 + Math.random() * 160, lev = 10
  const not = 480, sz = +(not / e).toFixed(6)
  const uP = +((p - e) / e * 100 * lev).toFixed(2)
  return {
    side: "LONG", size: sz, entry: +e.toFixed(2),
    liqPrice: +(e * (1 - 0.95 / lev)).toFixed(2),
    leverage: lev, notional: not,
    unrealizedPnl: +(not * uP / 100).toFixed(2),
    unrealizedPct: uP,
    openedAt: Date.now() - 2_700_000,
  }
}

// ── utils ─────────────────────────────────────────────────────────────────────
const $$ = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 })
const ago = (ts: number) => {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ago`
}

// ── page ──────────────────────────────────────────────────────────────────────
export default function Page() {
  const [bio, setBio]       = useState<BioFrame[]>(seedBio)
  const [trades, setTrades] = useState<Trade[]>(seedTrades)
  const [state, setState]   = useState<CatState>("LOAF")
  const [btc, setBtc]       = useState(getBtc)
  const [btcHist, setBtcHist] = useState(() =>
    Array.from({ length: 60 }, (_, i) => ({ i, p: getBtc() + (Math.random() - 0.5) * 500 }))
  )
  const [pos, setPos]         = useState<Position | null>(seedPos)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [hovered, setHovered]   = useState<CatState | null>(null)
  const [funding]               = useState(+(Math.random() * 0.016 - 0.003).toFixed(4))
  const [battery, setBattery]   = useState(68)
  const stateRef = useRef(state)
  stateRef.current = state

  // realistic stats — modest, specific
  const stats = { pnl: 743.20, pct: 9.8, wins: 54, tradeCount: 11, sharpe: 1.14 }

  useEffect(() => {
    const iv = setInterval(() => {
      const newBtc = tickBtc()
      setBtc(newBtc)
      setBtcHist(p => [...p.slice(-80), { i: p.length, p: newBtc }])

      const h = new Date().getHours()
      const ns = nextState(h, stateRef.current)
      setState(ns)
      const fr = genFrame(ns)
      setBio(p => [...p.slice(-100), { ...fr, timestamp: Date.now(), state: ns }])

      setPos(p => {
        if (!p) return null
        const uP = +((newBtc - p.entry) / p.entry * 100 * p.leverage).toFixed(2)
        return { ...p, unrealizedPnl: +(p.notional * uP / 100).toFixed(2), unrealizedPct: uP }
      })

      if (Math.random() < 0.02) {
        const t = signalTrade(ns, !!pos)
        if (t) {
          setTrades(p => [t, ...p.slice(0, 49)])
          if (t.side === "LONG" || t.side === "SHORT") {
            setPos({ side: t.side, size: t.size, entry: t.entry, liqPrice: t.liqPrice,
              leverage: t.leverage, notional: t.notional,
              unrealizedPnl: 0, unrealizedPct: 0, openedAt: Date.now() })
          } else if (t.side === "CLOSE") {
            setPos(null)
          }
        }
      }

      setBattery(p => Math.max(10, p - (Math.random() < 0.04 ? 1 : 0)))
    }, 2000)
    return () => clearInterval(iv)
  }, [pos])

  const cur  = bio[bio.length - 1]
  const meta = STATE_META[state]
  const hrD  = bio.slice(-50).map((f, i) => ({ i, v: f.hr_bpm }))
  const acD  = bio.slice(-50).map((f, i) => ({ i, v: f.accel_rms }))
  const pChg = +((btc - 66_800) / 66_800 * 100).toFixed(2)
  const posC = pos?.side === "LONG" ? "#d4a843" : "#ff5555"

  return (
    <div style={{ minHeight: "100vh", padding: "24px", maxWidth: 1280, margin: "0 auto" }}>

      {/* ── TOP BAR ─────────────────────────────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Image src="/midas.png" alt="Midas" width={48} height={48} className="cat-ring"
            style={{ objectFit: "cover", width: 48, height: 48 }} />
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>
              <span className="gold">Midas</span>
              <span style={{ color: "#5a5248" }}> / BTC-PERP</span>
            </div>
            <div style={{ fontSize: 11, color: "#5a5248", marginTop: 2 }}>
              Hyperliquid · collar v2 ·{" "}
              <span className="live-dot" style={{ marginRight: 4 }} />
              <span style={{ color: "#4ade80" }}>online</span>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 12, color: "#5a5248" }}>
          <span>batt {battery}%</span>
          <span>ESP32-S3</span>
          <span>{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
        </div>
      </div>

      {/* ── MAIN GRID ───────────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16, marginBottom: 16 }}>

        {/* LEFT COLUMN */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          {/* Midas state card */}
          <div className="surface" style={{ padding: 16, borderColor: meta.color + "44" }}>
            <div style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
              Current State
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <span style={{ fontSize: 36 }}>{meta.emoji}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16, color: meta.color }}>{meta.label}</div>
                <div style={{ fontSize: 11, color: "#5a5248", marginTop: 2, fontStyle: "italic" }}>{meta.desc}</div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ fontSize: 11, color: "#5a5248" }}>signal</div>
              <span className="state-badge" style={{
                background: meta.signal === "HOLD" ? "#1e1c1a" : meta.signal === "LONG" ? "#d4a84318" : "#ff555518",
                color:      meta.signal === "HOLD" ? "#5a5248"  : meta.signal === "LONG" ? "#d4a843"   : "#ff5555",
                border:     `1px solid ${meta.signal === "HOLD" ? "#2a2520" : meta.signal === "LONG" ? "#d4a84350" : "#ff555550"}`,
              }}>
                {meta.signal}
              </span>
            </div>

            {/* state switcher */}
            <div style={{ borderTop: "1px solid #2a2520", marginTop: 12, paddingTop: 12 }}>
              <div style={{ fontSize: 11, color: "#3a3530", marginBottom: 8 }}>all states</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {(Object.entries(STATE_META) as [CatState, typeof STATE_META[CatState]][]).map(([s, m]) => (
                  <button key={s} className="state-pill"
                    onClick={() => setState(s)}
                    onMouseEnter={() => setHovered(s)}
                    onMouseLeave={() => setHovered(null)}
                    style={{
                      background: state === s ? m.color + "20" : "#1a1816",
                      color:      state === s ? m.color : "#5a5248",
                      border:     `1px solid ${state === s ? m.color + "55" : "#2a2520"}`,
                    }}>
                    {m.emoji} {m.label}
                  </button>
                ))}
              </div>
              {hovered && (
                <div style={{ fontSize: 11, color: "#8a7a6a", marginTop: 8, fontStyle: "italic" }}>
                  {STATE_META[hovered].desc}
                </div>
              )}
            </div>
          </div>

          {/* biometrics */}
          <div className="surface" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>
              Collar Telemetry
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                { label: "HR", val: `${cur?.hr_bpm ?? "--"} bpm`, sub: "MAX30102",
                  c: (cur?.hr_bpm ?? 0) > 190 ? "#ff5555" : (cur?.hr_bpm ?? 0) > 165 ? "#d4a843" : "#d8d0c8" },
                { label: "HRV", val: `${cur?.hrv_ms ?? "--"} ms`, sub: "sdnn",
                  c: (cur?.hrv_ms ?? 99) < 15 ? "#ff5555" : "#d8d0c8" },
                { label: "Accel", val: `${cur?.accel_rms?.toFixed(3) ?? "--"}g`, sub: "ICM-42688",
                  c: (cur?.accel_rms ?? 0) > 2.5 ? "#ff8c00" : "#d8d0c8" },
                { label: "Tail", val: `${cur?.tail_motion?.toFixed(1) ?? "--"}°/s`, sub: "gyro proxy",
                  c: (cur?.tail_motion ?? 0) > 60 ? "#ff5555" : "#d8d0c8" },
              ].map(s => (
                <div key={s.label}>
                  <div style={{ fontSize: 11, color: "#5a5248" }}>{s.label}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "monospace", color: s.c }}>{s.val}</div>
                  <div style={{ fontSize: 10, color: "#3a3530" }}>{s.sub}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12, fontSize: 12, color: "#5a5248" }}>
              purring: <span style={{ color: cur?.purr_detected ? "#4ade80" : "#5a5248" }}>
                {cur?.purr_detected ? "yes" : "no"}
              </span>
            </div>
          </div>

          {/* stats */}
          <div className="surface" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>
              All-Time Performance
            </div>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: "#5a5248" }}>Realized P&L</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#4ade80" }}>+{$$(stats.pnl)}</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
              <div>
                <div style={{ color: "#5a5248", fontSize: 11 }}>return</div>
                <div style={{ fontWeight: 600, color: "#4ade80" }}>+{stats.pct}%</div>
              </div>
              <div>
                <div style={{ color: "#5a5248", fontSize: 11 }}>win rate</div>
                <div style={{ fontWeight: 600 }}>{stats.wins}%</div>
              </div>
              <div>
                <div style={{ color: "#5a5248", fontSize: 11 }}>trades</div>
                <div style={{ fontWeight: 600 }}>{stats.tradeCount}</div>
              </div>
              <div>
                <div style={{ color: "#5a5248", fontSize: 11 }}>sharpe</div>
                <div style={{ fontWeight: 600 }}>{stats.sharpe}</div>
              </div>
            </div>
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #2a2520", fontSize: 11, color: "#3a3530", fontStyle: "italic" }}>
              sharpe adjusted for nap frequency
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          {/* BTC price */}
          <div className="surface" style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.08em" }}>BTC-PERP · Mark</div>
                <div style={{ fontSize: 34, fontWeight: 700, fontFamily: "monospace", letterSpacing: "-0.02em" }}>
                  {$$(btc)}
                </div>
                <div style={{ display: "flex", gap: 16, marginTop: 4, fontSize: 12 }}>
                  <span style={{ color: pChg >= 0 ? "#4ade80" : "#ff5555", fontWeight: 600 }}>
                    {pChg >= 0 ? "+" : ""}{pChg}% 24h
                  </span>
                  <span style={{ color: "#5a5248" }}>
                    funding <span style={{ color: funding >= 0 ? "#d4a843" : "#4ade80", fontWeight: 600 }}>
                      {funding >= 0 ? "+" : ""}{funding}%
                    </span>
                  </span>
                  <span style={{ color: "#5a5248" }}>
                    OI <span style={{ color: "#d8d0c8" }}>${(3.7 + Math.random() * 0.2).toFixed(2)}B</span>
                  </span>
                </div>
              </div>
              <div style={{ width: 180, height: 52 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={btcHist.slice(-30)}>
                    <defs>
                      <linearGradient id="btcG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={pChg >= 0 ? "#d4a843" : "#ff5555"} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={pChg >= 0 ? "#d4a843" : "#ff5555"} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="p" stroke={pChg >= 0 ? "#d4a843" : "#ff5555"}
                      strokeWidth={1.5} fill="url(#btcG)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* open position */}
          {pos ? (
            <div className="surface" style={{ padding: 16, borderColor: posC + "40" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.08em" }}>Open Position</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="tag" style={{ background: posC + "20", color: posC, border: `1px solid ${posC}44` }}>
                    {pos.side} {pos.leverage}x
                  </span>
                  <span style={{ fontSize: 11, color: "#5a5248" }}>Hyperliquid</span>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
                <div>
                  <div style={{ fontSize: 11, color: "#5a5248" }}>size</div>
                  <div style={{ fontWeight: 600, fontFamily: "monospace" }}>{pos.size} BTC</div>
                  <div style={{ fontSize: 11, color: "#5a5248" }}>{$$(pos.notional)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "#5a5248" }}>entry</div>
                  <div style={{ fontWeight: 600, fontFamily: "monospace" }}>{$$(pos.entry)}</div>
                  <div style={{ fontSize: 11, color: "#ff5555" }}>liq {$$(pos.liqPrice)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "#5a5248" }}>unrealized</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: pos.unrealizedPnl >= 0 ? "#4ade80" : "#ff5555" }}>
                    {pos.unrealizedPnl >= 0 ? "+" : ""}{$$(pos.unrealizedPnl)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "#5a5248" }}>roi</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: pos.unrealizedPct >= 0 ? "#4ade80" : "#ff5555" }}>
                    {pos.unrealizedPct >= 0 ? "+" : ""}{pos.unrealizedPct}%
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 10, fontSize: 11, color: "#3a3530" }}>
                opened {ago(pos.openedAt)}
              </div>
            </div>
          ) : (
            <div className="surface" style={{ padding: 16, textAlign: "center", color: "#5a5248", fontSize: 13 }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>😴</div>
              no open position — midas is watching
            </div>
          )}

          {/* hr + accel charts */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {[
              { label: "Heart Rate", color: "#d4a843", data: hrD, unit: "BPM", ref: 180, domain: [100, 240] as [number,number] },
              { label: "Movement",   color: "#ff8c00", data: acD, unit: "g",   ref: 2.5, domain: [0,   5]   as [number,number] },
            ].map(ch => (
              <div key={ch.label} className="surface" style={{ padding: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.06em" }}>{ch.label}</span>
                  <span style={{ fontSize: 11, color: ch.color, fontFamily: "monospace" }}>
                    {ch.data[ch.data.length-1]?.v?.toFixed(ch.unit==="g"?3:0)} {ch.unit}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={80}>
                  <AreaChart data={ch.data}>
                    <defs>
                      <linearGradient id={`g${ch.label}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={ch.color} stopOpacity={0.2} />
                        <stop offset="100%" stopColor={ch.color} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <YAxis domain={ch.domain} hide />
                    <Tooltip
                      contentStyle={{ background: "#181716", border: "1px solid #2a2520", borderRadius: 5, fontSize: 11 }}
                      formatter={(v: any) => [`${typeof v === "number" ? v.toFixed(ch.unit==="g"?3:0) : v} ${ch.unit}`]}
                      labelFormatter={() => ""} />
                    <ReferenceLine y={ch.ref} stroke={ch.color + "28"} strokeDasharray="3 3" />
                    <Area type="monotone" dataKey="v" stroke={ch.color} strokeWidth={1.5}
                      fill={`url(#g${ch.label})`} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ))}
          </div>

          {/* trade log */}
          <div className="surface" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: "#5a5248", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Trade Log · BTC-PERP
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#4ade80" }}>
                <span className="live-dot" />
                live
              </div>
            </div>
            <div style={{ maxHeight: 280, overflowY: "auto" }}>
              {trades.map(t => {
                const isOpen = t.side === "LONG" || t.side === "SHORT"
                const c = isOpen ? "#d4a843" : (t.pnlUsd ?? 0) >= 0 ? "#4ade80" : "#ff5555"
                const exp = expanded === t.id
                return (
                  <div key={t.id} className="trade-row" style={{ padding: "8px 6px", marginBottom: 2 }}
                    onClick={() => setExpanded(exp ? null : t.id)}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <ChevronRight size={12} style={{ color: "#3a3530", transform: exp ? "rotate(90deg)" : "none", transition: "transform 0.15s", flexShrink: 0 }} />
                      <span className="tag" style={{ background: c + "18", color: c, border: `1px solid ${c}30` }}>
                        {t.side === "CLOSE" ? "CLOSE" : t.side}
                      </span>
                      <span style={{ fontFamily: "monospace", fontSize: 12, color: "#8a7a6a" }}>{t.leverage}x</span>
                      <span style={{ fontFamily: "monospace", fontSize: 12 }}>{$$(t.entry)}</span>
                      {t.pnlUsd !== undefined && (
                        <span style={{ fontSize: 12, fontWeight: 600, color: t.pnlUsd >= 0 ? "#4ade80" : "#ff5555" }}>
                          {t.pnlUsd >= 0 ? "+" : ""}{$$(t.pnlUsd)}
                        </span>
                      )}
                      <span style={{ marginLeft: "auto", fontSize: 10, padding: "2px 7px", borderRadius: 4,
                        background: STATE_META[t.state].color + "18", color: STATE_META[t.state].color }}>
                        {STATE_META[t.state].emoji} {STATE_META[t.state].label}
                      </span>
                    </div>
                    {exp && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #2a2520", paddingLeft: 22 }}>
                        <div style={{ fontSize: 12, color: "#8a7a6a", fontStyle: "italic", marginBottom: 6 }}>
                          &ldquo;{t.note}&rdquo;
                        </div>
                        <div style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 11 }}>
                          <span style={{ fontFamily: "monospace", color: "#3a3530" }}>{t.txHash.slice(0, 14)}...{t.txHash.slice(-6)}</span>
                          <a href={`https://app.hyperliquid.xyz/explorer/tx/${t.txHash}`} target="_blank" rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            style={{ color: "#5a5248", display: "flex", alignItems: "center", gap: 3, textDecoration: "none" }}
                            onMouseEnter={e => (e.currentTarget.style.color = "#d4a843")}
                            onMouseLeave={e => (e.currentTarget.style.color = "#5a5248")}>
                            <ExternalLink size={10} /> hyperliquid
                          </a>
                          <span style={{ color: "#3a3530" }}>{ago(t.timestamp)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── TELEMETRY ───────────────────────────────────────────────────── */}
      <div className="surface" style={{ padding: 14, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 11, color: "#5a5248" }}>
          <span style={{ textTransform: "uppercase", letterSpacing: "0.08em" }}>MQTT · midas/biometrics</span>
          <span style={{ color: "#4ade80" }}>streaming</span>
        </div>
        <div className="tele">
          {cur && <>
            <span className="key">&quot;ts&quot;</span>:{cur.timestamp},{" "}
            <span className="key">&quot;hr_bpm&quot;</span>:<span className="num">{cur.hr_bpm}</span>,{" "}
            <span className="key">&quot;hrv_ms&quot;</span>:<span className="num">{cur.hrv_ms}</span>,{" "}
            <span className="key">&quot;accel_rms&quot;</span>:<span className="num">{cur.accel_rms}</span>,{" "}
            <span className="key">&quot;tail_motion&quot;</span>:<span className="num">{cur.tail_motion}</span>,{" "}
            <span className="key">&quot;purr&quot;</span>:<span className="bool">{cur.purr_detected.toString()}</span>,{" "}
            <span className="key">&quot;state&quot;</span>:<span className="str">&quot;{state}&quot;</span>,{" "}
            <span className="key">&quot;btc_mark&quot;</span>:<span className="num">{btc.toFixed(2)}</span>
            <span className="blink" style={{ color: "#3a3530" }}> █</span>
          </>}
        </div>
      </div>

      {/* ── FOOTER ──────────────────────────────────────────────────────── */}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#3a3530", flexWrap: "wrap", gap: 8 }}>
        <span>ESP32-S3 · ICM-42688-P · MAX30102 · INMP441 · Hyperliquid Mainnet</span>
        <span>not financial advice. midas is a cat.</span>
      </div>
    </div>
  )
}
