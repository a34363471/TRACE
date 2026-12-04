import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { B, Cyl, Furniture, Wall } from './parts'
import { F2 } from './nav'
import { introProgress, view } from '../intro'
import { C, Frame, GlassParapet, Ivy, LedgePlant, LeafPlant, Railing, Sph, Window } from './kit'
import { Living } from './rooms/Living'
import { Bedroom } from './rooms/Bedroom'
import { Workspace } from './rooms/Workspace'
import { FrontDoor, Kitchen, Stairs } from './rooms/Entry'
import { LightShaft } from './style'

export { C }

/** Planter box full of small blue/white flowers and soft leaves. */
function Planter({ p, w = 0.9, d = 1.5 }: { p: [number, number, number]; w?: number; d?: number }) {
  const n = Math.round(w * d * 30)
  return (
    <group position={p}>
      <B p={[0, 0.3, 0]} s={[w, 0.6, d]} c={C.wood} m="plank" round={0.03} />
      <B p={[0, 0.58, 0]} s={[w - 0.1, 0.04, d - 0.1]} c="#8a6b52" />
      {Array.from({ length: n }, (_, k) => {
        const x = (((k * 37) % 100) / 100 - 0.5) * (w - 0.2), z = (((k * 61) % 100) / 100 - 0.5) * (d - 0.2)
        const kind = k % 4
        const y = 0.66 + ((k * 13) % 5) * 0.03
        return kind === 0
          ? <Sph key={k} p={[x, y, z]} s={[0.12, 0.09, 0.12]} c={C.leaf2} flat />
          : <Sph key={k} p={[x, y + 0.06, z]} s={[0.07, 0.05, 0.07]} c={kind === 1 ? C.flowerW : C.flowerB} />
      })}
      {/* blooms spilling over the front and sides */}
      {Array.from({ length: Math.round(d * 6) }, (_, k) => {
        const z = (k / Math.max(1, Math.round(d * 6) - 1) - 0.5) * (d - 0.1)
        return <Sph key={`s${k}`} p={[-w / 2 - 0.02, 0.5 - (k % 3) * 0.08, z]} s={[0.07, 0.09, 0.07]} c={k % 2 ? C.flowerB : C.leaf2} />
      })}
    </group>
  )
}

/** Navy gable roof. Sits on the house when the camera is far away, lifts off when you zoom in (dollhouse). */
function Roof() {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ camera }) => {
    const zoom = (camera as THREE.OrthographicCamera).zoom
    const intro = introProgress()
    const zoomLift = THREE.MathUtils.smoothstep(zoom, view.home * 0.62, view.home * 0.82)
    const drop = intro < 0.35 ? 1 - THREE.MathUtils.smoothstep(intro, 0.18, 0.35) : 0
    const lift = Math.max(zoomLift, drop)
    g.current.position.y = lift * 7
    g.current.visible = lift < 0.98
    g.current.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m) { m.transparent = true; m.opacity = 1 - lift }
    })
  })
  const top = F2 + 2.9, ridge = top + 2.4, half = 4.6, pitch = Math.atan2(2.4, half)
  const slope = Math.hypot(2.4, half)
  return (
    <group ref={g}>
      {[-1, 1].map((sgn) => (
        <group key={sgn} position={[0, (top + ridge) / 2, (sgn * half) / 2]} rotation={[sgn * pitch, 0, 0]}>
          <B p={[0, 0, 0]} s={[11.2, 0.22, slope + 0.5]} c={C.navy} />
          {Array.from({ length: 7 }, (_, i) => <B key={i} p={[0, 0.13, -slope / 2 + 0.2 + i * (slope / 7)]} s={[11.2, 0.06, 0.12]} c={C.navyDark} />)}
        </group>
      ))}
      <B p={[0, ridge + 0.05, 0]} s={[11.3, 0.25, 0.4]} c={C.navyDark} />
    </group>
  )
}

