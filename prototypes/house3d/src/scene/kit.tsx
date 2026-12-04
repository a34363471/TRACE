/**
 * Furniture & prop kit: small, carefully proportioned pieces built from a few soft primitives.
 * Units are metres-ish (door ≈ 2.1). Everything faces +z by default; rotate the group to place it.
 */
import { type ReactNode } from 'react'
import * as THREE from 'three'
import { B, Cyl } from './parts'
import { Glow } from './style'
import { Model } from './models'

// Palette taken by eye from the user's reference illustration.
export const C = {
  wall: '#f4efe8', trim: '#fffaf3', floor: '#f5ebde', floor2: '#efdcc2', wood: '#e6c497', woodDark: '#c99f70', woodLight: '#efd6b0',
  blue: '#8fb4da', blueSoft: '#b9d2ea', blueDeep: '#5f89b8', navy: '#33547e', navyDark: '#2a4466', glass: '#d3ebf8', rail: '#86aed4',
  sofa: '#7a9dc6', grass: '#a9d18f', deck: '#ddb07c', stone: '#f4ede1', screen: '#6aa6e6', ribbon: '#eabf57', white: '#fffcf7',
  cream: '#f6eee2', leaf: '#5e9a62', leaf2: '#7fb46f', leaf3: '#4f8657', flowerB: '#86b9ea', flowerW: '#f6f9ff', orange: '#f2a64e',
  pink: '#f1b8b0', lilac: '#cbb8e6', mint: '#bfe0cf', butter: '#f5dc9a', lampGlow: '#ffe7b8', ink: '#2c3a4f',
}

export type V3 = [number, number, number]

/** Ellipsoid: a scaled sphere, the workhorse for leaves, cushions and soft shapes. */
export function Sph({ p, s, c, flat = false, emissive }: { p: V3; s: V3; c: string; rough?: number; flat?: boolean; emissive?: string }) {
  return (
    <mesh position={p} scale={s} castShadow receiveShadow>
      <sphereGeometry args={[1, flat ? 7 : 16, flat ? 5 : 12]} />
      <meshStandardMaterial color={c} roughness={0.75} emissive={emissive || '#000'} emissiveIntensity={emissive ? 0.7 : 0} />
    </mesh>
  )
}

/* ---------------- plants ---------------- */

export function Pot({ p, r = 0.2, h = 0.34, c = C.white, band }: { p: V3; r?: number; h?: number; c?: string; band?: string }) {
  return (
    <group position={p}>
      <Cyl p={[0, h / 2, 0]} rt={r} rb={r * 0.78} h={h} c={c} />
      <Cyl p={[0, h + 0.01, 0]} rt={r * 0.92} rb={r * 0.92} h={0.02} c="#6b5444" />
      {band && <Cyl p={[0, h * 0.72, 0]} rt={r * 1.01} rb={r * 0.95} h={h * 0.16} c={band} />}
    </group>
  )
}

/** Leafy house plant: a fan of tilted ellipsoid leaves on a pot. */
export function LeafPlant({ p, s = 1, seed = 1 }: { p: V3; s?: number; pot?: string; band?: string; n?: number; tall?: number; seed?: number }) {
  // Blender-built plants (blender/build_assets.py). Big plants are the leafy kind, small ones the round bush.
  const big = s >= 0.9
  return big
    ? <Model name={seed % 2 ? 'plant_leafy' : 'plant_monstera'} position={p} rotation={[0, seed * 1.7, 0]} scale={s} />
    : <Model name="plant_bush" position={p} rotation={[0, seed * 1.7, 0]} scale={s * 1.45} />
}

/** Tall plant with a trunk and a cloud of leaves (corner plant). */
export function TreePlant({ p, s = 1 }: { p: V3; s?: number; pot?: string }) {
  return <Model name="plant_tree" position={p} rotation={[0, 0.6, 0]} scale={s} />
}

/** Trailing ivy hanging down from a shelf or pot. */
export function Ivy({ p, len = 0.8, strands = 3 }: { p: V3; len?: number; strands?: number }) {
  return (
    <group position={p}>
      {Array.from({ length: strands }, (_, k) => (
        <group key={k} position={[(k - (strands - 1) / 2) * 0.12, 0, (k % 2) * 0.05]}>
          {Array.from({ length: Math.round(len / 0.11) }, (_, i) => (
            <Sph key={i} p={[Math.sin(i * 1.3 + k) * 0.03, -i * 0.11, 0]} s={[0.055, 0.045, 0.03]} c={i % 2 ? C.leaf2 : C.leaf} />
          ))}
        </group>
      ))}
    </group>
  )
}

