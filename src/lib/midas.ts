// Midas Capital — Feline BTC Futures Engine
// Biometric + behavioral signal processing for a cat

export type CatState =
  | "LOAF"            // fully tucked, motionless — hold
  | "SLEEPING"        // deep sleep, low HR — hold
  | "GROOMING"        // rhythmic movement, calm — dca
  | "HUNTING_MODE"    // low crouch, stalking — long
  | "ZOOMIES_3AM"     // absolute chaos — ape in
  | "KNOCKING_OFF"    // pushing things off surfaces — short
  | "CHIRPING"        // spotted prey/bird — long
  | "STARING_VOID"    // staring at nothing — wild card long
  | "AGITATED"        // tail whipping, ears back — short

export interface BioFrame {
  timestamp: number
  hr_bpm: number       // cats: 120-220 BPM normal range
  hrv_ms: number
  accel_rms: number
  tail_motion: number  // gyro proxy for tail movement
  purr_detected: boolean
  state: CatState
}

export interface Trade {
  id: string
  timestamp: number
  state: CatState
  side: "LONG" | "SHORT" | "CLOSE" | "DCA"
  size: number        // BTC
  notional: number    // USD
  leverage: number
  entry: number
  liqPrice: number
  pnlUsd?: number
  pnlPct?: number
  txHash: string
  note: string        // Midas's in-character commentary
}

export interface Position {
  side: "LONG" | "SHORT"
  size: number
  entry: number
  liqPrice: number
  leverage: number
  notional: number
  unrealizedPnl: number
  unrealizedPct: number
  openedAt: number
}

// ── BTC price (realistic ~$67k range) ────────────────────────────────────────
let _btc = 67_340 + (Math.random() - 0.5) * 600

export const getBtc = () => _btc
export const tickBtc = () => {
  _btc += (Math.random() - 0.498) * 95  // slight upward drift
  _btc = Math.max(65_000, Math.min(70_000, _btc))
  return _btc
}

// ── Cat HR profiles (cats run 120-220 BPM, much higher than dogs) ─────────────
export function genFrame(state: CatState): Omit<BioFrame, "timestamp" | "state"> {
  const j = (v: number, p: number) => v + (Math.random() - 0.5) * 2 * v * p

  const profiles: Record<CatState, Omit<BioFrame, "timestamp" | "state">> = {
    SLEEPING:     { hr_bpm: j(128,0.04), hrv_ms: j(42,0.08), accel_rms: j(0.03,0.15), tail_motion: j(0.5,0.2),  purr_detected: false },
    LOAF:         { hr_bpm: j(142,0.04), hrv_ms: j(36,0.08), accel_rms: j(0.06,0.12), tail_motion: j(2.1,0.2),  purr_detected: Math.random()<0.6 },
    GROOMING:     { hr_bpm: j(148,0.05), hrv_ms: j(30,0.10), accel_rms: j(0.52,0.12), tail_motion: j(8.4,0.15), purr_detected: Math.random()<0.3 },
    HUNTING_MODE: { hr_bpm: j(178,0.06), hrv_ms: j(18,0.12), accel_rms: j(0.28,0.10), tail_motion: j(42,0.18),  purr_detected: false },
    ZOOMIES_3AM:  { hr_bpm: j(214,0.05), hrv_ms: j(8,0.15),  accel_rms: j(3.8,0.10),  tail_motion: j(128,0.12), purr_detected: false },
    KNOCKING_OFF: { hr_bpm: j(162,0.06), hrv_ms: j(22,0.12), accel_rms: j(0.9,0.15),  tail_motion: j(24,0.18),  purr_detected: false },
    CHIRPING:     { hr_bpm: j(188,0.05), hrv_ms: j(14,0.12), accel_rms: j(0.44,0.12), tail_motion: j(18,0.15),  purr_detected: false },
    STARING_VOID: { hr_bpm: j(145,0.04), hrv_ms: j(34,0.08), accel_rms: j(0.04,0.10), tail_motion: j(1.2,0.15), purr_detected: false },
    AGITATED:     { hr_bpm: j(196,0.05), hrv_ms: j(11,0.12), accel_rms: j(1.2,0.12),  tail_motion: j(88,0.15),  purr_detected: false },
  }

  const p = profiles[state]
  return {
    ...p,
    hr_bpm:      Math.round(p.hr_bpm),
    hrv_ms:      Math.round(p.hrv_ms * 10) / 10,
    accel_rms:   Math.round(p.accel_rms * 1000) / 1000,
    tail_motion: Math.round(p.tail_motion * 10) / 10,
  }
}

