import { B, Cyl, Furniture } from '../parts'
import { Basket, Books, C, CubeShelf, Drawers, Figurine, Frame, Ivy, LeafPlant, MilkTea, Mug, Rug, Sph, WallShelf } from '../kit'
import { F2 } from '../nav'
import { Model } from '../models'
import { Glow } from '../style'

function Monitor({ p, r = 0 }: { p: [number, number, number]; r?: number }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B p={[0, 0.015, 0]} s={[0.32, 0.03, 0.2]} c="#d9dee5" round={0.01} />
      <B p={[0, 0.2, -0.04]} s={[0.05, 0.34, 0.04]} c="#d9dee5" />
      <B p={[0, 0.5, -0.02]} s={[0.92, 0.56, 0.05]} c="#2b3446" round={0.02} />
      <B p={[0, 0.5, 0.006]} s={[0.86, 0.5, 0.01]} c={C.screen} emissive="#8cc0f5" />
      <B p={[-0.12, 0.56, 0.012]} s={[0.4, 0.06, 0.004]} c="#ffffff" emissive="#ffffff" />
      <B p={[-0.12, 0.46, 0.012]} s={[0.4, 0.04, 0.004]} c="#cfe6ff" emissive="#cfe6ff" />
      <B p={[0.22, 0.48, 0.012]} s={[0.24, 0.22, 0.004]} c="#ffe7b8" emissive="#ffe7b8" />
    </group>
  )
}

function DeskLamp({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.02, 0]} rt={0.09} rb={0.1} h={0.04} c={C.white} />
      <B p={[0.02, 0.22, 0]} s={[0.03, 0.42, 0.03]} c={C.white} r={[0, 0, -0.25]} />
      <B p={[-0.1, 0.44, 0]} s={[0.3, 0.03, 0.03]} c={C.white} r={[0, 0, 0.35]} />
      <Cyl p={[-0.24, 0.38, 0]} rt={0.04} rb={0.1} h={0.12} c={C.cream} />
      <Sph p={[-0.24, 0.33, 0]} s={[0.04, 0.03, 0.04]} c={C.lampGlow} emissive={C.lampGlow} />
      <Glow p={[-0.24, 0.3, 0]} size={0.8} />
    </group>
  )
}