/* ---------------- small props ---------------- */

const BOOK_COLORS = ['#e7a6a0', '#8fb4da', '#f0d9a6', '#a7c7a0', '#c9b6e4', '#5f89b8', '#f3efe6', '#e9c48b']

/** A row of books standing on a shelf, centred at p, running along x. */
export function Books({ p, w = 0.8, seed = 0, depth = 0.22, maxH = 0.32 }: { p: V3; w?: number; seed?: number; depth?: number; maxH?: number }) {
  const items: { x: number; t: number; h: number; c: string; lean: number }[] = []
  let x = -w / 2
  let i = 0
  while (x < w / 2 - 0.05) {
    const t = 0.045 + ((i * 7 + seed) % 4) * 0.012
    const h = maxH * (0.72 + ((i * 13 + seed * 5) % 5) * 0.07)
    const lean = x + t > w / 2 - 0.12 ? 0.25 : 0
    items.push({ x: x + t / 2, t, h, c: BOOK_COLORS[(i + seed) % BOOK_COLORS.length], lean })
    x += t + 0.006
    i++
  }
  return (
    <group position={p}>
      {items.map((b, k) => (
        <B key={k} p={[b.x, b.h / 2, 0]} s={[b.t, b.h, depth]} c={b.c} r={[0, 0, -b.lean]} />
      ))}
    </group>
  )
}

/** Tiny collectible figure: body + head (+ ears). */
export function Figurine({ p, c = C.butter, head = '#fff1e0', ears = false, s = 1 }: { p: V3; c?: string; head?: string; ears?: boolean; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Sph p={[0, 0.06, 0]} s={[0.05, 0.06, 0.045]} c={c} />
      <Sph p={[0, 0.15, 0]} s={[0.055, 0.05, 0.05]} c={head} />
      {ears && <><Sph p={[-0.035, 0.2, 0]} s={[0.018, 0.025, 0.015]} c={head} /><Sph p={[0.035, 0.2, 0]} s={[0.018, 0.025, 0.015]} c={head} /></>}
      <Sph p={[-0.018, 0.16, 0.045]} s={[0.007, 0.009, 0.004]} c={C.ink} />
      <Sph p={[0.018, 0.16, 0.045]} s={[0.007, 0.009, 0.004]} c={C.ink} />
    </group>
  )
}

/** Picture frame with a simple illustration (sky + hill), hung on a wall facing +z. */
export function Frame({ p, w = 0.5, h = 0.65, art = 'sky', r = 0 }: { p: V3; w?: number; h?: number; art?: 'sky' | 'leaf' | 'cat' | 'sea'; r?: number }) {
  const top = art === 'leaf' ? '#e9f1e2' : art === 'cat' ? '#f6efe2' : '#cfe4f5'
  const mid = art === 'leaf' ? '#8cbf86' : art === 'cat' ? '#3b4a5f' : art === 'sea' ? '#6fa3d4' : '#a9cf9a'
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B p={[0, 0, 0]} s={[w, h, 0.04]} c={C.woodLight} m="wood" />
      <B p={[0, 0, 0.022]} s={[w - 0.08, h - 0.08, 0.01]} c={top} />
      <B p={[0, -(h - 0.08) / 4, 0.03]} s={[w - 0.08, (h - 0.08) / 2, 0.01]} c={mid} />
      {art === 'cat' && <Sph p={[0, 0.02, 0.035]} s={[0.07, 0.09, 0.01]} c={C.ink} />}
    </group>
  )
}

export function WallClock({ p, r = 0.3, rot = 0 }: { p: V3; r?: number; rot?: number }) {
  return (
    <group position={p} rotation={[Math.PI / 2, 0, 0]}>
      <group rotation={[0, 0, rot]}>
        <Cyl p={[0, 0, 0]} rt={r} rb={r} h={0.06} c={C.woodLight} m="wood" seg={32} />
        <Cyl p={[0, 0.032, 0]} rt={r * 0.86} rb={r * 0.86} h={0.01} c={C.white} seg={32} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return <B key={i} p={[Math.cos(a) * r * 0.72, 0.04, Math.sin(a) * r * 0.72]} s={[0.02, 0.005, i % 3 ? 0.02 : 0.05]} r={[0, -a, 0]} c={C.ink} />
        })}
        <B p={[0, 0.045, -r * 0.22]} s={[0.025, 0.006, r * 0.45]} c={C.ink} />
        <B p={[r * 0.28, 0.046, 0]} s={[r * 0.6, 0.006, 0.02]} c={C.ink} />
      </group>
    </group>
  )
}

