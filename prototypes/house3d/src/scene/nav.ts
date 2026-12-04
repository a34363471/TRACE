import * as THREE from 'three'
import type { Activity } from '../store'

export const F2 = 3.6 // upper floor height (taller ground floor, like the reference)

/** Walkable waypoints. Edges are straight lines; the stair edge also changes height. */
export const NODES: Record<string, [number, number, number]> = {
  sofa: [-3.95, 0, 1.6], // seat of the sofa under the left window (faces +x)
  sofaApproach: [-2.0, 0, 2.85],
  living: [-0.6, 0, 1.0],
  hall: [0.0, 0, 2.5],
  passage: [0.8, 0, -1.2],
  nook: [2.2, 0, 0.35],
  door: [4.4, 0, 0.45],
  kitchen: [3.0, 0, -2.6],
  fridge: [4.2, 0, -2.45],
  shelf1: [-0.45, 0, -0.65],
  stairBottom: [0.15, 0, 3.3], // L-shaped stair: flight 1 along +x, landing, flight 2 along -z (see rooms/Entry.tsx)
  landA: [3.05, F2 / 2, 3.3],
  landB: [3.4, F2 / 2, 1.95],
  stairTop: [3.4, F2, -0.95],
  landing: [0.4, F2, -1.4],
  desk: [3.2, F2, -2.0],
  bed: [-2.1, F2, -1.0],
  wardrobe: [-0.4, F2, -2.6],
}

const EDGES: [string, string][] = [
  ['sofa', 'sofaApproach'], ['sofaApproach', 'living'], ['living', 'hall'], ['hall', 'stairBottom'], ['living', 'passage'], ['passage', 'kitchen'],
  ['kitchen', 'fridge'], ['living', 'shelf1'], ['living', 'nook'], ['nook', 'door'], ['door', 'fridge'],
  ['stairBottom', 'landA'], ['landA', 'landB'], ['landB', 'stairTop'],
  ['stairTop', 'landing'], ['stairTop', 'desk'], ['landing', 'bed'], ['landing', 'wardrobe'], ['landing', 'desk'],
]

const ADJ: Record<string, string[]> = {}
for (const [a, b] of EDGES) {
  ;(ADJ[a] ||= []).push(b)
  ;(ADJ[b] ||= []).push(a)
}

export function findPath(from: string, to: string): string[] {
  const prev: Record<string, string | null> = { [from]: null }
  const q = [from]
  while (q.length) {
    const n = q.shift()!
    if (n === to) break
    for (const m of ADJ[n] || []) if (!(m in prev)) { prev[m] = n; q.push(m) }
  }
  if (!(to in prev)) return [from]
  const path: string[] = []
  for (let n: string | null = to; n; n = prev[n]) path.unshift(n)
  return path
}

export const v3 = (n: string) => new THREE.Vector3(...NODES[n])

/** Where each activity happens, which way the character faces, and how long it lasts (s). */
export const SPOTS: Record<Exclude<Activity, 'walk' | 'idle'>, { node: string; face: number; seconds: [number, number]; seatDrop: number; bubble: string }> = {
  sit_sofa: { node: 'sofa', face: Math.PI, seconds: [6, 10], seatDrop: 0.25, bubble: '休息中…' },
  watch_tv: { node: 'sofa', face: Math.PI, seconds: [8, 12], seatDrop: 0.25, bubble: '看電視 📺' },
  drink_tea: { node: 'fridge', face: 0, seconds: [4, 6], seatDrop: 0, bubble: '拿奶茶 🧋' },
  read: { node: 'shelf1', face: -Math.PI / 2, seconds: [5, 8], seatDrop: 0, bubble: '翻翻書 📖' },
  work: { node: 'desk', face: Math.PI, seconds: [9999, 9999], seatDrop: 0.2, bubble: '工作中（展示用）⌨️' },
}