/** Upper-floor work corner: desk with two monitors, chair, cube shelf with figures, tall blue cabinet. */
export function Workspace() {
  const y = F2
  return (
    <group>
      <Rug p={[3.3, y + 0.02, -2.45]} r={1.05} a="#86afd6" b="#6f9cc9" />
      <Furniture id="desk" labelAt={[3.3, y + 2.1, -3.45]}>
        <group position={[3.3, y, -3.55]}>
          {/* top, drawer pedestal, legs */}
          <B p={[0, 0.76, 0]} s={[2.5, 0.06, 0.78]} c={C.wood} m="wood" round={0.02} />
          <Drawers p={[-0.95, 0.0, 0.02]} w={0.5} h={0.72} d={0.66} rows={3} />
          {[[1.18, -0.3], [1.18, 0.3]].map(([x, z], i) => <B key={i} p={[x, 0.37, z]} s={[0.06, 0.74, 0.06]} c={C.white} />)}
          <B p={[1.18, 0.1, 0]} s={[0.06, 0.04, 0.6]} c={C.white} />
          {/* monitors, keyboard, mouse */}
          <Monitor p={[-0.45, 0.79, -0.18]} r={0.12} />
          <Monitor p={[0.5, 0.79, -0.18]} r={-0.12} />
          <B p={[0.05, 0.8, 0.12]} s={[0.95, 0.01, 0.38]} c={C.blueSoft} round={0.004} />
          <B p={[-0.05, 0.815, 0.12]} s={[0.56, 0.025, 0.18]} c="#f4f6f8" round={0.01} />
          {Array.from({ length: 4 }, (_, i) => <B key={i} p={[-0.05, 0.83, 0.06 + i * 0.04]} s={[0.5, 0.006, 0.02]} c="#dfe4ea" />)}
          <Sph p={[0.38, 0.82, 0.14]} s={[0.035, 0.02, 0.055]} c="#f4f6f8" />
          {/* desk things */}
          <DeskLamp p={[1.05, 0.79, -0.15]} />
          <Mug p={[0.78, 0.79, 0.2]} c={C.butter} />
          <MilkTea p={[-0.85, 0.79, 0.22]} />
          <Cyl p={[-1.05, 0.85, -0.05]} rt={0.05} rb={0.05} h={0.12} c={C.blueSoft} />
          {[-0.02, 0.02].map((x, i) => <B key={i} p={[-1.05 + x, 0.95, -0.05]} s={[0.012, 0.14, 0.012]} c={i ? C.pink : C.ink} r={[0, 0, x * 8]} />)}
          <B p={[0.55, 0.8, 0.27]} s={[0.24, 0.02, 0.18]} c={C.pink} r={[0, 0.2, 0]} />
          <Figurine p={[-0.45, 1.35, -0.22]} c={C.butter} ears s={0.8} />
          <Figurine p={[0.62, 1.35, -0.22]} c={C.mint} s={0.8} />
        </group>
        <Model name="office_chair" position={[3.25, y, -2.5]} rotation={[0, Math.PI + 0.15, 0]} />
      </Furniture>

      {/* tall blue cabinet with little star decals, between wardrobe and desk */}
      <group position={[1.32, y, -3.68]}>
        <B p={[0, 1.15, 0]} s={[0.95, 2.3, 0.5]} c={C.white} round={0.02} />
        {[0, 1].map((k) => <B key={k} p={[-0.22 + k * 0.44, 1.45, 0.26]} s={[0.42, 1.55, 0.03]} c={C.blueDeep} round={0.01} />)}
        {[[-0.25, 1.9], [0.2, 1.6], [-0.15, 1.15], [0.28, 1.05]].map(([x, h], i) => <Sph key={i} p={[x, h, 0.29]} s={[0.04, 0.04, 0.01]} c={C.butter} />)}
        <Drawers p={[0, 0.06, 0.04]} w={0.86} h={0.55} d={0.44} rows={2} front={C.blueSoft} />
        <Books p={[0, 2.3, 0]} w={0.5} seed={12} maxH={0.24} />
      </group>

      {/* cube shelf on the back wall above the desk, right of the window (as in the reference) */}
      <CubeShelf p={[4.15, y + 1.48, -3.78]} cols={2} rows={2} cell={0.42} d={0.28} fill={(col, row) => {
        const k = row * 2 + col
        if (k === 0) return <Books p={[0, 0, 0.02]} w={0.34} seed={5} maxH={0.3} />
        if (k === 3) return <><LeafPlant p={[0, 0, 0]} s={0.4} seed={7} /><Ivy p={[0.12, 0.02, 0.1]} len={0.5} strands={2} /></>
        return <><Figurine p={[-0.08, 0, 0.04]} c={k === 1 ? C.butter : C.pink} ears /><Figurine p={[0.1, 0, 0.04]} c={k === 1 ? C.blueSoft : C.mint} s={0.85} /></>
      }} />
      {/* storage boxes stacked on the blue cabinet (reference) */}
      <group position={[1.32, y + 2.3, -3.7]}>
        <B p={[-0.22, 0.17, 0]} s={[0.44, 0.34, 0.42]} c={C.blueSoft} round={0.03} />
        <Sph p={[-0.22, 0.2, 0.215]} s={[0.05, 0.05, 0.01]} c={C.butter} />
        <B p={[0.24, 0.14, 0]} s={[0.4, 0.28, 0.4]} c="#3f6a9a" round={0.03} />
        <B p={[0.24, 0.31, 0]} s={[0.42, 0.04, 0.42]} c="#355d8a" round={0.01} />
        <LeafPlant p={[0.0, 0.34, 0.05]} s={0.38} seed={11} />
      </group>
      <Ivy p={[0.95, y + 2.62, -3.55]} len={0.7} strands={2} />
      {/* air conditioner above the window */}
      <group position={[2.85, y + 2.78, -3.88]}>
        <B p={[0, 0, 0]} s={[0.95, 0.28, 0.22]} c={C.white} round={0.06} />
        <B p={[0, -0.09, 0.1]} s={[0.8, 0.03, 0.03]} c="#d6dde5" />
      </group>
      {/* long shelf above the cube shelf: boxes, figures, a plant with ivy */}
      <WallShelf p={[4.15, y + 2.55, -3.86]} w={0.95}>
        <Basket p={[-0.25, 0, 0]} w={0.32} h={0.24} c={C.blueSoft} />
        <Figurine p={[0.08, 0, 0.04]} c={C.pink} ears />
        <LeafPlant p={[0.3, 0, 0]} s={0.38} seed={12} />
      </WallShelf>
      <Ivy p={[4.45, y + 2.55, -3.76]} len={0.8} strands={2} />
      {/* pin board with notes and a small print between cabinet and desk */}
      <group position={[1.98, y + 1.75, -3.96]}>
        <B p={[0, 0, 0]} s={[0.24, 0.7, 0.03]} c="#e8d2b0" />
        {[['#f5dc9a', 0.2], ['#f1b8b0', 0.02], ['#bfe0cf', -0.18]].map(([c, h], i) => <B key={i} p={[0, h as number, 0.02]} s={[0.16, 0.14, 0.01]} c={c as string} r={[0, 0, (i - 1) * 0.15]} />)}
      </group>
      <Frame p={[0.72, y + 1.65, -3.95]} w={0.22} h={0.3} art="cat" />
      {/* printer on the drawer pedestal side + headphones and sticky notes on the desk */}
      <group position={[3.3, y, -3.55]}>
        <B p={[-0.95, 0.84, 0.05]} s={[0.4, 0.14, 0.3]} c="#eef1f4" round={0.03} />
        <B p={[-0.95, 0.92, 0.12]} s={[0.3, 0.02, 0.12]} c={C.white} />
        <group position={[0.95, 0.82, 0.18]} rotation={[0, 0.4, 0]}>
          <mesh rotation={[0, 0, 0]}><torusGeometry args={[0.09, 0.015, 8, 16, Math.PI]} /><meshStandardMaterial color="#5f6f86" roughness={0.5} /></mesh>
          <Sph p={[-0.09, -0.01, 0]} s={[0.035, 0.045, 0.03]} c="#5f6f86" />
          <Sph p={[0.09, -0.01, 0]} s={[0.035, 0.045, 0.03]} c="#5f6f86" />
        </group>
        <B p={[-0.3, 0.8, 0.3]} s={[0.12, 0.01, 0.12]} c={C.butter} r={[0, 0.3, 0]} />
      </group>
      <LeafPlant p={[4.6, y, -0.95]} s={1.05} pot="#e9d6bd" seed={7} tall={1.2} />
    </group>
  )
}
