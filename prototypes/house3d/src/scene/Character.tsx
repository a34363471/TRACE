import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { Billboard, Html } from '@react-three/drei'
import * as THREE from 'three'
import { useStore, type Activity } from '../store'
import { findPath, SPOTS, v3 } from './nav'
import { BEAT, ease, introProgress } from '../intro'

const SPEED = 1.6 // world units per second
const HEIGHT = 1.9 // sprite height in world units
const IDLE_CHOICES: Exclude<Activity, 'walk' | 'idle' | 'work'>[] = ['sit_sofa', 'watch_tv', 'drink_tea', 'read']

/**
 * The assistant. One snapped pixel sprite for now (no frame animation yet):
 * walking = small hop + facing flip, sitting = lower the sprite. Real clips come from the 3D-to-pixel pipeline.
 */
export function Character() {
  const tex = useLoader(THREE.TextureLoader, '/assistant/idle.png')
  useMemo(() => {
    tex.magFilter = THREE.NearestFilter
    tex.minFilter = THREE.NearestFilter
    tex.colorSpace = THREE.SRGBColorSpace
    tex.generateMipmaps = false
  }, [tex])
  const aspect = tex.image ? (tex.image as HTMLImageElement).width / (tex.image as HTMLImageElement).height : 0.36

  const root = useRef<THREE.Group>(null!)
  const sprite = useRef<THREE.Mesh>(null!)
  const demoTask = useStore((s) => s.demoTask)
  const setActivity = useStore((s) => s.setActivity)
  const [bubble, setBubble] = useState<string | null>(null)

  const st = useRef({
    node: 'door', path: [] as string[], goal: null as null | Exclude<Activity, 'walk' | 'idle'>,
    until: 0, phase: 'idle' as 'idle' | 'walk' | 'act', drop: 0, flip: 1, walkT: 0,
  })

  const goTo = (goal: Exclude<Activity, 'walk' | 'idle'>) => {
    const s = st.current
    s.goal = goal
    s.path = findPath(s.node, SPOTS[goal].node).slice(1)
    s.phase = s.path.length ? 'walk' : 'act'
    s.until = 0
    setBubble(null)
    setActivity(s.path.length ? 'walk' : goal)
  }

  useEffect(() => {
    root.current.position.copy(v3('door'))
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__trace_char = { st: st.current, root: root.current }
    // appear at the door during the intro, greet, then go and sit down
    let t1 = 0, t2 = 0
    const wait = () => {
      if (introProgress() < BEAT.character) { t1 = window.setTimeout(wait, 100); return }
      setBubble('歡迎回來！')
      t2 = window.setTimeout(() => goTo('sit_sofa'), 1800)
    }
    wait()
    return () => { clearTimeout(t1); clearTimeout(t2) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (demoTask) goTo('work')
    else if (st.current.goal === 'work') goTo('sit_sofa')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoTask])

  useFrame(({ clock, camera }, dt) => {
    const s = st.current
    const t = clock.elapsedTime
    const pos = root.current.position
    if (s.phase === 'walk') {
      const target = v3(s.path[0])
      const d = target.clone().sub(pos)
      const step = SPEED * Math.min(dt, 0.05)
      // face left/right relative to the camera
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
      if (Math.abs(d.dot(right)) > 0.01) s.flip = d.dot(right) > 0 ? 1 : -1
      if (d.length() <= step) {
        pos.copy(target)
        s.node = s.path.shift()!
        if (!s.path.length) {
          s.phase = 'act'
          const spot = SPOTS[s.goal!]
          s.until = s.goal === 'work' ? Infinity : t + spot.seconds[0] + Math.random() * (spot.seconds[1] - spot.seconds[0])
          setBubble(spot.bubble)
          setActivity(s.goal!)
        }
      } else pos.add(d.normalize().multiplyScalar(step))
      s.walkT += dt
    } else if (s.phase === 'act' && t > s.until) {
      const options = IDLE_CHOICES.filter((g) => g !== s.goal)
      goTo(options[Math.floor(Math.random() * options.length)])
    }
    // entrance pop
    const appear = ease.outBack((introProgress() - BEAT.character) / 0.06)
    root.current.scale.setScalar(Math.max(0.001, Math.min(1.15, appear)))
    root.current.visible = introProgress() >= BEAT.character
    // pose
    const walking = s.phase === 'walk'
    const seat = s.phase === 'act' && s.goal ? SPOTS[s.goal].seatDrop : 0
    s.drop += (seat - s.drop) * 0.15
    const hop = walking ? Math.abs(Math.sin(s.walkT * 9)) * 0.08 : Math.sin(t * 2) * 0.012
    sprite.current.position.y = HEIGHT / 2 + hop - s.drop
    sprite.current.scale.x = s.flip * (walking ? 1 : 1 + Math.sin(t * 2) * 0.006)
    sprite.current.scale.y = walking ? 1 - Math.abs(Math.sin(s.walkT * 9)) * 0.03 : 1
  })

  return (
    <group ref={root}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.32, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <Billboard lockX lockZ>
        <mesh ref={sprite} position={[0, HEIGHT / 2, 0]}>
          <planeGeometry args={[HEIGHT * aspect, HEIGHT]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.5} toneMapped={false} color="#f1f3f6" />
        </mesh>
      </Billboard>
      {bubble && (
        <Html position={[0, HEIGHT + 0.35, 0]} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
          <div className="bubble">{bubble}</div>
        </Html>
      )}
    </group>
  )
}