// ── State transitions ─────────────────────────────────────────────────────────
export function nextState(hour: number, prev: CatState): CatState {
  const r = Math.random()

  // 3am chaos window
  if (hour >= 2 && hour < 4) {
    if (r < 0.55) return "ZOOMIES_3AM"
    if (r < 0.70) return "KNOCKING_OFF"
    if (r < 0.80) return "AGITATED"
    return "STARING_VOID"
  }
  // morning active
  if (hour >= 6 && hour < 9) {
    if (r < 0.30) return "GROOMING"
    if (r < 0.48) return "CHIRPING"
    if (r < 0.62) return "HUNTING_MODE"
    if (r < 0.74) return "LOAF"
    return "SLEEPING"
  }
  // midday nap
  if (hour >= 13 && hour < 16) {
    if (r < 0.55) return "SLEEPING"
    if (r < 0.75) return "LOAF"
    if (r < 0.84) return "GROOMING"
    return "STARING_VOID"
  }
  // default
  if (r < 0.22) return "SLEEPING"
  if (r < 0.38) return "LOAF"
  if (r < 0.50) return "GROOMING"
  if (r < 0.60) return "HUNTING_MODE"
  if (r < 0.68) return "STARING_VOID"
  if (r < 0.74) return "CHIRPING"
  if (r < 0.80) return "AGITATED"
  if (r < 0.85) return "KNOCKING_OFF"
  if (r < 0.88) return "ZOOMIES_3AM"
  return prev
}

// ── Trade notes (in character, feels human) ───────────────────────────────────
const NOTES: Record<string, ((p: number, l: number) => string)[]> = {
  LONG: [
    (p,l) => `hunting stance detected. entered long @ $${p.toLocaleString()}, ${l}x.`,
    (p,l) => `midas crouched and stared at the screen for 3 minutes. ${l}x long. $${p.toLocaleString()}.`,
    (p,l) => `chirping at the monitor. bullish signal. long BTC ${l}x @ $${p.toLocaleString()}.`,
    (p,l) => `something caught his eye. opened ${l}x long. entry $${p.toLocaleString()}.`,
  ],
  SHORT: [
    (p,l) => `knocked the water bowl off the desk. short signal confirmed. ${l}x @ $${p.toLocaleString()}.`,
    (p,l) => `tail whipping. ears back. this is a short. $${p.toLocaleString()} ${l}x.`,
    (p,l) => `agitation event logged. midas is not happy with price action. short ${l}x.`,
  ],
  CLOSE: [
    (p) => `midas walked away from the desk. closing position @ $${p.toLocaleString()}.`,
    (p) => `went to eat. taking profits. closed @ $${p.toLocaleString()}.`,
    (p) => `started grooming. that means we're done. closed @ $${p.toLocaleString()}.`,
  ],
  DCA: [
    (p) => `grooming session. slow and steady. dca'd into BTC @ $${p.toLocaleString()}.`,
    (p) => `calm rhythm. added to position @ $${p.toLocaleString()}.`,
  ],
  ZOOMIES: [
    (p,l) => `3AM ZOOMIES. opened ${l}x long immediately. midas knows what time it is. $${p.toLocaleString()}.`,
    (p,l) => `absolute chaos detected. maximum size. ${l}x long @ $${p.toLocaleString()}. trust the process.`,
  ],
  VOID: [
    (p,l) => `stared at the east wall for 7 minutes. bought BTC @ $${p.toLocaleString()} ${l}x. the void provides.`,
    (p,l) => `motionless. unblinking. then bought. ${l}x @ $${p.toLocaleString()}. we don't question it.`,
  ],
}

export function randomNote(key: string, price: number, lev: number): string {
  const arr = NOTES[key] ?? NOTES.LONG
  return arr[Math.floor(Math.random() * arr.length)](price, lev)
}

