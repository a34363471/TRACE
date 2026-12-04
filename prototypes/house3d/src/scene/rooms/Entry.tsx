import { B, Cyl, Furniture } from '../parts'
import { Basket, C, Drawers, Figurine, GlassParapet, LeafPlant, Railing, SlatScreen, Sph, TreePlant, WallClock, Frame } from '../kit'
import { F2 } from '../nav'

/** Stair geometry shared with the walking graph (nav.ts). */
export const STAIR = {
  run1: { x0: 0.4, x1: 2.8, z0: 2.75, z1: 3.85 }, // first flight, rising towards +x
  landing: { x0: 2.8, x1: 4.0, z0: 1.65, z1: 3.85 },
  run2: { x0: 2.85, x1: 3.95, z0: 1.65, z1: -0.6 }, // second flight, rising towards -z
}
const STEPS = 8
const H1 = F2 / 2

/** L-shaped stair with a landing (like the reference), storage under the landing and under the second flight. */
export function Stairs() {
  const r1 = STAIR.run1, ld = STAIR.landing, r2 = STAIR.run2
  const t1 = (r1.x1 - r1.x0) / STEPS, t2 = (r2.z0 - r2.z1) / STEPS, rise = H1 / STEPS
  const zc1 = (r1.z0 + r1.z1) / 2, w1 = r1.z1 - r1.z0, xc2 = (r2.x0 + r2.x1) / 2, w2 = r2.x1 - r2.x0
  return (
    <group>
      {/* flight 1: solid steps with a pale nose */}
      {Array.from({ length: STEPS }, (_, i) => {
        const x = r1.x0 + t1 * (i + 0.5), top = rise * (i + 1)
        return (
          <group key={i}>
            <B p={[x, top / 2, zc1]} s={[t1, top, w1]} c={C.white} />
            <B p={[x, top - 0.02, zc1]} s={[t1 + 0.02, 0.04, w1 + 0.02]} c={C.woodLight} m="wood" />
          </group>
        )
      })}
      {/* landing block with drawers facing the room */}
      <B p={[(ld.x0 + ld.x1) / 2, H1 - 0.03, (ld.z0 + ld.z1) / 2]} s={[ld.x1 - ld.x0, 0.06, ld.z1 - ld.z0]} c={C.woodLight} m="wood" />
      <Drawers p={[(ld.x0 + ld.x1) / 2, 0, ld.z1 - 0.25]} w={ld.x1 - ld.x0} h={H1 - 0.06} d={0.5} rows={3} cols={2} />
      <B p={[(ld.x0 + ld.x1) / 2, (H1 - 0.06) / 2, (ld.z0 + ld.z1) / 2 - 0.25]} s={[ld.x1 - ld.x0, H1 - 0.06, ld.z1 - ld.z0 - 0.5]} c={C.white} />
      {/* flight 2: floating treads on a stringer, so there is headroom underneath */}
      {Array.from({ length: STEPS }, (_, i) => {
        const z = r2.z0 - t2 * (i + 0.5), top = H1 + rise * (i + 1)
        return <B key={i} p={[xc2, top - 0.05, z]} s={[w2, 0.1, t2 + 0.02]} c={C.woodLight} m="wood" />
      })}
      {[r2.x0 + 0.04, r2.x1 - 0.04].map((x, k) => {
        const len = Math.hypot(r2.z0 - r2.z1, H1)
        return <B key={k} p={[x, H1 + H1 / 2 - 0.15, (r2.z0 + r2.z1) / 2]} s={[0.07, 0.24, len]} c={C.white} r={[Math.atan2(H1, r2.z0 - r2.z1), 0, 0]} />
      })}
      {/* low cubbies with baskets under the second flight */}
      <group position={[xc2, 0, 1.15]}>
        <B p={[0, 0.42, 0]} s={[w2 - 0.08, 0.84, 0.7]} c={C.white} round={0.02} />
        <Basket p={[-0.25, 0.05, 0.22]} w={0.42} h={0.3} />
        <Basket p={[0.25, 0.05, 0.22]} w={0.42} h={0.3} c="#d8e5f1" />
        <Basket p={[-0.25, 0.45, 0.22]} w={0.42} h={0.3} c="#d8e5f1" />
        <LeafPlant p={[0.22, 0.84, 0]} s={0.5} seed={9} />
      </group>
      {/* railings: flight 1 (both sides), landing edge, flight 2 (both sides), upper floor opening */}
      <Railing from={[r1.x0, r1.z1]} to={[r1.x1, r1.z1]} y={0} y2={H1} glass />
      <Railing from={[r1.x0, r1.z0]} to={[r1.x1, r1.z0]} y={0} y2={H1} />
      <Railing from={[ld.x0, ld.z1]} to={[ld.x1, ld.z1]} y={H1} glass />
      <Railing from={[ld.x1, ld.z1]} to={[ld.x1, ld.z0]} y={H1} glass />
      <Railing from={[r2.x1, r2.z0]} to={[r2.x1, r2.z1]} y={H1} y2={F2} glass />
      <Railing from={[r2.x0, r2.z0]} to={[r2.x0, r2.z1]} y={H1} y2={F2} />
      <GlassParapet from={[1.5, -0.6]} to={[r2.x0, -0.6]} y={F2} />
      <GlassParapet from={[r2.x1, -0.6]} to={[5.0, -0.6]} y={F2} />
      {/* wooden slat screen on the landing's open side, like the reference */}
      <SlatScreen p={[ld.x1 + 0.05, 0, (ld.z0 + ld.z1) / 2]} w={ld.z1 - ld.z0} h={H1 - 0.06} r={Math.PI / 2} />
      <TreePlant p={[0.2, 0, 2.15]} s={0.9} />
    </group>
  )
}