export function TableLamp({ p, s = 1 }: { p: V3; s?: number; shade?: string }) {
  return (
    <group position={p} scale={s}>
      <Model name="lamp_table" />
      <Glow p={[0, 0.42, 0]} size={1.0} />
    </group>
  )
}

export function FloorLamp({ p }: { p: V3; shade?: string }) {
  return (
    <group position={p}>
      <Model name="lamp_floor" />
      <Glow p={[0, 1.52, 0]} size={1.4} />
    </group>
  )
}

export function Mug({ p, c = C.white }: { p: V3; c?: string }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.05, 0]} rt={0.045} rb={0.04} h={0.1} c={c} />
      <mesh position={[0.05, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.025, 0.008, 6, 12]} />
        <meshStandardMaterial color={c} roughness={0.6} />
      </mesh>
    </group>
  )
}

/** Bubble-tea cup: a small nod to the assistant's favourite drink. */
export function MilkTea({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.08, 0]} rt={0.05} rb={0.04} h={0.16} c="#e9cfa8" />
      <Cyl p={[0, 0.03, 0]} rt={0.041} rb={0.04} h={0.04} c="#4a3a30" />
      <Cyl p={[0, 0.165, 0]} rt={0.052} rb={0.052} h={0.01} c={C.white} />
      <Cyl p={[0.015, 0.22, 0]} rt={0.008} rb={0.008} h={0.12} c={C.pink} />
    </group>
  )
}

export function FruitBowl({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.04, 0]} rt={0.2} rb={0.12} h={0.08} c={C.white} />
      {[[0, 0.1, 0], [0.08, 0.1, 0.05], [-0.07, 0.1, 0.04], [0.02, 0.15, -0.05], [-0.04, 0.1, -0.07]].map(([x, y, z], i) => (
        <Sph key={i} p={[x, y, z]} s={[0.055, 0.055, 0.055]} c={i === 3 ? '#9fcf6f' : C.orange} />
      ))}
    </group>
  )
}

export function Plate({ p, food = '#e8a35a' }: { p: V3; food?: string }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.01, 0]} rt={0.13} rb={0.11} h={0.02} c={C.white} />
      <Sph p={[0, 0.035, 0]} s={[0.07, 0.03, 0.05]} c={food} />
    </group>
  )
}

export function Cushion({ p, s = [0.5, 0.42, 0.16], c, r = [0, 0, 0] }: { p: V3; s?: V3; c: string; r?: V3 }) {
  return <B p={p} s={s} c={c} r={r} m="fabric" round={Math.min(s[2] * 0.48, 0.1)} />
}

/** Round rug: soft layered rings, optionally with a dotted pattern ring. */
export function Rug({ p, r = 1.2, a = C.blueSoft, b = C.blue, dots = true }: { p: V3; r?: number; a?: string; b?: string; dots?: boolean }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.01, 0]} rt={r} rb={r} h={0.02} c={a} seg={40} m="fabric" />
      <Cyl p={[0, 0.022, 0]} rt={r * 0.78} rb={r * 0.78} h={0.01} c={b} seg={40} m="fabric" />
      <Cyl p={[0, 0.03, 0]} rt={r * 0.55} rb={r * 0.55} h={0.01} c={a} seg={40} m="fabric" />
      {dots && Array.from({ length: 16 }, (_, i) => {
        const t = (i / 16) * Math.PI * 2
        return <Cyl key={i} p={[Math.cos(t) * r * 0.89, 0.026, Math.sin(t) * r * 0.89]} rt={0.035} rb={0.035} h={0.01} c={C.white} seg={8} />
      })}
    </group>
  )
}

