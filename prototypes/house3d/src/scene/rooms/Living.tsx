import { B, Cyl, Furniture } from '../parts'
import { Basket, Books, C, Drawers, Figurine, FloorLamp, Frame, FruitBowl, LeafPlant, MilkTea, Mug, Plate, Rug, Sph, TableLamp, TreePlant, WallClock } from '../kit'
import { F2 } from '../nav'
import { Model } from '../models'

/** Ground-floor living room: sofa set facing the TV wall under the upper-floor edge. */
export function Living() {
  return (
    <group>
      {/* ---- sofa (faces -z, towards the TV) ---- */}
      <Furniture id="sofa" labelAt={[-4.3, 1.55, 1.6]}>
        {/* Blender sofa (faces -z, towards the TV) + recoloured throw pillows */}
        <Model name="sofa" position={[-4.42, 0, 1.6]} rotation={[0, Math.PI / 2, 0]} />
        <group position={[-4.42, 0, 1.6]} rotation={[0, -Math.PI / 2, 0]}>
          <Model name="pillow" position={[-0.98, 0.52, -0.18]} rotation={[-0.28, 0.3, 0.06]} />
          <Model name="pillow" position={[-0.5, 0.52, -0.2]} rotation={[-0.3, -0.12, -0.05]} scale={0.88} tints={{ fabric_pillow: C.butter }} />
          <Model name="pillow" position={[0.98, 0.52, -0.18]} rotation={[-0.28, -0.3, -0.08]} tints={{ fabric_pillow: C.lilac }} />
          {/* folded throw blanket over the arm */}
          <B p={[-1.3, 0.76, 0.05]} s={[0.34, 0.06, 0.8]} c={C.blueSoft} m="fabric" round={0.03} />
          <B p={[-1.44, 0.57, 0.05]} s={[0.06, 0.36, 0.78]} c={C.blueSoft} m="fabric" round={0.03} />
        </group>
      </Furniture>

      {/* side table with lamp and drink */}
      <group position={[-4.45, 0, 3.45]}>
        <Cyl p={[0, 0.27, 0]} rt={0.3} rb={0.3} h={0.04} c={C.woodLight} m="wood" seg={28} />
        <Cyl p={[0, 0.14, 0]} rt={0.03} rb={0.05} h={0.26} c={C.white} />
        <Cyl p={[0, 0.02, 0]} rt={0.18} rb={0.2} h={0.04} c={C.white} />
        <TableLamp p={[0.06, 0.29, -0.05]} s={0.85} />
        <Mug p={[-0.15, 0.29, 0.12]} c={C.blueSoft} />
      </group>

      {/* rug + coffee table */}
      <Rug p={[-2.75, 0.03, 1.5]} r={1.55} />
      <group position={[-2.85, 0, 1.55]} rotation={[0, Math.PI / 2, 0]}>
        <Model name="coffee_table" />
        {/* striped runner draped over both ends */}
        <B p={[0, 0.462, 0]} s={[1.62, 0.008, 0.36]} c={C.white} m="fabric" />
        {[-0.12, 0, 0.12].map((z, i) => <B key={i} p={[0, 0.467, z]} s={[1.62, 0.004, 0.04]} c={C.blue} />)}
        {[-0.8, 0.8].map((x, i) => <B key={`h${i}`} p={[x, 0.36, 0]} s={[0.02, 0.2, 0.36]} c={C.white} m="fabric" round={0.008} />)}
        <FruitBowl p={[-0.15, 0.465, -0.05]} />
        <Plate p={[0.3, 0.455, 0.15]} />
        <Plate p={[0.45, 0.455, -0.18]} food="#f2c27a" />
        <MilkTea p={[-0.55, 0.455, 0.18]} />
        <Mug p={[0.15, 0.455, 0.25]} />
        <B p={[0, 0.2, 0.05]} s={[0.4, 0.06, 0.28]} c={C.blue} />
        <B p={[0.03, 0.25, 0.04]} s={[0.36, 0.04, 0.26]} c={C.cream} />
      </group>

      {/* ---- TV wall ---- */}
      <Furniture id="tv" labelAt={[-2.5, 2.75, -1.4]}>
        <group position={[-2.5, 0, -1.42]}>
          <Drawers p={[0, 0.08, 0]} w={2.9} h={0.5} d={0.55} rows={1} cols={3} />
          <B p={[0, 0.61, 0]} s={[3.0, 0.05, 0.6]} c={C.woodLight} m="wood" round={0.015} />
          {[-1.35, 1.35].map((x, i) => <Cyl key={i} p={[x, 0.04, 0.18]} rt={0.03} rb={0.03} h={0.08} c={C.woodDark} />)}
          {/* TV on a slim stand */}
          <B p={[0, 0.68, -0.05]} s={[0.5, 0.04, 0.24]} c="#3a465a" round={0.015} />
          <B p={[0, 0.82, -0.08]} s={[0.08, 0.26, 0.05]} c="#3a465a" />
          <B p={[0, 1.55, -0.12]} s={[2.15, 1.24, 0.07]} c="#28344a" round={0.03} />
          <B p={[0, 1.7, -0.08]} s={[2.0, 0.62, 0.01]} c="#a9d6f4" emissive="#b4dcf6" />
          <B p={[0, 1.27, -0.08]} s={[2.0, 0.48, 0.01]} c="#7fbb7c" emissive="#8cc48a" />
          <Sph p={[0.55, 1.85, -0.075]} s={[0.25, 0.1, 0.005]} c="#ffffff" emissive="#ffffff" />
          {/* decor on the cabinet */}
          <LeafPlant p={[-1.2, 0.635, 0.05]} s={0.6} band={C.blueSoft} seed={2} />
          <Books p={[1.05, 0.635, 0.05]} w={0.32} seed={3} maxH={0.26} />
          <Figurine p={[1.35, 0.635, 0.1]} c={C.pink} ears />
          <B p={[-0.75, 0.75, 0.05]} s={[0.2, 0.22, 0.2]} c="#e8eef5" round={0.04} />
          <Cyl p={[-0.75, 0.86, 0.05]} rt={0.06} rb={0.06} h={0.02} c="#9fb4c9" />
        </group>
        {/* wall clock + frames on the partition */}
        <WallClock p={[-4.15, 2.65, -1.72]} r={0.28} />
        <Frame p={[-4.15, 1.75, -1.73]} w={0.45} h={0.55} art="leaf" />
        <Frame p={[-0.95, 2.95, -1.73]} w={0.35} h={0.3} art="sea" />
      </Furniture>

      {/* bookshelf beside the TV */}
      <Furniture id="bookshelf" labelAt={[-0.45, 2.85, -1.45]}>
        <group position={[-0.45, 0, -1.47]}>
          <B p={[0, 1.2, -0.02]} s={[1.3, 2.4, 0.5]} c={C.white} round={0.02} />
          <B p={[0, 1.2, 0.0]} s={[1.18, 2.28, 0.48]} c="#eef3f8" />
          {[0.05, 0.62, 1.19, 1.76].map((y, i) => <B key={i} p={[0, y, 0.02]} s={[1.2, 0.04, 0.46]} c={C.white} />)}
          <Books p={[-0.2, 0.64, 0.05]} w={0.7} seed={1} />
          <Basket p={[0.35, 0.07, 0.05]} w={0.34} h={0.28} />
          <Basket p={[-0.15, 0.07, 0.05]} w={0.34} h={0.28} c="#d8e5f1" />
          <Books p={[0.15, 1.21, 0.05]} w={0.75} seed={4} />
          <Figurine p={[-0.42, 1.21, 0.1]} c={C.butter} ears />
          <Books p={[-0.3, 1.78, 0.05]} w={0.45} seed={6} maxH={0.28} />
          <LeafPlant p={[0.3, 1.78, 0.05]} s={0.5} seed={4} />
          <B p={[0.0, 2.42, 0.02]} s={[0.22, 0.04, 0.22]} c={C.woodLight} />
        </group>
      </Furniture>

      {/* floor lamp, plants, floor cushion */}
      <FloorLamp p={[-4.5, 0, -0.35]} />
      <TreePlant p={[-3.55, 0, 3.6]} s={1.0} />
      <LeafPlant p={[-4.45, 0, -1.2]} s={1.25} band={C.blueSoft} seed={5} tall={1.3} />
      <LeafPlant p={[-0.6, 0, 3.4]} s={1.0} pot="#e9d6bd" seed={8} />
      <B p={[-1.05, 0.1, 0.75]} s={[0.5, 0.18, 0.5]} c={C.butter} m="fabric" round={0.08} />
      <Frame p={[-4.98, 2.95, 0.15]} w={0.4} h={0.5} art="cat" r={Math.PI / 2} />
      {/* soft pool of lamp light on the floor (very subtle) */}
      <mesh position={[-4.2, 0.045, 0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 32]} />
        <meshBasicMaterial color="#ffe9c4" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      {/* lived-in details: floor cushions, slippers, magazines, remote, blanket basket, book stack */}
      <Cyl p={[-1.55, 0.09, -0.35]} rt={0.32} rb={0.34} h={0.16} c={C.blueSoft} m="fabric" />
      <Cyl p={[-1.55, 0.18, -0.35]} rt={0.24} rb={0.3} h={0.04} c="#a9c7e6" m="fabric" />
      <Cyl p={[-3.45, 0.09, -0.35]} rt={0.3} rb={0.32} h={0.16} c={C.cream} m="fabric" />
      {[[-3.75, 0.3], [-3.6, 0.22]].map(([x, z], i) => <B key={i} p={[x, 0.04, z]} s={[0.12, 0.06, 0.3]} c={C.pink} m="fabric" round={0.03} r={[0, 0.15 * (i ? -1 : 1), 0]} />)}
      <group position={[-2.5, 0.455, 0.45]}>
        <B p={[0.45, 0.01, 0.25]} s={[0.26, 0.015, 0.2]} c="#f6efe4" r={[0, 0.3, 0]} />
        <B p={[0.47, 0.025, 0.24]} s={[0.24, 0.012, 0.18]} c={C.blueSoft} r={[0, 0.2, 0]} />
        <B p={[-0.35, 0.012, -0.22]} s={[0.05, 0.02, 0.16]} c="#3d4a5e" round={0.008} r={[0, 0.5, 0]} />
      </group>
      <group position={[-4.45, 0, 1.1]}>
        <B p={[0, 0.17, 0]} s={[0.42, 0.34, 0.42]} c="#e3c69a" m="fabric" round={0.04} />
        <B p={[0, 0.36, 0]} s={[0.36, 0.12, 0.34]} c={C.blueSoft} m="fabric" round={0.06} r={[0.2, 0, 0.1]} />
      </group>
      <group position={[-0.3, 0, 0.35]}>
        {[0, 1, 2].map((k) => <B key={k} p={[0, 0.03 + k * 0.055, 0]} s={[0.3 - k * 0.02, 0.05, 0.22]} c={['#e7a6a0', '#8fb4da', '#f0d9a6'][k]} r={[0, k * 0.2, 0]} />)}
        <Mug p={[0.02, 0.165, 0]} c={C.white} />
      </group>
      <group position={[0, F2, 0]} />
    </group>
  )
}