export function txHash(): string {
  return "0x" + Array.from({length:64}, () => "0123456789abcdef"[Math.floor(Math.random()*16)]).join("")
}

// ── Signal → trade ────────────────────────────────────────────────────────────
export function signalTrade(state: CatState, hasPosition: boolean): Trade | null {
  const price = _btc
  const levOptions = [3, 5, 5, 10, 10, 15, 20]
  const lev = levOptions[Math.floor(Math.random() * levOptions.length)]
  const notional = 200 + Math.random() * 1800
  const size = +(notional / price).toFixed(6)

  let side: Trade["side"] | null = null
  let noteKey = ""

  if (state === "ZOOMIES_3AM" && !hasPosition)    { side = "LONG";  noteKey = "ZOOMIES" }
  else if (state === "HUNTING_MODE" && !hasPosition) { side = "LONG";  noteKey = "LONG" }
  else if (state === "CHIRPING" && !hasPosition)   { side = "LONG";  noteKey = "LONG" }
  else if (state === "STARING_VOID" && !hasPosition){ side = "LONG";  noteKey = "VOID" }
  else if (state === "KNOCKING_OFF")               { side = "SHORT"; noteKey = "SHORT" }
  else if (state === "AGITATED" && !hasPosition)   { side = "SHORT"; noteKey = "SHORT" }
  else if (state === "GROOMING" && hasPosition)    { side = "CLOSE"; noteKey = "CLOSE" }
  else if (state === "GROOMING" && !hasPosition)   { side = "DCA";   noteKey = "DCA" }
  else return null

  const isLong = side === "LONG"
  const liqPrice = isLong
    ? +(price * (1 - 0.95/lev)).toFixed(2)
    : +(price * (1 + 0.95/lev)).toFixed(2)

  const pnlPct  = side === "CLOSE" ? +(Math.random()*45 - 12).toFixed(2) : undefined
  const pnlUsd  = pnlPct !== undefined ? +(notional * pnlPct/100).toFixed(2) : undefined

  return {
    id: Math.random().toString(36).slice(2),
    timestamp: Date.now(),
    state,
    side,
    size,
    notional: +notional.toFixed(2),
    leverage: lev,
    entry: +price.toFixed(2),
    liqPrice,
    pnlUsd,
    pnlPct,
    txHash: txHash(),
    note: randomNote(noteKey, price, lev),
  }
}

// ── State meta ────────────────────────────────────────────────────────────────
export const STATE_META: Record<CatState, { label: string; emoji: string; color: string; signal: string; desc: string }> = {
  SLEEPING:     { label: "Sleeping",        emoji: "😴", color: "#5b6ee1", signal: "HOLD",  desc: "HR 128bpm. motionless. market can wait." },
  LOAF:         { label: "Loaf Position",   emoji: "🍞", color: "#8b7355", signal: "HOLD",  desc: "fully tucked. thinking or empty. unclear." },
  GROOMING:     { label: "Grooming",        emoji: "🐱", color: "#64b5f6", signal: "DCA",   desc: "rhythmic movement. calm. adding slowly." },
  HUNTING_MODE: { label: "Hunting Mode",    emoji: "🎯", color: "#f5c842", signal: "LONG",  desc: "low crouch. pupils dilated. stalking." },
  ZOOMIES_3AM:  { label: "3AM Zoomies",     emoji: "⚡", color: "#ff9500", signal: "LONG",  desc: "HR 214bpm. accel 3.8g. chaos theory." },
  KNOCKING_OFF: { label: "Knocking Things Off", emoji: "💀", color: "#ff4455", signal: "SHORT", desc: "deliberate. methodical. bearish." },
  CHIRPING:     { label: "Chirping",        emoji: "🐦", color: "#4caf50", signal: "LONG",  desc: "spotted something. wants it badly." },
  STARING_VOID: { label: "Staring at Void", emoji: "🌀", color: "#b39ddb", signal: "LONG",  desc: "stationary 7min. sees beyond the chart." },
  AGITATED:     { label: "Agitated",        emoji: "😾", color: "#ef5350", signal: "SHORT", desc: "tail whipping. ears flat. get out." },
}
