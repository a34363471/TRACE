/**
 * Illustration look (V5 stage 3): ink outlines from depth, cel (toon) shading ramp, window light shafts and lamp glows.
 * Everything here is opt-in from App / kit; switching it off returns to the plain V4 look.
 */
import { useMemo } from 'react'
import * as THREE from 'three'
import { Effect, EffectAttribute } from 'postprocessing'
import { Billboard } from '@react-three/drei'

/* ---------- ink outline (post effect) ---------- */
const inkFrag = /* glsl */ `
uniform vec3 inkColor;
uniform float inkStrength;
uniform float inkWidth;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 t = texelSize * inkWidth;
  float l = readDepth(uv - vec2(t.x, 0.0));
  float r = readDepth(uv + vec2(t.x, 0.0));
  float u = readDepth(uv + vec2(0.0, t.y));
  float d = readDepth(uv - vec2(0.0, t.y));
  float edge = max(abs(r - l), abs(u - d));
  // orthographic depth is linear: ~0.0004 per 0.1 world units with near/far = -100/200
  float e = smoothstep(0.00045, 0.0016, edge);
  outputColor = vec4(mix(inputColor.rgb, inkColor, e * inkStrength), inputColor.a);
}
`

export class InkOutlineEffect extends Effect {
  constructor({ color = '#4a5b74', strength = 0.55, width = 1.0 } = {}) {
    super('InkOutline', inkFrag, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ['inkColor', new THREE.Uniform(new THREE.Color(color))],
        ['inkStrength', new THREE.Uniform(strength)],
        ['inkWidth', new THREE.Uniform(width)],
      ]),
    })
  }
}

export function InkOutline(props: { color?: string; strength?: number; width?: number }) {
  const effect = useMemo(() => new InkOutlineEffect(props), [props.color, props.strength, props.width]) // eslint-disable-line react-hooks/exhaustive-deps
  return <primitive object={effect} dispose={null} />
}

/* ---------- cel shading ramp ---------- */
let ramp: THREE.DataTexture | null = null
/** Four soft tones, so shading reads like flat painted steps instead of plastic gradients. */
export function toonRamp() {
  if (ramp) return ramp
  const tones = [132, 188, 228, 255]
  const data = new Uint8Array(tones.length * 4)
  tones.forEach((v, i) => data.set([v, v, v, 255], i * 4))
  ramp = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.needsUpdate = true
  return ramp
}

/* ---------- soft gradient textures for light shafts and glows ---------- */
const texCache = new Map<string, THREE.Texture>()
function gradientTex(kind: 'shaft' | 'glow') {
  const hit = texCache.get(kind)
  if (hit) return hit
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')!
  if (kind === 'glow') {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    rg.addColorStop(0, 'rgba(255,236,190,0.9)')
    rg.addColorStop(0.35, 'rgba(255,226,170,0.35)')
    rg.addColorStop(1, 'rgba(255,220,160,0)')
    g.fillStyle = rg
    g.fillRect(0, 0, 128, 128)
  } else {
    const lg = g.createLinearGradient(0, 0, 0, 128)
    lg.addColorStop(0, 'rgba(255,250,235,0.55)')
    lg.addColorStop(1, 'rgba(255,250,235,0)')
    g.fillStyle = lg
    g.fillRect(0, 0, 128, 128)
    // soften the sides
    const side = g.createLinearGradient(0, 0, 128, 0)
    side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.2, 'rgba(0,0,0,0)'); side.addColorStop(0.8, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)')
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = side
    g.fillRect(0, 0, 128, 128)
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  texCache.set(kind, t)
  return t
}

/** A slanted beam of daylight falling from a window into the room. p = window centre, dir = into the room. */
export function LightShaft({ p, w, h, len = 2.6, yaw = 0, tilt = 0.75, opacity = 0.5 }: { p: [number, number, number]; w: number; h: number; len?: number; yaw?: number; tilt?: number; opacity?: number }) {
  const map = gradientTex('shaft')
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      {[-0.25, 0.25].map((o, i) => (
        <mesh key={i} position={[o * w, -len * Math.sin(tilt) / 2, len * Math.cos(tilt) / 2]} rotation={[tilt - Math.PI / 2, 0, 0]} renderOrder={5}>
          <planeGeometry args={[w * 0.45, len]} />
          <meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, -h / 2, 0]} rotation={[0, 0, 0]} />
    </group>
  )
}

/** Warm halo around a lamp bulb (always faces the camera). */
export function Glow({ p, size = 0.9, opacity = 0.7 }: { p: [number, number, number]; size?: number; opacity?: number }) {
  const map = gradientTex('glow')
  return (
    <Billboard position={p}>
      <mesh renderOrder={6}>
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </Billboard>
  )
}

/* ---------- soft "cozy clay" materials (style A: high-poly soft, like cosy 3D room illustrations) ---------- */
export type SoftKind = 'fabric' | 'wood' | 'plain' | 'leaf' | 'metal' | 'glass' | 'emit' | string
/** Material props per kind: fabric gets a velvety sheen, everything else a soft matte finish. */
export function makeSoft(color: THREE.ColorRepresentation, kind: SoftKind, map: THREE.Texture | null = null, side: THREE.Side = THREE.FrontSide): THREE.Material {
  const c = new THREE.Color(color)
  switch (kind) {
    case 'emit': return new THREE.MeshBasicMaterial({ color: c, toneMapped: false })
    case 'glass': return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.32, side })
    case 'fabric': return new THREE.MeshPhysicalMaterial({ color: c, map, roughness: 0.92, sheen: 1, sheenRoughness: 0.75, sheenColor: new THREE.Color('#ffffff'), side })
    case 'wood': return new THREE.MeshStandardMaterial({ color: c, map, roughness: 0.55, side })
    case 'leaf': return new THREE.MeshStandardMaterial({ color: c, map, roughness: 0.6, side: THREE.DoubleSide })
    case 'metal': return new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.4, side })
    default: return new THREE.MeshStandardMaterial({ color: c, map, roughness: 0.72, side })
  }
}
