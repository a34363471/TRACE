/**
 * Loads Blender-built furniture (public/models/*.glb, made by blender/build_assets.py) and gives every mesh the
 * same illustration material as the rest of the house: cel (toon) shading + subtle detail texture by kind.
 * Material names in the GLB are "<kind>_<label>"; kind picks the treatment, the exported colour is kept.
 */
import { useMemo, type ComponentProps } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { detailMap, type MatKind } from './textures'
import { makeSoft } from './style'

export const MODELS = ['sofa', 'pillow', 'bed', 'curtain', 'office_chair', 'coffee_table', 'lamp_table', 'lamp_floor',
  'plant_leafy', 'plant_monstera', 'plant_tree', 'plant_bush'] as const
export type ModelName = (typeof MODELS)[number]

const KIND_TEXTURE: Record<string, MatKind | null> = { fabric: 'fabric', wood: 'wood', leaf: 'leaf', plain: null, metal: null }

function toIllustration(src: THREE.Material, tint?: string): THREE.Material {
  const m = src as THREE.MeshStandardMaterial
  const kind = (m.name || 'plain').split('_')[0]
  const tex = KIND_TEXTURE[kind] ?? null
  return makeSoft(tint ?? m.color, kind, tex ? detailMap(tex, 1) : null, kind === 'fabric' ? THREE.DoubleSide : THREE.FrontSide)
}

/**
 * <Model name="sofa" position={[x,y,z]} rotation={[0,ry,0]} scale={1} tints={{ fabric_pillow: '#f1b8b0' }} />
 * tints override the colour of a material by its full name (e.g. to recolour a pillow instance).
 */
export function Model({ name, tints, ...props }: { name: ModelName; tints?: Record<string, string> } & ComponentProps<'group'>) {
  const { scene } = useGLTF(`/models/${name}.glb`)
  const obj = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material as THREE.Material
      mesh.material = toIllustration(src, tints?.[src.name])
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
    return root
  }, [scene, tints])
  return (
    <group {...props}>
      <primitive object={obj} />
    </group>
  )
}

MODELS.forEach((n) => useGLTF.preload(`/models/${n}.glb`))