/** Cabinet with drawer fronts and small knobs (front faces +z). */
export function Drawers({ p, w, h, d, rows = 3, cols = 1, c = C.white, front = '#f3ede4', knob = C.woodDark }: { p: V3; w: number; h: number; d: number; rows?: number; cols?: number; c?: string; front?: string; knob?: string }) {
  const gw = w / cols, gh = h / rows
  return (
    <group position={p}>
      <B p={[0, h / 2, 0]} s={[w, h, d]} c={c} round={0.02} />
      {Array.from({ length: rows * cols }, (_, k) => {
        const cx = -w / 2 + gw * ((k % cols) + 0.5), cy = gh * (Math.floor(k / cols) + 0.5)
        return (
          <group key={k}>
            <B p={[cx, cy, d / 2 + 0.005]} s={[gw - 0.05, gh - 0.05, 0.02]} c={front} round={0.008} />
            <Sph p={[cx, cy + gh * 0.18, d / 2 + 0.025]} s={[0.025, 0.025, 0.015]} c={knob} />
          </group>
        )
      })}
    </group>
  )
}

/** Pleated curtain panel with a ribbon tie-back, hanging from y=0 down to -h. */
export function Curtain({ p, h = 1.9, w = 0.5, c = '#dbe9f4', r = 0, tieSide = 1 }: { p: V3; h?: number; w?: number; c?: string; r?: number; tieSide?: number }) {
  const folds = 4
  return (
    <group position={p} rotation={[0, r, 0]}>
      {Array.from({ length: folds }, (_, i) => {
        const x = -w / 2 + (w / folds) * (i + 0.5)
        // gathered at the tie (waist) — slightly narrower and closer
        return <B key={i} p={[x * 0.9, -h / 2, (i % 2) * 0.03]} s={[w / folds + 0.02, h, 0.05]} c={i % 2 ? c : '#e7f0f8'} m="fabric" round={0.02} />
      })}
      {/* blue hem stripe, as on the reference's curtains */}
      <B p={[0, -h + 0.12, 0.045]} s={[w * 0.95, 0.06, 0.055]} c={C.blue} />
      <B p={[0, -h * 0.58, 0.07]} s={[w + 0.05, 0.08, 0.06]} c={C.ribbon} round={0.02} />
      <Sph p={[tieSide * 0.12, -h * 0.58, 0.1]} s={[0.07, 0.05, 0.03]} c={C.ribbon} />
      <Sph p={[tieSide * 0.22, -h * 0.58, 0.1]} s={[0.07, 0.05, 0.03]} c={C.ribbon} />
      <B p={[tieSide * 0.17, -h * 0.66, 0.1]} s={[0.04, 0.16, 0.02]} c={C.ribbon} r={[0, 0, 0.3 * tieSide]} />
    </group>
  )
}

/** Window in a wall that faces +z: frame, mullions, sill, sky-lit glass; optional blinds and tied curtains. */
export function Window({ p, s, r = 0, curtains = true, blinds = false }: { p: V3; s: [number, number]; r?: number; curtains?: boolean; blinds?: boolean }) {
  const [w, h] = s
  return (
    <group position={p} rotation={[0, r, 0]}>
      {/* navy border (four bars, so the sky inside stays visible) */}
      <B p={[0, h / 2 + 0.045, 0]} s={[w + 0.18, 0.09, 0.1]} c={C.navy} />
      <B p={[0, -h / 2 - 0.045, 0]} s={[w + 0.18, 0.09, 0.1]} c={C.navy} />
      <B p={[-w / 2 - 0.045, 0, 0]} s={[0.09, h, 0.1]} c={C.navy} />
      <B p={[w / 2 + 0.045, 0, 0]} s={[0.09, h, 0.1]} c={C.navy} />
      {/* sky seen through the glass: blue with a soft cloud band */}
      <B p={[0, 0, 0.0]} s={[w, h, 0.02]} c="#9fcbea" emissive="#7fb6e0" />
      <Sph p={[-w * 0.18, h * 0.12, 0.015]} s={[w * 0.22, h * 0.08, 0.005]} c="#eef7fd" emissive="#dff0fb" />
      <Sph p={[w * 0.12, h * 0.16, 0.015]} s={[w * 0.18, h * 0.07, 0.005]} c="#eef7fd" emissive="#dff0fb" />
      <B p={[0, 0, 0.03]} s={[w, h, 0.02]} c="#e6f4fc" m="glass" rough={0.05} />
      <B p={[0, 0, 0.06]} s={[0.05, h, 0.04]} c={C.navy} />
      <B p={[0, h * 0.05, 0.06]} s={[w, 0.05, 0.04]} c={C.navy} />
      <B p={[0, -h / 2 - 0.08, 0.1]} s={[w + 0.3, 0.06, 0.2]} c={C.white} />
      {blinds && Array.from({ length: Math.round(h / 0.13) }, (_, i) => (
        <B key={i} p={[0, h / 2 - 0.08 - i * 0.13, 0.09]} s={[w - 0.02, 0.05, 0.03]} c="#f1e6cf" r={[0.35, 0, 0]} />
      ))}
      {curtains && (
        <>
          <group position={[0, h / 2 + 0.22, 0.14]} rotation={[0, 0, Math.PI / 2]}>
            <Cyl p={[0, 0, 0]} rt={0.025} rb={0.025} h={w + 1.2} c={C.woodDark} seg={8} />
            {[-1, 1].map((k) => <Sph key={k} p={[0, k * (w / 2 + 0.62), 0]} s={[0.05, 0.05, 0.05]} c={C.woodDark} />)}
          </group>
          {/* Blender pleated curtains (asset hangs 2.4 m from its top edge) */}
          <Model name="curtain" position={[-w / 2 - 0.25, h / 2 + 0.2, 0.16]} scale={[1, (h + 0.55) / 2.4, 1]} />
          <Model name="curtain" position={[w / 2 + 0.25, h / 2 + 0.2, 0.16]} scale={[-1, (h + 0.55) / 2.4, 1]} />
        </>
      )}
    </group>
  )
}

