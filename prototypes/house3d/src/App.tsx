import { Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, N8AO, Outline, Selection, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { House } from './scene/House'
import { Character } from './scene/Character'
import { Overlay } from './ui/Overlay'
import { useStore } from './store'
import { BEAT, ease, homeZoomFor, introProgress, seg, startIntro, view } from './intro'

// Look at the middle of the house (incl. the deck) so it fills the frame like the reference.
const TARGET = new THREE.Vector3(1.1, 2.75, 0.2)
const CAM_DIST = 26
const CAM_HEIGHT = 11.5 // ≈24° down, lower than before, like the reference

/** Drives the opening: house rises, camera pushes in; hands control to the user when done. */
function IntroRig({ children }: { children: ReactNode }) {
  const house = useRef<THREE.Group>(null!)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controls = useRef<any>(null)
  const was = useRef(0)
  const size = useThree((s) => s.size)
  const home = homeZoomFor(size.width, size.height)
  view.home = home
  useEffect(() => { startIntro() }, []) // IntroRig sits inside Suspense, so this runs after the scene has loaded
  // Like the reference, frame the house left of centre so the right-hand panels sit beside it, not on it.
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera
    cam.setViewOffset(size.width, size.height, Math.round(size.width * 0.085), Math.round(size.height * 0.01), size.width, size.height)
    cam.updateProjectionMatrix()
  }, [camera, size.width, size.height])
  useFrame(({ camera }) => {
    const p = introProgress()
    const k = ease.outBack(seg(p, BEAT.houseIn))
    house.current.scale.setScalar(Math.max(0.001, 0.55 + 0.45 * k))
    house.current.position.y = (1 - ease.outCubic(seg(p, BEAT.houseIn))) * -9
    house.current.visible = p > BEAT.houseIn[0]
    const cam = camera as THREE.OrthographicCamera
    if (p < 1) {
      const c = ease.inOut(seg(p, BEAT.camera))
      cam.zoom = home * 0.45 + home * 0.55 * c
      const az = Math.PI / 4 + (1 - c) * 0.35 // small swing while pushing in
      cam.position.set(TARGET.x + Math.sin(az) * CAM_DIST, TARGET.y + CAM_HEIGHT + (1 - c) * 3, TARGET.z + Math.cos(az) * CAM_DIST)
      cam.lookAt(TARGET)
      cam.updateProjectionMatrix()
      if (controls.current) controls.current.enabled = false
    } else if (was.current < 1) {
      if (controls.current) { controls.current.enabled = true; controls.current.target.copy(TARGET); controls.current.update(); controls.current.saveState() }
    }
    was.current = p
  })
  return (
    <>
      <group ref={house}>{children}</group>
      <OrbitControls
        ref={(c) => { controls.current = c; useStore.getState().setControls(c) }}
        makeDefault
        target={TARGET}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={0.75}
        maxPolarAngle={1.32}
        minZoom={home * 0.4}
        maxZoom={home * 2.4}
      />
    </>
  )
}

export default function App() {
  const setSelected = useStore((s) => s.setSelected)
  return (
    <div className="app">
      <div className="sky">
        {Array.from({ length: 7 }, (_, i) => <div key={i} className={`cloud c${i}`} />)}
        {Array.from({ length: 26 }, (_, i) => <i key={i} className="spark" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 70}%`, animationDelay: `${(i % 7) * 0.6}s` }} />)}
      </div>
      <Canvas
        className="stage"
        orthographic
        shadows
        dpr={[1, 2]}
        camera={{ position: [18, 15, 18], zoom: 20, near: -100, far: 200 }}
        gl={{ alpha: true, antialias: true }}
        onPointerMissed={() => setSelected(null)}
      >
        {/* soft daylight from the left windows + warm interior lamps; Environment gives gentle reflections */}
        <hemisphereLight args={['#f1f7ff', '#f8e9d6', 1.05]} />
        <ambientLight intensity={0.28} color="#fff3e8" />
        <directionalLight
          position={[-6, 15, 9]}
          intensity={2.2}
          color="#fff3de"
          castShadow
          shadow-mapSize={[4096, 4096]}
          shadow-radius={14}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
          shadow-camera-left={-13}
          shadow-camera-right={13}
          shadow-camera-top={13}
          shadow-camera-bottom={-13}
        />
        <directionalLight position={[10, 8, 12]} intensity={0.55} color="#dbeaff" />
        <pointLight position={[3.1, 5.6, -3.0]} intensity={5} distance={5} decay={1.6} color="#ffd9a0" />
        <pointLight position={[-2.6, 2.4, 0.6]} intensity={4.5} distance={5.5} decay={1.6} color="#ffdcae" />
        <pointLight position={[-3.6, 5.2, -2.6]} intensity={3} distance={4} decay={1.6} color="#ffe2b8" />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2} color="#ffffff" position={[0, 8, 6]} scale={[12, 4, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#cfe6ff" position={[-10, 4, 0]} rotation-y={Math.PI / 2} scale={[10, 6, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#ffe6c4" position={[10, 3, -4]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
        </Environment>
        <Selection>
        <Suspense fallback={null}>
          <IntroRig>
            <House />
            <Character />
          </IntroRig>
        </Suspense>
        <EffectComposer multisampling={4}>
          <N8AO aoRadius={1.6} distanceFalloff={0.8} intensity={1.5} color="#7c6f8f" halfRes />
          <Bloom luminanceThreshold={0.95} intensity={0.2} mipmapBlur />
          {/* hover: a thin warm edge along the real silhouette of the hovered furniture */}
          <Outline blur edgeStrength={6} visibleEdgeColor={0xffc766} hiddenEdgeColor={0xffd98f} width={1600} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
        </Selection>
      </Canvas>
      <Overlay />
    </div>
  )
}
