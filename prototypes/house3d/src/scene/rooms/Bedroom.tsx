import { B, Cyl, Furniture } from '../parts'
import { Basket, Books, C, Drawers, Figurine, Frame, Ivy, LeafPlant, Sph, TableLamp, WallClock, WallShelf } from '../kit'
import { F2 } from '../nav'
import { Model } from '../models'

function Bow({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Sph p={[-0.12, 0, 0]} s={[0.12, 0.035, 0.07]} c={C.white} />
      <Sph p={[0.12, 0, 0]} s={[0.12, 0.035, 0.07]} c={C.white} />
      <Sph p={[0, 0.005, 0]} s={[0.04, 0.04, 0.045]} c="#f7f9fb" />
      <B p={[-0.06, -0.005, 0.12]} s={[0.04, 0.02, 0.2]} c={C.white} r={[0, 0.4, 0]} />
      <B p={[0.06, -0.005, 0.12]} s={[0.04, 0.02, 0.2]} c={C.white} r={[0, -0.4, 0]} />
    </group>
  )
}

/** Upper-floor bedroom: bed against the back wall, nightstand, open wardrobe, bookshelf by the window. */
export function Bedroom() {
  const y = F2
  return (
    <group>
      <Furniture id="bed" labelAt={[-3.6, y + 1.55, -2.4]}>
        {/* Blender bed: arched upholstered headboard, mattress, cloth-simulated duvet, pillows */}
        <Model name="bed" position={[-3.6, y, -2.55]} />
        <group position={[-3.6, y, -2.55]}>
          <Bow p={[0.1, 0.7, 0.35]} s={1.2} />
          <B p={[0, 0.69, 1.0]} s={[2.02, 0.05, 0.42]} c={C.cream} m="fabric" round={0.02} />
        </group>
        {/* nightstand */}
        <group position={[-2.05, y, -3.62]}>
          <Drawers p={[0, 0.05, 0]} w={0.6} h={0.55} d={0.5} rows={2} />
          {[[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]].map(([x, z], i) => <B key={i} p={[x, 0.025, z]} s={[0.05, 0.05, 0.05]} c={C.woodDark} />)}
          <TableLamp p={[-0.1, 0.6, 0]} s={0.8} shade={C.cream} />
          <Figurine p={[0.17, 0.6, 0.1]} c={C.blueSoft} ears s={0.9} />
        </group>
        {/* bedside rug */}
        <B p={[-2.2, y + 0.02, -1.8]} s={[0.75, 0.02, 1.4]} c={C.blueSoft} m="fabric" round={0.01} />
        <B p={[-2.2, y + 0.03, -1.8]} s={[0.55, 0.01, 1.2]} c={C.white} m="fabric" />
      </Furniture>

      {/* shelf + clock above the bed, ivy trailing down */}
      <WallShelf p={[-3.6, y + 2.05, -3.85]} w={1.5}>
        <Books p={[-0.35, 0, 0]} w={0.55} seed={2} maxH={0.28} />
        <LeafPlant p={[0.45, 0, 0]} s={0.45} seed={3} />
        <Figurine p={[0.15, 0, 0.05]} c={C.lilac} />
      </WallShelf>
      <Ivy p={[-2.95, y + 2.05, -3.75]} len={0.7} strands={2} />
      <WallClock p={[-3.6, y + 2.55, -3.95]} r={0.26} />
      <Frame p={[-1.75, y + 1.6, -3.95]} w={0.45} h={0.6} art="cat" />
      <Frame p={[-1.75, y + 0.95, -3.95]} w={0.38} h={0.3} art="sky" />

      {/* wardrobe with one door open */}
      <Furniture id="wardrobe" labelAt={[-0.35, y + 2.85, -3.6]}>
        <group position={[-0.35, y, -3.62]}>
          <B p={[0, 1.22, 0]} s={[1.9, 2.44, 0.66]} c={C.white} round={0.02} />
          <B p={[-0.47, 1.25, 0.25]} s={[0.86, 2.1, 0.12]} c={C.navyDark} />
          {/* hanging clothes in the open half */}
          <Cyl p={[-0.47, 2.05, 0.2]} rt={0.015} rb={0.015} h={0.8} c="#c8ced6" />
          {['#f3efe6', '#9cc0e4', '#f1b8b0', '#e9e2f5', '#5f89b8'].map((c, i) => <B key={i} p={[-0.8 + i * 0.16, 1.62, 0.24]} s={[0.12, 0.8, 0.3]} c={c} m="fabric" round={0.03} />)}
          {[0, 1].map((k) => <B key={k} p={[-0.47, 0.55 + k * 0.12, 0.28]} s={[0.7, 0.1, 0.32]} c={k ? C.blueSoft : C.cream} m="fabric" round={0.03} />)}
          {/* open door */}
          <group position={[-0.9, 1.22, 0.33]} rotation={[0, -1.15, 0]}>
            <B p={[0.43, 0, 0]} s={[0.86, 2.36, 0.04]} c="#f6f3ee" round={0.01} />
            <B p={[0.8, 0, 0.03]} s={[0.03, 0.3, 0.03]} c={C.woodDark} />
          </group>
          {/* closed door + drawers */}
          <B p={[0.47, 1.45, 0.34]} s={[0.86, 1.86, 0.03]} c="#f6f3ee" round={0.01} />
          <B p={[0.1, 1.45, 0.37]} s={[0.03, 0.3, 0.03]} c={C.woodDark} />
          <Drawers p={[0.47, 0.06, 0.12]} w={0.86} h={0.44} d={0.44} rows={2} />
          <LeafPlant p={[0.55, 2.44, 0]} s={0.45} seed={6} />
          <Ivy p={[0.75, 2.44, 0.2]} len={0.6} strands={2} />
        </group>
      </Furniture>

      {/* storage shelf above the wardrobe: boxes, a plant and trailing ivy */}
      <WallShelf p={[-0.35, y + 2.82, -3.86]} w={1.9}>
        <Basket p={[-0.55, 0, 0]} w={0.42} h={0.3} c={C.blueSoft} />
        <Basket p={[-0.05, 0, 0]} w={0.42} h={0.3} />
        <LeafPlant p={[0.55, 0, 0]} s={0.45} seed={8} />
      </WallShelf>
      <Ivy p={[0.6, y + 2.82, -3.75]} len={0.8} strands={2} />
      <Frame p={[-2.95, y + 1.25, -3.95]} w={0.01} h={0.01} />
      {/* bookshelf by the left window */}
      <group position={[-4.72, y, -0.85]} rotation={[0, Math.PI / 2, 0]}>
        <B p={[0, 1.0, 0]} s={[1.0, 2.0, 0.42]} c={C.white} round={0.02} />
        <B p={[0, 1.0, 0.02]} s={[0.9, 1.9, 0.38]} c="#eef3f8" />
        {[0.05, 0.55, 1.05, 1.55].map((h, i) => <B key={i} p={[0, h, 0.03]} s={[0.92, 0.035, 0.38]} c={C.white} />)}
        <Books p={[0, 0.07, 0.04]} w={0.8} seed={9} />
        <Books p={[-0.1, 0.57, 0.04]} w={0.6} seed={10} />
        <Figurine p={[0.32, 0.57, 0.08]} c={C.mint} ears />
        <Books p={[0.05, 1.07, 0.04]} w={0.7} seed={11} />
        <LeafPlant p={[-0.2, 1.57, 0.04]} s={0.4} seed={1} />
        <Cyl p={[0.2, 1.62, 0.04]} rt={0.08} rb={0.08} h={0.1} c={C.butter} />
      </group>
      <LeafPlant p={[-1.4, y, -0.55]} s={1.0} band={C.blueSoft} seed={4} />
      {/* lived-in details: tissue box, slippers, plush toy on the bed, book stack */}
      <group position={[-2.05, y + 0.6, -3.5]}>
        <B p={[0.15, 0.06, -0.08]} s={[0.18, 0.1, 0.12]} c={C.white} round={0.02} />
        <Sph p={[0.15, 0.13, -0.08]} s={[0.04, 0.03, 0.03]} c="#ffffff" />
      </group>
      {[[-2.35, -1.55], [-2.17, -1.6]].map(([x, z], i) => <B key={i} p={[x, y + 0.04, z]} s={[0.12, 0.06, 0.3]} c={C.blueSoft} m="fabric" round={0.03} r={[0, 0.2 * (i ? -1 : 1), 0]} />)}
      <group position={[-4.2, y + 0.66, -1.95]} rotation={[0, 0.5, 0]}>
        <Sph p={[0, 0.12, 0]} s={[0.14, 0.13, 0.12]} c="#f3e6d3" />
        <Sph p={[0, 0.3, 0]} s={[0.12, 0.11, 0.11]} c="#f3e6d3" />
        <Sph p={[-0.08, 0.4, 0]} s={[0.04, 0.05, 0.03]} c="#f3e6d3" />
        <Sph p={[0.08, 0.4, 0]} s={[0.04, 0.05, 0.03]} c="#f3e6d3" />
        <Sph p={[-0.04, 0.31, 0.1]} s={[0.012, 0.015, 0.006]} c={C.ink} />
        <Sph p={[0.04, 0.31, 0.1]} s={[0.012, 0.015, 0.006]} c={C.ink} />
        <Sph p={[0, 0.2, 0.11]} s={[0.05, 0.02, 0.02]} c={C.pink} />
      </group>
      <group position={[-0.9, y, -1.0]}>
        {[0, 1, 2, 3].map((k) => <B key={k} p={[0, 0.03 + k * 0.05, 0]} s={[0.28 - k * 0.015, 0.045, 0.2]} c={['#c9b6e4', '#f0d9a6', '#8fb4da', '#a7c7a0'][k]} r={[0, k * 0.25, 0]} />)}
      </group>
      <Cyl p={[-0.95, y + 0.02, -1.6]} rt={0.01} rb={0.01} h={0.01} c={C.white} />
    </group>
  )
}
