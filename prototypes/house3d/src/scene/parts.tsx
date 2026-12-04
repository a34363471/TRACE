import { createContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import { Select } from '@react-three/postprocessing'
import * as THREE from 'three'
import { FURNITURE, useStore, type FurnitureId } from '../store'
import { detailMap, MAT, type MatKind } from './textures'
import { makeSoft } from './style'

export const HoverCtx = createContext(false)

type V3 = [number, number, number]

/** Material for a primitive: colour × procedural detail texture, with per-kind roughness. */
function Mat({ c, m = 'plain', rep = 1, emissive }: { c: string; m?: MatKind; rep?: number; rough?: number; emissive?: string }) {
  const d = MAT[m]
  const material = useMemo(() => {
    const mt = makeSoft(c, m === 'tile' || m === 'plank' ? (m === 'plank' ? 'wood' : 'plain') : m === 'wall' ? 'plain' : m, detailMap(m, rep)) as THREE.MeshStandardMaterial
    if (d.transparent) { mt.transparent = true; mt.opacity = d.opacity ?? 1 }
    if (emissive && 'emissive' in mt) { mt.emissive = new THREE.Color(emissive); mt.emissiveIntensity = 0.6 }
    return mt
  }, [c, m, rep, emissive, d.transparent, d.opacity])
  return <primitive object={material} attach="material" />
}

/**
 * Box primitive. `m` picks the material (wood, fabric, wall, tile…), `round` gives soft rounded edges.
 * Hover highlight is drawn by the Outline post effect (see Furniture + App).
 */
export function B({ p, s, c, r = [0, 0, 0], rough, emissive, castShadow = true, m = 'plain', rep = 1, round = 0 }: { p: V3; s: V3; c: string; r?: V3; rough?: number; emissive?: string; castShadow?: boolean; m?: MatKind; rep?: number; round?: number }) {
  const mat = <Mat c={c} m={m} rep={rep} rough={rough} emissive={emissive} />
  // Style A: every box is softly rounded unless it is a thin line (stitches, slats, screens).
  const thin = Math.min(...s)
  if (round === 0 && thin >= 0.03) round = Math.min(0.04, thin * 0.3)
  if (round > 0) {
    return (
      <RoundedBox args={s} radius={Math.min(round, Math.min(...s) / 2 - 0.001)} smoothness={3} position={p} rotation={r} castShadow={castShadow} receiveShadow>
        {mat}
      </RoundedBox>
    )
  }
  return (
    <mesh position={p} rotation={r} castShadow={castShadow && m !== 'glass'} receiveShadow>
      <boxGeometry args={s} />
      {mat}
    </mesh>
  )
}

export function Cyl({ p, rt, rb, h, c, seg = 32, m = 'plain' }: { p: V3; rt: number; rb: number; h: number; c: string; seg?: number; m?: MatKind }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <cylinderGeometry args={[rt, rb, h, seg]} />
      <Mat c={c} m={m} />
    </mesh>
  )
}

/** Simple potted plant: pot + a few leaf blobs. */
export function Plant({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.18, 0]} rt={0.2} rb={0.15} h={0.36} c="#f4efe6" />
      {[[0, 0.6, 0, 0.3], [0.15, 0.75, 0.05, 0.22], [-0.14, 0.72, -0.06, 0.22], [0.02, 0.9, -0.1, 0.18]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color={i % 2 ? '#6f9e5b' : '#5c8a4c'} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/** Wraps furniture: hover highlight, name tooltip, click to open its feature. */
export function Furniture({ id, children, labelAt }: { id: FurnitureId; children: ReactNode; labelAt: V3 }) {
  const hovered = useStore((s) => s.hovered === id)
  const setHovered = useStore((s) => s.setHovered)
  const setSelected = useStore((s) => s.setSelected)
  const info = FURNITURE[id]
  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered(id); document.body.style.cursor = 'pointer' }
  const out = () => { setHovered(null); document.body.style.cursor = 'auto' }
  const click = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); setSelected(id) }
  const lift = useRef<THREE.Group>(null!)
  useFrame(() => {
    const target = hovered ? 0.04 : 0
    lift.current.position.y += (target - lift.current.position.y) * 0.2
  })
  return (
    <group onPointerOver={over} onPointerOut={out} onClick={click}>
      <group ref={lift}>
        <Select enabled={hovered}>
          <HoverCtx.Provider value={hovered}>{children}</HoverCtx.Provider>
        </Select>
      </group>
      {hovered && (
        <Html position={labelAt} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="tip">
            <b>{info.name}</b>
            <span>{info.feature}</span>
          </div>
        </Html>
      )}
    </group>
  )
}

/** A wall that fades out when the camera is on its outside, so the inside stays visible (cutaway). */
export function Wall({ p, s, normal, c = '#f3efe8', children }: { p: V3; s: V3; normal: V3; c?: string; children?: ReactNode }) {
  const group = useRef<THREE.Group>(null!)
  const [n] = useState(() => new THREE.Vector3(...normal))
  const [center] = useState(() => new THREE.Vector3(...p))
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const fade = useRef(1)
  useFrame(({ camera }) => {
    tmp.copy(camera.position).sub(center).normalize()
    const target = tmp.dot(n) > 0.05 ? 0 : 1
    fade.current += (target - fade.current) * 0.15
    const f = fade.current
    group.current.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!m || !('opacity' in m)) return
      if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity // remember glass etc.
      m.transparent = true
      m.opacity = m.userData.baseOpacity * f
      m.depthWrite = f > 0.9 && m.userData.baseOpacity >= 1
      o.visible = f > 0.02
    })
  })
  return (
    <group ref={group}>
      <mesh position={p} receiveShadow castShadow>
        <boxGeometry args={s} />
        <Mat c={c} m="wall" />
      </mesh>
      {/* soft-blue cap on the cut top edge, like the reference */}
      <mesh position={[p[0], p[1] + s[1] / 2 + 0.04, p[2]]} receiveShadow>
        <boxGeometry args={[s[0] + 0.04, 0.08, s[2] + 0.04]} />
        <Mat c="#8fb2d4" m="plain" />
      </mesh>
      {children}
    </group>
  )
}