/** Front door on the right wall (opening to the deck), with mat, lamp and a small console. */
export function FrontDoor() {
  return (
    <Furniture id="door" labelAt={[4.85, 2.6, 0.5]}>
      {/* faces +x (out to the deck), which is also the side the camera sees */}
      <group position={[4.96, 0, 0.5]} rotation={[0, Math.PI / 2, 0]}>
        <B p={[0, 1.1, -0.02]} s={[1.25, 2.3, 0.1]} c={C.white} />
        <B p={[0, 1.07, 0.02]} s={[1.0, 2.14, 0.06]} c={C.wood} m="wood" round={0.02} />
        {[[0, 1.62], [0, 0.6]].map(([x, h], i) => <B key={i} p={[x, h, 0.06]} s={[0.7, i ? 0.7 : 0.55, 0.02]} c={C.woodLight} m="wood" round={0.01} />)}
        <B p={[0, 1.62, 0.075]} s={[0.5, 0.36, 0.01]} c={C.glass} emissive="#e4f3fd" />
        <Sph p={[0.38, 1.05, 0.1]} s={[0.04, 0.04, 0.04]} c="#d5ab52" />
        <B p={[0, 0.02, 0.55]} s={[0.95, 0.02, 0.55]} c={C.butter} m="fabric" round={0.01} />
        <Sph p={[0, 2.45, 0.08]} s={[0.09, 0.09, 0.06]} c={C.lampGlow} emissive={C.lampGlow} />
      </group>
    </Furniture>
  )
}

/** Small kitchen under the work corner: counter, cupboards, fridge, window with blinds. */
export function Kitchen() {
  return (
    <group>
      <B p={[2.9, 1.25, -3.96]} s={[2.1, 0.62, 0.02]} c={C.blueSoft} m="tile" rep={3} />
      <WallClock p={[1.45, 2.55, -3.95]} r={0.22} />
      <Frame p={[4.05, 2.55, -3.95]} w={0.34} h={0.42} art="sea" />
      <group position={[2.9, 0, -3.65]}>
        <Drawers p={[0, 0.05, 0]} w={2.0} h={0.85} d={0.6} rows={2} cols={3} />
        <B p={[0, 0.92, 0]} s={[2.08, 0.05, 0.66]} c={C.woodLight} m="wood" round={0.01} />
        <B p={[0, 1.6, -0.12]} s={[2.0, 0.02, 0.36]} c="#eef3f8" />
        <Drawers p={[0, 1.9, -0.12]} w={2.0} h={0.7} d={0.34} rows={1} cols={3} />
        <Cyl p={[-0.6, 1.04, 0.05]} rt={0.1} rb={0.12} h={0.2} c={C.white} />
        <B p={[-0.48, 1.08, 0.05]} s={[0.06, 0.03, 0.03]} c={C.white} />
        {[0.1, 0.25, 0.4].map((x, i) => <Cyl key={i} p={[x, 1.02, -0.12]} rt={0.05} rb={0.05} h={0.16} c={[C.butter, C.mint, C.pink][i]} />)}
        <LeafPlant p={[0.75, 0.945, 0]} s={0.45} seed={2} />
        <Figurine p={[0.55, 0.945, 0.15]} c={C.white} ears s={0.8} />
      </group>
      <Furniture id="fridge" labelAt={[4.45, 2.35, -3.4]}>
        <group position={[4.45, 0, -3.45]}>
          <B p={[0, 1.0, 0]} s={[0.92, 2.0, 0.85]} c="#f7f8f6" round={0.08} />
          <B p={[0, 1.38, 0.43]} s={[0.86, 0.02, 0.02]} c="#d7dce2" />
          <B p={[-0.36, 1.65, 0.45]} s={[0.04, 0.4, 0.04]} c="#b9c3cf" round={0.015} />
          <B p={[-0.36, 0.95, 0.45]} s={[0.04, 0.5, 0.04]} c="#b9c3cf" round={0.015} />
          <Sph p={[0.15, 1.75, 0.44]} s={[0.05, 0.05, 0.01]} c={C.pink} />
          <Sph p={[0.25, 1.62, 0.44]} s={[0.04, 0.04, 0.01]} c={C.butter} />
          <B p={[0.2, 1.1, 0.435]} s={[0.18, 0.24, 0.005]} c={C.white} />
          <Figurine p={[0.1, 2.0, 0.05]} c={C.blueSoft} ears s={1.1} />
        </group>
      </Furniture>
      <LeafPlant p={[1.85, 0, -2.6]} s={1.1} pot="#e9d6bd" seed={3} tall={1.2} />
    </group>
  )
}

