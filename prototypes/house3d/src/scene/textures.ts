import * as THREE from 'three'

/**
 * Procedural, near-white detail textures. They are multiplied by each material's colour,
 * so one texture serves every wood / fabric / wall colour. Nothing is downloaded.
 */
export type MatKind = 'plain' | 'wood' | 'fabric' | 'wall' | 'tile' | 'plank' | 'glass' | 'metal' | 'leaf'

const cache = new Map<string, THREE.Texture>()

function canvasTex(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat = 1) {
  const k = `${key}:${repeat}`
  const hit = cache.get(k)
  if (hit) return hit
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const g = cv.getContext('2d')!
  draw(g, size)
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  cache.set(k, t)
  return t
}

// deterministic noise so textures are identical on every load
function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646 }

const draws: Record<string, (g: CanvasRenderingContext2D, s: number) => void> = {
  wood: (g, s) => {
    const r = rng(7)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 70; i++) {
      const y = r() * s, a = 0.015 + r() * 0.03
      g.strokeStyle = `rgba(120,80,40,${a})`; g.lineWidth = 1 + r() * 2
      g.beginPath(); g.moveTo(0, y)
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / (30 + r() * 40) + i) * 3)
      g.stroke()
    }
  },
  plank: (g, s) => {
    draws.wood(g, s)
    g.fillStyle = 'rgba(110,75,40,0.09)'
    for (let i = 1; i < 4; i++) g.fillRect(0, (i * s) / 4 - 1, s, 2)
    const r = rng(3)
    for (let i = 0; i < 4; i++) g.fillRect(r() * s, (i * s) / 4, 2, s / 4)
  },
  fabric: (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s)
    for (let y = 0; y < s; y += 3) { g.fillStyle = `rgba(60,70,90,${y % 6 ? 0.015 : 0.03})`; g.fillRect(0, y, s, 1) }
    for (let x = 0; x < s; x += 3) { g.fillStyle = `rgba(60,70,90,${x % 6 ? 0.012 : 0.025})`; g.fillRect(x, 0, 1, s) }
  },
  wall: (g, s) => {
    const r = rng(11)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,110,100,${r() * 0.018})`; const d = 2 + r() * 6; g.fillRect(r() * s, r() * s, d, d) }
  },
  tile: (g, s) => {
    const r = rng(5), n = 4, w = s / n
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 252 - Math.floor(r() * 5)
      g.fillStyle = `rgb(${v},${v - 3},${v - 7})`; g.fillRect(x * w, y * w, w, w)
    }
    g.strokeStyle = 'rgba(150,135,115,0.2)'; g.lineWidth = 2
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w, s); g.stroke(); g.beginPath(); g.moveTo(0, i * w); g.lineTo(s, i * w); g.stroke() }
  },
  leaf: (g, s) => {
    const r = rng(9)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,60,20,${r() * 0.12})`; g.fillRect(r() * s, r() * s, 3, 3) }
  },
}

export function detailMap(kind: MatKind, repeat = 1): THREE.Texture | null {
  if (!(kind in draws)) return null
  return canvasTex(kind, kind === 'fabric' ? 128 : 256, draws[kind], repeat)
}

/** Physically plausible defaults per material kind. */
export const MAT: Record<MatKind, { roughness: number; metalness?: number; transparent?: boolean; opacity?: number }> = {
  plain: { roughness: 0.8 },
  wood: { roughness: 0.6 },
  plank: { roughness: 0.65 },
  fabric: { roughness: 0.95 },
  wall: { roughness: 0.92 },
  tile: { roughness: 0.45 },
  glass: { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 },
  metal: { roughness: 0.35, metalness: 0.6 },
  leaf: { roughness: 0.85 },
}