/** Straight railing between two points (x,z); slopes when y2 is given. Glass or posts. */
export function Railing({ from, to, y, y2, glass = false }: { from: [number, number]; to: [number, number]; y: number; y2?: number; glass?: boolean }) {
  const yb = y2 ?? y
  const dx = to[0] - from[0], dz = to[1] - from[1], dy = yb - y
  const flat = Math.hypot(dx, dz), len = Math.hypot(flat, dy)
  const ang = Math.atan2(dx, dz), tilt = -Math.atan2(dy, flat)
  const n = Math.max(2, Math.round(flat / 0.5))
  const mid: V3 = [(from[0] + to[0]) / 2, (y + yb) / 2, (from[1] + to[1]) / 2]
  const euler = new THREE.Euler(tilt, ang, 0, 'YXZ')
  return (
    <group>
      <mesh position={[mid[0], mid[1] + 0.95, mid[2]]} rotation={euler} castShadow>
        <boxGeometry args={[0.08, 0.06, len + 0.04]} />
        <meshStandardMaterial color={C.rail} roughness={0.35} metalness={0.25} />
      </mesh>
      <mesh position={[mid[0], mid[1] + 0.1, mid[2]]} rotation={euler}>
        <boxGeometry args={[0.05, 0.04, len]} />
        <meshStandardMaterial color={C.rail} roughness={0.35} metalness={0.25} />
      </mesh>
      {glass ? (
        <mesh position={[mid[0], mid[1] + 0.52, mid[2]]} rotation={euler}>
          <boxGeometry args={[0.03, 0.8, len]} />
          <meshStandardMaterial color="#d8eefa" transparent opacity={0.28} roughness={0.05} metalness={0.1} />
        </mesh>
      ) : (
        Array.from({ length: n + 1 }, (_, i) => {
          const t = i / n
          return <B key={i} p={[from[0] + dx * t, y + dy * t + 0.5, from[1] + dz * t]} s={[0.04, 0.9, 0.04]} c={C.rail} rough={0.35} />
        })
      )}
      {[0, 1].map((k) => (
        <B key={k} p={[k ? to[0] : from[0], (k ? yb : y) + 0.5, k ? to[1] : from[1]]} s={[0.09, 1.0, 0.09]} c={C.rail} rough={0.35} />
      ))}
    </group>
  )
}

/** Wall-mounted floating shelf (front faces +z). */
export function WallShelf({ p, w, c = C.woodLight, children }: { p: V3; w: number; c?: string; children?: ReactNode }) {
  return (
    <group position={p}>
      <B p={[0, 0, 0]} s={[w, 0.05, 0.28]} c={c} m="wood" round={0.01} />
      {[-w / 2 + 0.12, w / 2 - 0.12].map((x, i) => <B key={i} p={[x, -0.08, -0.08]} s={[0.03, 0.14, 0.12]} c={C.white} />)}
      <group position={[0, 0.025, 0]}>{children}</group>
    </group>
  )
}

