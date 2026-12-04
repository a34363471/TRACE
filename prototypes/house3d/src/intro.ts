import { useEffect, useState } from 'react'

/** Length of the opening sequence in seconds. */
export const INTRO_SECONDS = 5.2

let start: number | null = null // set when the 3D scene has finished loading
let skipped = false
const listeners = new Set<() => void>()

/** 0..1 progress of the opening sequence (1 when done or skipped). */
export function introProgress(): number {
  if (skipped) return 1
  if (start === null) return 0
  return Math.min(1, (performance.now() - start) / (INTRO_SECONDS * 1000))
}

/** Called once the scene is ready; the title card holds until then. */
export function startIntro() {
  if (start === null) { start = performance.now() - INTRO_SECONDS * 1000 * 0.12; listeners.forEach((l) => l()) }
}

export function skipIntro() {
  skipped = true
  listeners.forEach((l) => l())
}

export function replayIntro() {
  skipped = false
  start = performance.now()
  listeners.forEach((l) => l())
}

/** Key moments, as fractions of the sequence. */
export const BEAT = {
  titleOut: 0.2, // title card fades out
  houseIn: [0.16, 0.36] as const, // house rises from the clouds
  roofDrop: [0.18, 0.35] as const,
  camera: [0.38, 0.72] as const, // camera pushes in, roof lifts with the zoom
  character: 0.74, // assistant appears
  ui: 0.82, // panels slide in
}

/** React hook: re-renders while the intro runs; returns progress (coarse, for DOM classes). */
export function useIntro(): number {
  const [p, setP] = useState(introProgress())
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const v = introProgress()
      setP(v)
      if (v < 1) raf = requestAnimationFrame(tick)
    }
    const restart = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick) }
    listeners.add(restart)
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); listeners.delete(restart) }
  }, [])
  return p
}

export const ease = {
  outCubic: (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3),
  outBack: (x: number) => { const c = 1.6, t = Math.min(1, Math.max(0, x)) - 1; return t * t * ((c + 1) * t + c) + 1 },
  inOut: (x: number) => { const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 },
}
export const seg = (p: number, [a, b]: readonly [number, number]) => Math.min(1, Math.max(0, (p - a) / (b - a)))

/** Home zoom, recomputed from the window size so the house fills the screen (orthographic zoom = pixels per unit). */
export const view = { home: 54 }
export function homeZoomFor(w: number, h: number) {
  // house + deck span ≈ 12.5 units tall and 21 wide on screen at this camera angle
  return Math.max(14, Math.min(h / 14.5, w / 25))
}