export function House() {
  return (
    <group>
      {/* ---------- island, lawn, path, deck ---------- */}
      <B p={[1.25, -0.75, 0.35]} s={[13.6, 1.1, 9.5]} c="#f1e9dc" castShadow={false} round={0.2} />
      <B p={[1.25, -0.12, 0.35]} s={[13.6, 0.18, 9.5]} c={C.grass} castShadow={false} />
      {[[-0.6, 4.55], [0.5, 4.75], [1.6, 4.5], [2.7, 4.7]].map(([x, z], i) => <B key={i} p={[x, 0.0, z]} s={[0.8, 0.06, 0.6]} c={C.stone} round={0.03} />)}
      {[[-4.6, 4.6], [-3.4, 4.75], [4.4, 4.7]].map(([x, z], i) => <Sph key={i} p={[x, 0.15, z]} s={[0.45, 0.3, 0.4]} c={i % 2 ? C.leaf2 : C.leaf} flat />)}
      <B p={[6.4, 0.08, 1.1]} s={[2.8, 0.22, 6.6]} c={C.deck} m="plank" rep={2} />
      {/* wooden steps down from the deck */}
      {[0, 1].map((k) => <B key={k} p={[6.4, 0.06 - k * 0.07, 4.65 + k * 0.35]} s={[1.6, 0.12, 0.35]} c={C.woodLight} m="wood" />)}
      <Furniture id="garden" labelAt={[6.4, 1.9, 1.1]}>
        <Planter p={[7.3, 0.19, -1.3]} d={1.6} />
        <Planter p={[7.3, 0.19, 0.6]} d={1.6} />
        <Planter p={[7.3, 0.19, 2.5]} d={1.6} />
        <Planter p={[5.6, 0.19, 3.85]} w={1.0} d={0.9} />
        <LeafPlant p={[6.2, 0.19, -1.6]} s={1.2} pot="#e9d6bd" seed={5} />
      </Furniture>
      <Railing from={[7.75, -2.0]} to={[7.75, 4.2]} y={0.19} />

      {/* ---------- floors (thick cream edges like the reference's cut sections) ---------- */}
      <B p={[0, -0.1, 0]} s={[10.2, 0.25, 8.2]} c={C.trim} />
      <B p={[0, 0.03, 0]} s={[10, 0.02, 8]} c={C.floor} m="tile" rep={6} rough={0.4} />
      <B p={[-1.75, F2 - 0.12, -2.1]} s={[6.5, 0.28, 3.8]} c={C.trim} />
      <B p={[3.25, F2 - 0.12, -2.3]} s={[3.5, 0.28, 3.4]} c={C.trim} />
      <B p={[-1.75, F2 + 0.03, -2.1]} s={[6.4, 0.02, 3.7]} c={C.floor2} m="plank" rep={3} />
      <B p={[3.25, F2 + 0.03, -2.3]} s={[3.4, 0.02, 3.3]} c={C.floor2} m="plank" rep={2} />
      {/* upper-floor edge: navy-framed glass parapet with a blue band on the slab, as in the reference */}
      <GlassParapet from={[-4.95, -0.18]} to={[1.5, -0.18]} y={F2} />
      <GlassParapet from={[1.5, -0.18]} to={[1.5, -0.6]} y={F2} />
      <B p={[-1.75, F2 - 0.16, -0.2]} s={[6.5, 0.07, 0.03]} c={C.blue} />
      <B p={[3.25, F2 - 0.16, -0.6]} s={[3.5, 0.07, 0.03]} c={C.blue} />
      {/* plants on the parapet and ivy hanging over the living room */}
      <LedgePlant p={[-4.4, F2 + 0.95, -0.18]} ivy={0.9} seed={2} />
      <LedgePlant p={[-1.2, F2 + 0.95, -0.18]} ivy={0.6} seed={5} s={0.45} />
      <LedgePlant p={[1.2, F2 + 0.95, -0.18]} ivy={1.1} seed={3} />
      <Ivy p={[-3.0, F2 - 0.22, -0.12]} len={0.9} strands={3} />
      <Ivy p={[0.2, F2 - 0.22, -0.12]} len={0.6} strands={2} />

      {/* ---------- outer walls (fade when the camera is outside them) ---------- */}
      <Wall p={[0, 3.25, -4.1]} s={[10.4, 6.7, 0.24]} normal={[0, 0, -1]} c={C.wall}>
        <Window p={[2.85, F2 + 1.95, -3.95]} s={[1.4, 1.15]} curtains={false} blinds />
        {/* wall-top greenery along the back wall */}
        {[-4.3, -2.2, 0.2, 2.2, 4.4].map((x, i) => <LedgePlant key={i} p={[x, 6.62, -4.05]} ivy={0.5 + (i % 3) * 0.3} seed={i + 1} s={0.5} />)}
        <Frame p={[-0.6, F2 + 2.2, -3.95]} w={0.32} h={0.4} art="leaf" />
      </Wall>
      <Wall p={[-5.1, 3.25, 0]} s={[0.24, 6.7, 8.4]} normal={[-1, 0, 0]} c={C.wall}>
        <Window p={[-4.95, 1.75, 1.75]} s={[2.6, 2.1]} r={Math.PI / 2} />
        <Window p={[-4.95, F2 + 1.6, -2.4]} s={[2.3, 1.6]} r={Math.PI / 2} />
        {[-3.3, -0.9, 1.6, 3.6].map((z, i) => <group key={i} rotation={[0, Math.PI / 2, 0]} position={[-5.05, 6.62, z]}><LedgePlant p={[0, 0, 0]} ivy={0.4 + (i % 2) * 0.4} seed={i + 4} s={0.5} /></group>)}
      </Wall>
      <Wall p={[5.1, 1.8, 0]} s={[0.24, 3.8, 8.4]} normal={[1, 0, 0]} c={C.wall} />
      <Wall p={[0, 1.8, 4.1]} s={[10.4, 3.8, 0.24]} normal={[0, 0, 1]} c={C.wall} />

      {/* ground-floor partition under the upper-floor edge: the TV wall */}
      <B p={[-2.35, F2 / 2, -1.85]} s={[5.3, F2, 0.22]} c={C.wall} m="wall" />
      <B p={[-2.35, F2 - 0.05, -1.72]} s={[5.3, 0.1, 0.06]} c={C.trim} />
      <Cyl p={[0.2, 0.04, 1.4]} rt={0.75} rb={0.75} h={0.02} c="#f4e8d4" seg={36} m="fabric" />

      {/* daylight falling in from the left windows */}
      <LightShaft p={[-4.85, 2.6, 1.75]} w={2.8} h={2.1} len={3.6} yaw={Math.PI / 2} tilt={0.8} opacity={0.7} />
      <LightShaft p={[-4.85, F2 + 2.2, -2.4]} w={2.4} h={1.6} len={2.8} yaw={Math.PI / 2} tilt={0.8} opacity={0.6} />
      <Living />
      <Stairs />
      <FrontDoor />
      <Kitchen />
      <Bedroom />
      <Workspace />
      <Roof />
    </group>
  )
}
