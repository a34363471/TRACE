// A simple synthesised music bed, made on this computer (not a licensed track; the video note says so).
// promo: 120 BPM beat (kick, off-beat hat, bass, 16th arp, pad) + a whoosh and hit on every section change + ticks on list items.
// stage: a quiet pad only, used when there is no voice-over so the video is not silent.
import fs from 'node:fs'

const SR = 44100
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

export function makeMusic({ duration, mode = 'promo', cuts = [], ticks = [], bpm = 120, seed = 7 }) {
  const n = Math.ceil((duration + 0.5) * SR), mix = new Float32Array(n)
  let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff * 2 - 1 }
  const add = (sig, at, gain = 1) => { const i = Math.round(at * SR); for (let k = 0; k < sig.length && i + k < n; k++) if (i + k >= 0) mix[i + k] += sig[k] * gain }
  const make = (d, fn) => { const m = Math.round(d * SR), out = new Float32Array(m); for (let k = 0; k < m; k++) out[k] = fn(k / SR, k, m); return out }
  const env = (x, a, r) => Math.min(1, x / Math.max(a, 1e-4)) * Math.exp(-x / r)
  const BEAT = 60 / bpm, BAR = 4 * BEAT
  let ph = 0
  const kick = make(0.16, (x) => { ph += 2 * Math.PI * (130 - (85 * x) / 0.16) / SR; return Math.sin(ph) * env(x, 0.001, 0.05) })
  const hat = make(0.04, (x) => rnd() * env(x, 0.001, 0.01) * 0.25)
  const roots = [57, 53, 48, 55], chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
  const beats = Math.floor(duration / BEAT)
  for (let bi = 0; bi < beats; bi++) {
    const bt = bi * BEAT, bar = Math.floor(bt / BAR), ch = chords[bar % 4]
    if (mode === 'promo') {
      add(kick, bt, 0.9); add(hat, bt + BEAT / 2)
      for (let k = 0; k < 2; k++) { const f = hz(roots[bar % 4] - 24); add(make(BEAT / 2, (x) => (Math.sign(Math.sin(2 * Math.PI * f * x)) * 0.5 + Math.sin(2 * Math.PI * f * x)) * env(x, 0.005, 0.08) * 0.18), bt + k * BEAT / 2) }
      for (let k = 0; k < 4; k++) { const f = hz(ch[(bi * 4 + k) % 3] + 12); add(make(BEAT / 4, (x) => Math.sin(2 * Math.PI * f * x) * env(x, 0.002, 0.04) * 0.1), bt + k * BEAT / 4) }
    }
    if (bi % 4 === 0) { // pad per bar
      add(make(BAR, (x) => (ch.reduce((a, m) => a + Math.sin(2 * Math.PI * hz(m) * x), 0) / 3) * Math.min(1, x / 0.4) * Math.min(1, (BAR - x) / 0.3)), bt, mode === 'promo' ? 0.08 : mode === 'under' ? 0.05 : 0.1)
    }
  }
  if (mode === 'vlog') { // life video: warm chords, a soft pluck on every beat, a quiet low tap on each bar; no drum kit
    for (let bi = 0; bi < beats; bi++) {
      const bt = bi * BEAT, ch = chords[Math.floor(bt / BAR) % 4]
      for (let k = 0; k < 2; k++) { const f = hz(ch[[0, 1, 2, 1][(bi * 2 + k) % 4]] + 12); add(make(0.45, (x) => Math.sin(2 * Math.PI * f * x) * env(x, 0.012, 0.16) * (k ? 0.05 : 0.09)), bt + k * BEAT / 2) }
      if (bi % 4 === 0) add(make(0.3, (x) => Math.sin(2 * Math.PI * 62 * x) * env(x, 0.01, 0.09) * 0.16), bt)
    }
  }
  if (mode === 'under') { // under a voice (learned from the mascot explainer: 34% of pops had a short sound): a soft pop per element
    for (const t of ticks) { add(make(0.07, (x) => Math.sin(2 * Math.PI * (900 + 900 * Math.exp(-x / 0.02)) * x) * env(x, 0.001, 0.02) * 0.9), t) }
  }
  if (mode === 'promo') {
    let lp = 0
    const whoosh = (d) => make(d, (x) => { lp = lp * 0.83 + rnd() * 0.17; return lp * (x / d) ** 2 * 1.4 })
    for (const c of cuts) { add(whoosh(0.25), c - 0.25); add(kick, c, 0.6); add(make(0.2, (x) => rnd() * env(x, 0.001, 0.05) * 0.2), c) }
    for (const t of ticks) add(make(0.05, (x) => Math.sin(2 * Math.PI * 2000 * x) * env(x, 0.001, 0.012) * 0.25), t)
  }
  // fade out, normalise to about -16 dBFS RMS
  const fade = Math.round(0.8 * SR), end = Math.round(duration * SR)
  for (let k = 0; k < fade; k++) if (end - fade + k >= 0) mix[end - fade + k] *= 1 - k / fade
  for (let k = end; k < n; k++) mix[k] = 0
  let sum = 0; for (let k = 0; k < end; k++) sum += mix[k] * mix[k]
  // aim for the loudness, but never past the peak: clipping the drum hits is what made the music crackle
  let peak = 0
  for (let k = 0; k < end; k++) peak = Math.max(peak, Math.abs(mix[k]))
  const g = Math.min(10 ** (-(mode === 'promo' ? 16 : mode === 'vlog' ? 20 : 24) / 20) / (Math.sqrt(sum / Math.max(1, end)) + 1e-9), 0.89 / (peak + 1e-9))
  const pcm = Buffer.alloc(end * 2)
  for (let k = 0; k < end; k++) pcm.writeInt16LE(Math.round(Math.max(-0.98, Math.min(0.98, mix[k] * g)) * 32767), k * 2)
  return pcm
}

export function writeWav(file, pcm, sr = SR) {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  fs.writeFileSync(file, Buffer.concat([h, pcm]))
}