/** Open cube shelving (front faces +z) with optional contents per cell via a render function. */
export function CubeShelf({ p, cols, rows, cell = 0.4, d = 0.32, c = C.white, fill }: { p: V3; cols: number; rows: number; cell?: number; d?: number; c?: string; fill?: (col: number, row: number) => ReactNode }) {
  const w = cols * cell, h = rows * cell
  return (
    <group position={p}>
      <B p={[0, h / 2, -d / 2 + 0.015]} s={[w, h, 0.03]} c="#eef2f6" />
      {Array.from({ length: rows + 1 }, (_, i) => <B key={`h${i}`} p={[0, i * cell, 0]} s={[w + 0.03, 0.03, d]} c={c} />)}
      {Array.from({ length: cols + 1 }, (_, i) => <B key={`v${i}`} p={[-w / 2 + i * cell, h / 2, 0]} s={[0.03, h, d]} c={c} />)}
      {fill && Array.from({ length: cols * rows }, (_, k) => {
        const col = k % cols, row = Math.floor(k / cols)
        return <group key={k} position={[-w / 2 + cell * (col + 0.5), row * cell + 0.015, 0]}>{fill(col, row)}</group>
      })}
    </group>
  )
}

/** Woven storage basket. */
export function Basket({ p, w = 0.3, h = 0.22, c = '#e3c69a' }: { p: V3; w?: number; h?: number; c?: string }) {
  return (
    <group position={p}>
      <B p={[0, h / 2, 0]} s={[w, h, w * 0.85]} c={c} m="fabric" round={0.03} />
      <B p={[0, h - 0.02, 0]} s={[w + 0.02, 0.04, w * 0.87]} c="#c9a676" round={0.015} />
    </group>
  )
}

/** Upper-floor edge like the reference: glass panels in a navy frame. Runs from (x,z) to (x,z) at height y. */
export function GlassParapet({ from, to, y, h = 0.95 }: { from: [number, number]; to: [number, number]; y: number; h?: number }) {
  const dx = to[0] - from[0], dz = to[1] - from[1]
  const len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz)
  const n = Math.max(1, Math.round(len / 1.3))
  return (
    <group position={[from[0], y, from[1]]} rotation={[0, ang, 0]}>
      <B p={[0, h, len / 2]} s={[0.1, 0.08, len + 0.06]} c={C.navy} round={0.02} />
      <B p={[0, 0.06, len / 2]} s={[0.1, 0.1, len + 0.06]} c={C.navy} />
      <mesh position={[0, h / 2 + 0.03, len / 2]}>
        <boxGeometry args={[0.03, h - 0.12, len]} />
        <meshStandardMaterial color="#cfe6f6" transparent opacity={0.32} roughness={0.05} metalness={0.1} />
      </mesh>
      {Array.from({ length: n + 1 }, (_, i) => <B key={i} p={[0, h / 2, (len * i) / n]} s={[0.08, h, 0.08]} c={C.navy} />)}
    </group>
  )
}

/** Small pot sitting on a ledge or wall top, with ivy spilling down the front. */
export function LedgePlant({ p, ivy = 0.8, seed = 1, s = 0.55 }: { p: V3; ivy?: number; seed?: number; s?: number }) {
  return (
    <group position={p}>
      <LeafPlant p={[0, 0, 0]} s={s} seed={seed} />
      {ivy > 0 && <Ivy p={[0.05, 0.12, 0.14]} len={ivy} strands={2 + (seed % 2)} />}
    </group>
  )
}

/** Vertical wooden slat screen (front faces +z). */
export function SlatScreen({ p, w, h, r = 0 }: { p: V3; w: number; h: number; r?: number }) {
  const n = Math.round(w / 0.12)
  return (
    <group position={p} rotation={[0, r, 0]}>
      {Array.from({ length: n }, (_, i) => <B key={i} p={[-w / 2 + (i + 0.5) * (w / n), h / 2, 0]} s={[0.06, h, 0.06]} c={i % 2 ? C.wood : C.woodLight} m="wood" />)}
      <B p={[0, h + 0.03, 0]} s={[w + 0.04, 0.06, 0.1]} c={C.woodDark} m="wood" />
    </group>
  )
}
