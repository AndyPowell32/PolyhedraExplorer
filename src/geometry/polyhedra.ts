export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface RotationAngles {
  pitch: number; // X-axis rotation in degrees
  yaw: number;   // Y-axis rotation in degrees
  roll: number;  // Z-axis rotation in degrees
}

export type ProjectionStandard = 'third-angle';

export type ViewKind = 'front' | 'top' | 'side';

export type SolidCategory = 'platonic' | 'archimedean' | 'catalan';

export type PlatonicSolidId =
  | 'tetrahedron'
  | 'hexahedron'
  | 'octahedron'
  | 'dodecahedron'
  | 'icosahedron';

export type ArchimedeanSolidId =
  | 'truncated-tetrahedron'
  | 'cuboctahedron'
  | 'truncated-cube'
  | 'truncated-octahedron'
  | 'rhombicuboctahedron'
  | 'truncated-cuboctahedron'
  | 'snub-cube'
  | 'icosidodecahedron'
  | 'truncated-dodecahedron'
  | 'truncated-icosahedron'
  | 'rhombicosidodecahedron'
  | 'truncated-icosidodecahedron'
  | 'snub-dodecahedron';

export type CatalanSolidId =
  | 'triakis-tetrahedron'
  | 'rhombic-dodecahedron'
  | 'triakis-octahedron'
  | 'tetrakis-hexahedron'
  | 'deltoidal-icositetrahedron'
  | 'disdyakis-dodecahedron'
  | 'pentagonal-icositetrahedron'
  | 'rhombic-triacontahedron'
  | 'triakis-icosahedron'
  | 'pentakis-dodecahedron'
  | 'deltoidal-hexecontahedron'
  | 'disdyakis-triacontahedron'
  | 'pentagonal-hexecontahedron';

export type PolyhedronId = PlatonicSolidId | ArchimedeanSolidId | CatalanSolidId;

export interface SolidVertex {
  id: number;
  label: string;
  position: Vec3;
}

export interface SolidFace {
  id: number;
  vertices: number[]; // indices into solid.vertices, ordered CCW from outside
}

export interface SolidEdge {
  id: number;
  a: number;
  b: number;
  faces: [number, number];
}

export interface OrientationPreset {
  id: string;
  name: string;
  subtitle: string;
  angles: RotationAngles;
}

export interface PolyhedronDef {
  id: PolyhedronId;
  category: SolidCategory;
  name: string;
  shortName: string;
  classificationLabel: string;
  schlafli: string; // Schläfli, vertex config, or face config (V...)
  faceShape: string;
  dihedralAngle: string;
  dualOf?: string;
  edgePerRadius: number; // longest edge length a when bounding circumradius R = 1
  minEdgePerRadius: number; // shortest edge length when bounding circumradius R = 1
  vertices: SolidVertex[];
  faces: SolidFace[];
  edges: SolidEdge[];
  presets: OrientationPreset[];
  viewNotes: {
    front: string;
    top: string;
    side: string;
  };
}

const PHI = (1 + Math.sqrt(5)) / 2;
const INV_PHI = 1 / PHI;
const DEG_TO_RAD = Math.PI / 180;
const MAGIC_TILT = Number((Math.atan(Math.SQRT2) * (180 / Math.PI)).toFixed(2)); // ~54.74 deg
const GOLDEN_TILT = Number((Math.atan(INV_PHI) * (180 / Math.PI)).toFixed(2));  // ~31.72 deg

// Tribonacci constant for Snub Cube: t^3 - t^2 - t - 1 = 0
const TRIBONACCI = (() => {
  let t = 1.84;
  for (let i = 0; i < 20; i++) {
    t = t - (t * t * t - t * t - t - 1) / (3 * t * t - 2 * t - 1);
  }
  return t;
})();

// Snub Dodecahedron constant xi: xi^3 - 2*xi - phi = 0
const SNUB_XI = (() => {
  let xi = 1.72;
  for (let i = 0; i < 20; i++) {
    xi = xi - (xi * xi * xi - 2 * xi - PHI) / (3 * xi * xi - 2);
  }
  return xi;
})();

function subVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function addVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function crossVec3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function deduplicateAndNormalizeVertices(raw: Vec3[]): {
  vertices: SolidVertex[];
  edgePerRadius: number;
} {
  const unique: Vec3[] = [];
  for (const p of raw) {
    const exists = unique.some(
      (q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1e-6
    );
    if (!exists) {
      unique.push(p);
    }
  }

  const normalized = unique.map((pos, idx) => ({
    id: idx,
    label: `V${idx + 1}`,
    position: normalizeVec3(pos),
  }));

  let minDist = Infinity;
  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const a = normalized[i].position;
      const b = normalized[j].position;
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < minDist) {
        minDist = d;
      }
    }
  }

  return { vertices: normalized, edgePerRadius: minDist };
}

function sortFaceVerticesCCW(
  indices: number[],
  vertices: SolidVertex[],
  outwardNormal: Vec3
): number[] {
  const n = normalizeVec3(outwardNormal);
  const ref = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const u = normalizeVec3(crossVec3(ref, n));
  const v = normalizeVec3(crossVec3(n, u));

  const centroid = indices.reduce(
    (acc, idx) => addVec3(acc, vertices[idx].position),
    { x: 0, y: 0, z: 0 }
  );

  return [...indices].sort((ia, ib) => {
    const da = subVec3(vertices[ia].position, centroid);
    const db = subVec3(vertices[ib].position, centroid);
    const angleA = Math.atan2(dotVec3(da, v), dotVec3(da, u));
    const angleB = Math.atan2(dotVec3(db, v), dotVec3(db, u));
    return angleA - angleB;
  });
}

function extractEdgesFromFaces(faces: SolidFace[]): SolidEdge[] {
  const edgeMap = new Map<string, { a: number; b: number; faces: number[] }>();
  faces.forEach((face) => {
    const count = face.vertices.length;
    for (let i = 0; i < count; i++) {
      const u = face.vertices[i];
      const v = face.vertices[(i + 1) % count];
      const min = Math.min(u, v);
      const max = Math.max(u, v);
      const key = `${min}-${max}`;
      const existing = edgeMap.get(key);
      if (existing) {
        existing.faces.push(face.id);
      } else {
        edgeMap.set(key, { a: min, b: max, faces: [face.id] });
      }
    }
  });

  return Array.from(edgeMap.values()).map((entry, idx) => ({
    id: idx,
    a: entry.a,
    b: entry.b,
    faces: [entry.faces[0], entry.faces[1]] as [number, number],
  }));
}

function buildConvexFacesAndEdges(
  vertices: SolidVertex[],
  edgePerRadius: number
): { faces: SolidFace[]; edges: SolidEdge[] } {
  const nVerts = vertices.length;
  const edgeTol = 1e-4;
  const planeTol = 1e-5;

  const neighbors: number[][] = Array.from({ length: nVerts }, () => []);
  for (let i = 0; i < nVerts; i++) {
    for (let j = i + 1; j < nVerts; j++) {
      const a = vertices[i].position;
      const b = vertices[j].position;
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (Math.abs(d - edgePerRadius) < edgeTol) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
    }
  }

  const faceMap = new Map<string, { indices: number[]; normal: Vec3 }>();

  for (let vIdx = 0; vIdx < nVerts; vIdx++) {
    const vPos = vertices[vIdx].position;
    const nbrs = neighbors[vIdx];
    for (let i = 0; i < nbrs.length; i++) {
      for (let j = i + 1; j < nbrs.length; j++) {
        const uPos = vertices[nbrs[i]].position;
        const wPos = vertices[nbrs[j]].position;
        const rawCross = crossVec3(subVec3(uPos, vPos), subVec3(wPos, vPos));
        const crossLen = Math.hypot(rawCross.x, rawCross.y, rawCross.z);
        if (crossLen < 1e-6) continue;

        let normal: Vec3 = {
          x: rawCross.x / crossLen,
          y: rawCross.y / crossLen,
          z: rawCross.z / crossLen,
        };
        if (dotVec3(normal, vPos) < 0) {
          normal = { x: -normal.x, y: -normal.y, z: -normal.z };
        }

        const planeDist = dotVec3(normal, vPos);
        let isSupportingPlane = true;
        const coplanar: number[] = [];

        for (let k = 0; k < nVerts; k++) {
          const proj = dotVec3(normal, vertices[k].position);
          if (proj > planeDist + planeTol) {
            isSupportingPlane = false;
            break;
          }
          if (Math.abs(proj - planeDist) <= planeTol) {
            coplanar.push(k);
          }
        }

        if (isSupportingPlane && coplanar.length >= 3) {
          const key = [...coplanar].sort((a, b) => a - b).join(',');
          if (!faceMap.has(key)) {
            faceMap.set(key, { indices: coplanar, normal });
          }
        }
      }
    }
  }

  const faces: SolidFace[] = Array.from(faceMap.values()).map((entry, faceId) => ({
    id: faceId,
    vertices: sortFaceVerticesCCW(entry.indices, vertices, entry.normal),
  }));

  const edges = extractEdgesFromFaces(faces);

  return { faces, edges };
}

function buildUniformGeometry(rawVertices: Vec3[]) {
  const { vertices, edgePerRadius } = deduplicateAndNormalizeVertices(rawVertices);
  const { faces, edges } = buildConvexFacesAndEdges(vertices, edgePerRadius);
  return {
    vertices,
    faces,
    edges,
    edgePerRadius,
    minEdgePerRadius: edgePerRadius,
  };
}

// Polar dual construction relative to the midsphere of an Archimedean solid.
// Because every edge of an Archimedean solid is tangent to the midsphere,
// polar reciprocation in the midsphere yields the exact canonical Catalan solid
// with strictly coplanar, congruent faces and equal dihedral angles.
function buildCatalanFromDual(primal: PolyhedronDef) {
  const rMid = Math.sqrt(1 - (primal.edgePerRadius / 2) ** 2);
  const scaledPrimalVerts = primal.vertices.map((v) => ({
    x: v.position.x / rMid,
    y: v.position.y / rMid,
    z: v.position.z / rMid,
  }));

  // Each face of primal becomes a vertex of the Catalan dual
  const rawDualVerts: Vec3[] = primal.faces.map((face) => {
    const p0 = scaledPrimalVerts[face.vertices[0]];
    const p1 = scaledPrimalVerts[face.vertices[1]];
    const p2 = scaledPrimalVerts[face.vertices[2]];
    const normal = normalizeVec3(crossVec3(subVec3(p1, p0), subVec3(p2, p0)));
    const dist = dotVec3(normal, p0);
    return {
      x: normal.x / dist,
      y: normal.y / dist,
      z: normal.z / dist,
    };
  });

  // Scale bounding circumradius to 1.0 so all solids fit the same drafting viewport
  const maxRadius = Math.max(
    ...rawDualVerts.map((v) => Math.hypot(v.x, v.y, v.z))
  );
  const vertices: SolidVertex[] = rawDualVerts.map((v, idx) => ({
    id: idx,
    label: `V${idx + 1}`,
    position: {
      x: v.x / maxRadius,
      y: v.y / maxRadius,
      z: v.z / maxRadius,
    },
  }));

  // Each vertex of primal becomes a face of the Catalan dual
  const faces: SolidFace[] = primal.vertices.map((pVert, faceId) => {
    const incidentFaceIds = primal.faces
      .filter((f) => f.vertices.includes(pVert.id))
      .map((f) => f.id);
    return {
      id: faceId,
      vertices: sortFaceVerticesCCW(incidentFaceIds, vertices, pVert.position),
    };
  });

  const edges = extractEdgesFromFaces(faces);

  const edgeLengths = edges.map((e) => {
    const a = vertices[e.a].position;
    const b = vertices[e.b].position;
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  });

  return {
    vertices,
    faces,
    edges,
    edgePerRadius: Math.max(...edgeLengths),
    minEdgePerRadius: Math.min(...edgeLengths),
  };
}

// Permutation & sign helpers for exact uniform polyhedra coordinates
const ALL_PERMS: [number, number, number][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

const EVEN_PERMS: [number, number, number][] = [
  [0, 1, 2],
  [1, 2, 0],
  [2, 0, 1],
];

const ODD_PERMS: [number, number, number][] = [
  [0, 2, 1],
  [2, 1, 0],
  [1, 0, 2],
];

const ALL_SIGNS: [number, number, number][] = [
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [1, -1, -1],
  [-1, 1, 1],
  [-1, 1, -1],
  [-1, -1, 1],
  [-1, -1, -1],
];

const EVEN_SIGNS: [number, number, number][] = [
  [1, 1, 1],
  [1, -1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
];

const ODD_SIGNS: [number, number, number][] = [
  [-1, 1, 1],
  [1, -1, 1],
  [1, 1, -1],
  [-1, -1, -1],
];

function expandPerms(
  tuples: [number, number, number][],
  perms: [number, number, number][],
  signs: [number, number, number][]
): Vec3[] {
  const out: Vec3[] = [];
  for (const t of tuples) {
    for (const p of perms) {
      for (const s of signs) {
        out.push({
          x: t[p[0]] * s[0],
          y: t[p[1]] * s[1],
          z: t[p[2]] * s[2],
        });
      }
    }
  }
  return out;
}

// --- Raw Vertex Definitions ---

const tetraRaw: Vec3[] = [
  { x: 1, y: 1, z: 1 },
  { x: 1, y: -1, z: -1 },
  { x: -1, y: 1, z: -1 },
  { x: -1, y: -1, z: 1 },
];

const cubeRaw: Vec3[] = expandPerms([[1, 1, 1]], [[0, 1, 2]], ALL_SIGNS);

const octaRaw: Vec3[] = [
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 0, z: -1 },
];

const dodecaRaw: Vec3[] = [
  ...cubeRaw,
  ...expandPerms([[0, INV_PHI, PHI]], EVEN_PERMS, ALL_SIGNS),
];

const icosaRaw: Vec3[] = expandPerms([[0, PHI, 1]], EVEN_PERMS, ALL_SIGNS);

const truncTetraRaw: Vec3[] = expandPerms([[3, 1, 1]], ALL_PERMS, EVEN_SIGNS);
const cuboctaRaw: Vec3[] = expandPerms([[1, 1, 0]], ALL_PERMS, ALL_SIGNS);
const truncCubeRaw: Vec3[] = expandPerms([[1, 1, Math.SQRT2 - 1]], ALL_PERMS, ALL_SIGNS);
const truncOctaRaw: Vec3[] = expandPerms([[0, 1, 2]], ALL_PERMS, ALL_SIGNS);
const rhombicuboctaRaw: Vec3[] = expandPerms([[1, 1, 1 + Math.SQRT2]], ALL_PERMS, ALL_SIGNS);
const truncCuboctaRaw: Vec3[] = expandPerms(
  [[1, 1 + Math.SQRT2, 1 + 2 * Math.SQRT2]],
  ALL_PERMS,
  ALL_SIGNS
);
const snubCubeRaw: Vec3[] = [
  ...expandPerms([[1, 1 / TRIBONACCI, TRIBONACCI]], EVEN_PERMS, EVEN_SIGNS),
  ...expandPerms([[1, 1 / TRIBONACCI, TRIBONACCI]], ODD_PERMS, ODD_SIGNS),
];
const icosidodecaRaw: Vec3[] = [
  ...expandPerms([[0, 0, PHI]], EVEN_PERMS, ALL_SIGNS),
  ...expandPerms([[0.5, PHI / 2, (PHI * PHI) / 2]], EVEN_PERMS, ALL_SIGNS),
];
const truncDodecaRaw: Vec3[] = expandPerms(
  [
    [0, INV_PHI, 2 + PHI],
    [INV_PHI, PHI, 2 * PHI],
    [PHI, 2, PHI + 1],
  ],
  EVEN_PERMS,
  ALL_SIGNS
);
const truncIcosaRaw: Vec3[] = expandPerms(
  [
    [0, 1, 3 * PHI],
    [1, 2 + PHI, 2 * PHI],
    [PHI, 2, 2 * PHI + 1],
  ],
  EVEN_PERMS,
  ALL_SIGNS
);
const rhombicosidodecaRaw: Vec3[] = expandPerms(
  [
    [1, 1, PHI * PHI * PHI],
    [PHI * PHI, PHI, 2 * PHI],
    [2 + PHI, 0, PHI * PHI],
  ],
  EVEN_PERMS,
  ALL_SIGNS
);
const truncIcosidodecaRaw: Vec3[] = expandPerms(
  [
    [INV_PHI, INV_PHI, 3 + PHI],
    [2 * INV_PHI, PHI, 1 + 2 * PHI],
    [INV_PHI, PHI * PHI, 3 * PHI - 1],
    [2 * PHI - 1, 2, 2 + PHI],
    [PHI, 3, 2 * PHI],
  ],
  EVEN_PERMS,
  ALL_SIGNS
);
const snubDodecaRaw: Vec3[] = (() => {
  const a = SNUB_XI - 1 / SNUB_XI;
  const b = SNUB_XI * PHI + PHI * PHI + PHI / SNUB_XI;
  return expandPerms(
    [
      [2 * a, 2, 2 * b],
      [a + b / PHI + PHI, -a * PHI + b + INV_PHI, a / PHI + b * PHI - 1],
      [a + b / PHI - PHI, a * PHI - b + INV_PHI, a / PHI + b * PHI + 1],
      [-a / PHI + b * PHI + 1, -a + b / PHI - PHI, a * PHI + b - INV_PHI],
      [-a / PHI + b * PHI - 1, a - b / PHI - PHI, a * PHI + b + INV_PHI],
    ],
    EVEN_PERMS,
    EVEN_SIGNS
  );
})();

const TETRAHEDRAL_PRESETS: OrientationPreset[] = [
  {
    id: 'two-fold',
    name: '2-Fold Orthogonal',
    subtitle: 'Symmetric axes aligned to views',
    angles: { pitch: 0, yaw: 0, roll: 0 },
  },
  {
    id: 'three-fold',
    name: '3-Fold Top Axis',
    subtitle: 'Triangular symmetry in Top View',
    angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
  },
  {
    id: 'three-fold-inv',
    name: '3-Fold Inverted',
    subtitle: 'Opposite 3-fold pole upward',
    angles: { pitch: Number((180 - MAGIC_TILT).toFixed(2)), yaw: -45, roll: 0 },
  },
  {
    id: 'edge-tilted',
    name: 'Edge-Tilted 45°',
    subtitle: 'Rotated 45° around X-axis',
    angles: { pitch: 45, yaw: 0, roll: 0 },
  },
];

const OCTAHEDRAL_PRESETS: OrientationPreset[] = [
  {
    id: 'four-fold',
    name: '4-Fold Orthogonal',
    subtitle: 'Primary symmetry axes aligned to views',
    angles: { pitch: 0, yaw: 0, roll: 0 },
  },
  {
    id: 'two-fold-plan',
    name: '45° Plan (2-Fold)',
    subtitle: 'Rotated 45° around vertical axis',
    angles: { pitch: 0, yaw: 45, roll: 0 },
  },
  {
    id: 'three-fold',
    name: '3-Fold (Corner Up)',
    subtitle: 'Triangular/hexagonal symmetry in Top View',
    angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
  },
  {
    id: 'edge-tilted',
    name: 'Edge-Tilted 45°',
    subtitle: 'Two-fold axis aimed at Front & Top',
    angles: { pitch: 45, yaw: 0, roll: 0 },
  },
];

const ICOSAHEDRAL_PRESETS: OrientationPreset[] = [
  {
    id: 'five-fold-top',
    name: '5-Fold Top Axis',
    subtitle: 'Pentagonal / decagonal symmetry in Top View',
    angles: { pitch: -GOLDEN_TILT, yaw: 0, roll: 0 },
  },
  {
    id: 'two-fold-axis',
    name: '2-Fold Orthogonal',
    subtitle: 'Golden axes aligned to Front, Top, Side',
    angles: { pitch: 0, yaw: 0, roll: 0 },
  },
  {
    id: 'three-fold-top',
    name: '3-Fold Top Axis',
    subtitle: 'Hexagonal / triangular symmetry in Top View',
    angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
  },
  {
    id: 'five-fold-front',
    name: '5-Fold Front Axis',
    subtitle: 'Pentagonal symmetry aimed at Front View',
    angles: { pitch: Number((90 - GOLDEN_TILT).toFixed(2)), yaw: 0, roll: 0 },
  },
];

// Build Platonic & Archimedean solids first so Catalan solids can be derived via exact polar duality
const PLATONIC_BASE: Record<PlatonicSolidId, PolyhedronDef> = {
  tetrahedron: {
    id: 'tetrahedron',
    category: 'platonic',
    name: 'Regular Tetrahedron',
    shortName: 'Tetrahedron',
    classificationLabel: 'Platonic Solid',
    schlafli: '{3, 3}',
    faceShape: '4 Triangles',
    dihedralAngle: '70.53°',
    ...buildUniformGeometry(tetraRaw),
    presets: [
      {
        id: 'resting-face',
        name: 'Resting on Face',
        subtitle: 'Equilateral plan & triangular profile',
        angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
      },
      {
        id: 'cube-inscribed',
        name: 'Square Envelope',
        subtitle: 'All three views form crossed squares',
        angles: { pitch: 0, yaw: 0, roll: 0 },
      },
      {
        id: 'edge-horizontal',
        name: 'Edge-Horizontal',
        subtitle: 'Top & bottom edges perpendicular',
        angles: { pitch: 0, yaw: 45, roll: 0 },
      },
      {
        id: 'apex-front',
        name: 'Apex Forward',
        subtitle: 'Vertex aligned toward Front view',
        angles: { pitch: 35.26, yaw: -45, roll: 0 },
      },
    ],
    viewNotes: {
      front:
        'When resting on a base face, the Front View shows an isosceles silhouette of width a and height √(2/3)·a; in Square Envelope it projects as a crossed square.',
      top:
        'Looking straight down onto the apex reveals an equilateral triangle partitioned into three congruent triangular faces meeting at the center.',
      side:
        'Aligned horizontally with the Front View, the Side View shows the true slope of the back face against the vertical apex altitude.',
    },
  },
  hexahedron: {
    id: 'hexahedron',
    category: 'platonic',
    name: 'Regular Hexahedron (Cube)',
    shortName: 'Cube',
    classificationLabel: 'Platonic Solid',
    schlafli: '{4, 3}',
    faceShape: '6 Squares',
    dihedralAngle: '90.00°',
    ...buildUniformGeometry(cubeRaw),
    presets: [
      {
        id: 'face-aligned',
        name: 'Face-Aligned',
        subtitle: 'Three orthogonal squares',
        angles: { pitch: 0, yaw: 0, roll: 0 },
      },
      {
        id: 'diamond-plan',
        name: '45° Plan',
        subtitle: 'Rotated diamond top & split front',
        angles: { pitch: 0, yaw: 45, roll: 0 },
      },
      {
        id: 'corner-up',
        name: 'Corner-Up (Hex)',
        subtitle: 'Hexagonal plan along space diagonal',
        angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
      },
      {
        id: 'edge-tilted',
        name: 'Edge-Resting',
        subtitle: 'Tilted 45° onto bottom edge',
        angles: { pitch: 45, yaw: 0, roll: 0 },
      },
    ],
    viewNotes: {
      front:
        'In Face-Aligned orientation, the Front View projects as a true square of side a; rotating 45° in Yaw reveals the vertical front edge dividing two foreshortened faces.',
      top:
        'Looks down along the Y-axis. Along a space diagonal (Corner-Up), the Top View forms a regular hexagon with three visible edges meeting at the apex.',
      side:
        'Projects the depth of the cube from the right or left profile, verifying equal edge spans aligned with the Front and Top views.',
    },
  },
  octahedron: {
    id: 'octahedron',
    category: 'platonic',
    name: 'Regular Octahedron',
    shortName: 'Octahedron',
    classificationLabel: 'Platonic Solid',
    schlafli: '{3, 4}',
    faceShape: '8 Triangles',
    dihedralAngle: '109.47°',
    ...buildUniformGeometry(octaRaw),
    presets: [
      {
        id: 'square-plan',
        name: 'Square Plan',
        subtitle: 'Square top with crossed diagonals',
        angles: { pitch: 0, yaw: 45, roll: 0 },
      },
      {
        id: 'face-resting',
        name: 'Resting on Face',
        subtitle: 'Hexagonal top with parallel faces',
        angles: { pitch: MAGIC_TILT, yaw: 45, roll: 0 },
      },
      {
        id: 'axis-aligned',
        name: 'Axis-Aligned',
        subtitle: 'Vertices locked to X, Y, Z axes',
        angles: { pitch: 0, yaw: 0, roll: 0 },
      },
      {
        id: 'edge-horizontal',
        name: 'Edge-Horizontal',
        subtitle: 'Square side elevation',
        angles: { pitch: 45, yaw: 0, roll: 0 },
      },
    ],
    viewNotes: {
      front:
        'Projects the octahedron along the Z-axis. In Square Plan, the silhouette forms a rhombus of width a and height √2·a bisected by its horizontal equator.',
      top:
        'In Square Plan it appears as a square with crossed diagonals; when resting flat on a face, it projects as a regular hexagon containing two inverted equilateral triangles.',
      side:
        'Projects along the X-axis and aligns horizontally with the Front View while matching the depth span of the Top View.',
    },
  },
  dodecahedron: {
    id: 'dodecahedron',
    category: 'platonic',
    name: 'Regular Dodecahedron',
    shortName: 'Dodecahedron',
    classificationLabel: 'Platonic Solid',
    schlafli: '{5, 3}',
    faceShape: '12 Pentagons',
    dihedralAngle: '116.57°',
    ...buildUniformGeometry(dodecaRaw),
    presets: [
      {
        id: 'resting-face',
        name: 'Resting on Face',
        subtitle: 'Decagonal plan with central pentagon',
        angles: { pitch: -GOLDEN_TILT, yaw: 0, roll: 0 },
      },
      {
        id: 'two-fold',
        name: '2-Fold Axis',
        subtitle: 'Symmetric edges on all three axes',
        angles: { pitch: 0, yaw: 0, roll: 0 },
      },
      {
        id: 'vertex-up',
        name: 'Vertex-Up (3-Fold)',
        subtitle: 'Threefold symmetry in Top View',
        angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
      },
      {
        id: 'face-front',
        name: 'Pentagon Front',
        subtitle: 'True pentagon facing Front View',
        angles: { pitch: Number((90 - GOLDEN_TILT).toFixed(2)), yaw: 0, roll: 0 },
      },
    ],
    viewNotes: {
      front:
        'When resting on a pentagonal base, the Front View displays flat parallel top and bottom faces with symmetric wing facets.',
      top:
        'Looking perpendicular onto a pentagonal face produces a regular decagonal outer silhouette framing concentric, inverted top and bottom pentagons.',
      side:
        'Maps the asymmetric pentagonal overhang aligned with the Front View, highlighting hidden rear edges beneath the outer hull.',
    },
  },
  icosahedron: {
    id: 'icosahedron',
    category: 'platonic',
    name: 'Regular Icosahedron',
    shortName: 'Icosahedron',
    classificationLabel: 'Platonic Solid',
    schlafli: '{3, 5}',
    faceShape: '20 Triangles',
    dihedralAngle: '138.19°',
    ...buildUniformGeometry(icosaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In the 5-Fold Top Axis pose, the Front View reveals the upper and lower pentagonal rings of the antiprism core capped by top and bottom apexes.',
      top:
        'Looking straight down the 5-fold vertex axis projects a decagonal boundary containing a five-pointed crown; 3-Fold Top yields a hexagonal plan.',
      side:
        'Projects the golden-ratio vertex rings along the X-axis, aligning the upper and lower ring elevations horizontally with the Front View.',
    },
  },
};

const ARCHIMEDEAN_BASE: Record<ArchimedeanSolidId, PolyhedronDef> = {
  'truncated-tetrahedron': {
    id: 'truncated-tetrahedron',
    category: 'archimedean',
    name: 'Truncated Tetrahedron',
    shortName: 'Trunc. Tetrahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.6.6',
    faceShape: '4 Tri · 4 Hex',
    dihedralAngle: '109.47° / 70.53°',
    ...buildUniformGeometry(truncTetraRaw),
    presets: [
      {
        id: 'hex-base',
        name: 'Resting on Hexagon',
        subtitle: 'Hexagonal base with triangular top face',
        angles: { pitch: -MAGIC_TILT, yaw: -45, roll: 0 },
      },
      {
        id: 'two-fold',
        name: '2-Fold Orthogonal',
        subtitle: 'Symmetric hex-edge view on all axes',
        angles: { pitch: 0, yaw: 0, roll: 0 },
      },
      {
        id: 'tri-base',
        name: 'Hexagon on Top',
        subtitle: 'True hexagonal face upward in Top View',
        angles: { pitch: Number((180 - MAGIC_TILT).toFixed(2)), yaw: -45, roll: 0 },
      },
      {
        id: 'edge-tilted',
        name: 'Edge-Tilted 45°',
        subtitle: 'Rotated 45° around X-axis',
        angles: { pitch: 45, yaw: 0, roll: 0 },
      },
    ],
    viewNotes: {
      front:
        'When resting on a regular hexagonal base, the Front View exhibits a flat top triangle edge and a wider flat hexagonal base.',
      top:
        'Projects the triangular top face centered inside the hexagonal base silhouette, linked by three alternating diagonal edges.',
      side:
        'Shows the asymmetric profile where one hexagonal face slopes steeply away while the opposing triangular truncation faces forward.',
    },
  },
  cuboctahedron: {
    id: 'cuboctahedron',
    category: 'archimedean',
    name: 'Cuboctahedron',
    shortName: 'Cuboctahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.4.3.4',
    faceShape: '8 Tri · 6 Sq',
    dihedralAngle: '125.26°',
    ...buildUniformGeometry(cuboctaRaw),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Along a 4-fold axis, the Front View forms a square envelope inscribed with an inner rotated square and four corner triangles.',
      top:
        'In 4-Fold Orthogonal pose, Top View mirrors the Front View; in 3-Fold Corner-Up pose, it reveals a regular hexagon framing concentric triangles.',
      side:
        'Shares exact 4-fold symmetry with Front and Top views when axis-aligned, and projects the equatorial hexagon in 3-fold orientation.',
    },
  },
  'truncated-cube': {
    id: 'truncated-cube',
    category: 'archimedean',
    name: 'Truncated Cube',
    shortName: 'Trunc. Cube',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.8.8',
    faceShape: '8 Tri · 6 Oct',
    dihedralAngle: '90° / 125.26°',
    ...buildUniformGeometry(truncCubeRaw),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Looking straight onto an octagonal face produces a regular octagon outline with an inner centered octagon and four corner triangle edges.',
      top:
        'Aligns vertically with the Front View in 4-Fold Orthogonal pose; rotating 45° in Yaw reveals the chamfered triangular corners along the silhouette.',
      side:
        'In 3-Fold Corner-Up orientation, the Side View displays the slanted triangular faces and parallel octagonal planes.',
    },
  },
  'truncated-octahedron': {
    id: 'truncated-octahedron',
    category: 'archimedean',
    name: 'Truncated Octahedron',
    shortName: 'Trunc. Octahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '4.6.6',
    faceShape: '6 Sq · 8 Hex',
    dihedralAngle: '125.26° / 109.47°',
    ...buildUniformGeometry(truncOctaRaw),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 4-Fold Orthogonal pose, the Front View forms an octagonal silhouette centered on a square face flanked by four foreshortened hexagons.',
      top:
        'Switching to 3-Fold Corner-Up aligns a regular hexagon perpendicular to the Top View, surrounded by alternating square and hexagonal facets.',
      side:
        'Because it is a space-filling permutohedron, its orthogonal projections align cleanly across all three views in both 4-fold and 2-fold poses.',
    },
  },
  rhombicuboctahedron: {
    id: 'rhombicuboctahedron',
    category: 'archimedean',
    name: 'Rhombicuboctahedron',
    shortName: 'Rhombicuboctahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.4.4.4',
    faceShape: '8 Tri · 18 Sq',
    dihedralAngle: '144.74° / 135°',
    ...buildUniformGeometry(rhombicuboctaRaw),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Along a 4-fold axis, the Front View is a regular octagon bounding a central square surrounded by an inner octagonal band of squares and triangles.',
      top:
        'Displays identical 4-fold octagonal geometry when axis-aligned, and projects a 6-fold hexagonal ring of triangles and squares in 3-fold pose.',
      side:
        'Aligns the equatorial belt of eight squares horizontally with the Front View, with hidden rear triangles dashed behind.',
    },
  },
  'truncated-cuboctahedron': {
    id: 'truncated-cuboctahedron',
    category: 'archimedean',
    name: 'Truncated Cuboctahedron',
    shortName: 'Trunc. Cuboctahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '4.6.8',
    faceShape: '12 Sq · 8 Hex · 6 Oct',
    dihedralAngle: '135° / 125.26° / 144.74°',
    ...buildUniformGeometry(truncCuboctaRaw),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Centers a true regular octagon facing the viewer inside a 12-sided silhouette bounded by squares and foreshortened hexagons.',
      top:
        'In 4-Fold Orthogonal pose, the outer ring forms a crisp 4-fold frame; in 3-Fold pose, a regular hexagon sits flat at the top.',
      side:
        'Maps all 48 vertices in profile, demonstrating how square, hexagonal, and octagonal bands align orthogonally with the Front View.',
    },
  },
  'snub-cube': {
    id: 'snub-cube',
    category: 'archimedean',
    name: 'Snub Cube',
    shortName: 'Snub Cube',
    classificationLabel: 'Archimedean Solid · Chiral',
    schlafli: '3.3.3.3.4',
    faceShape: '32 Tri · 6 Sq',
    dihedralAngle: '142.98° / 153.23°',
    ...buildUniformGeometry(snubCubeRaw),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'The central square face exhibits a characteristic chiral twist relative to the outer silhouette, flanked by rings of equilateral triangles.',
      top:
        'All three 4-fold views share identical chiral symmetry—rotating the solid reveals the handed spiral of triangles around each square.',
      side:
        'Aligns the twisted square faces horizontally with the Front View, where dashed back-face triangles reveal the opposite chiral spiral.',
    },
  },
  icosidodecahedron: {
    id: 'icosidodecahedron',
    category: 'archimedean',
    name: 'Icosidodecahedron',
    shortName: 'Icosidodecahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.5.3.5',
    faceShape: '20 Tri · 12 Pent',
    dihedralAngle: '142.62°',
    ...buildUniformGeometry(icosidodecaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 2-Fold Orthogonal pose, a vertex sits centered while a regular decagon equator slices horizontally or vertically across the projection.',
      top:
        'In 5-Fold Top Axis pose, the Top View looks directly onto a regular pentagon surrounded by a ring of five triangles inside a decagonal rim.',
      side:
        'Aligns the parallel pentagonal faces and equatorial decagon horizons directly across from the Front View.',
    },
  },
  'truncated-dodecahedron': {
    id: 'truncated-dodecahedron',
    category: 'archimedean',
    name: 'Truncated Dodecahedron',
    shortName: 'Trunc. Dodecahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.10.10',
    faceShape: '20 Tri · 12 Dec',
    dihedralAngle: '116.57° / 142.62°',
    ...buildUniformGeometry(truncDodecaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Shows the broad flat parallel decagonal caps in 5-Fold Top Axis pose, bordered by small equilateral triangles at the corners.',
      top:
        'Presents a true regular decagon centered in the Top View, surrounded by alternating triangles and foreshortened decagonal faces.',
      side:
        'Maps the 60 vertices in profile, showing the staggered alignment of the upper and lower decagonal rings.',
    },
  },
  'truncated-icosahedron': {
    id: 'truncated-icosahedron',
    category: 'archimedean',
    name: 'Truncated Icosahedron',
    shortName: 'Trunc. Icosahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '5.6.6',
    faceShape: '12 Pent · 20 Hex',
    dihedralAngle: '138.19° / 142.62°',
    ...buildUniformGeometry(truncIcosaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 5-Fold Top Axis pose, the Front View reveals the classic football/buckyball profile with flat parallel top and bottom pentagonal faces.',
      top:
        'Looks perpendicular onto a regular pentagon ringed by five regular hexagons; in 3-Fold pose it centers a regular hexagon instead.',
      side:
        'Projects the staggered hexagonal and pentagonal belts along the X-axis, aligned horizontally with the Front View.',
    },
  },
  rhombicosidodecahedron: {
    id: 'rhombicosidodecahedron',
    category: 'archimedean',
    name: 'Rhombicosidodecahedron',
    shortName: 'Rhombicosidodecahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '3.4.5.4',
    faceShape: '20 Tri · 30 Sq · 12 Pent',
    dihedralAngle: '159.09° / 148.28°',
    ...buildUniformGeometry(rhombicosidodecaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 2-Fold Orthogonal pose, a square face sits squarely centered in the Front, Top, and Side views inside a near-circular 20-sided hull.',
      top:
        'In 5-Fold Top Axis pose, a central regular pentagon is surrounded by alternating bands of five squares and five triangles.',
      side:
        'Reveals the planar symmetry belts across all 62 faces, with parallel pentagonal and square bands aligned horizontally with Front View.',
    },
  },
  'truncated-icosidodecahedron': {
    id: 'truncated-icosidodecahedron',
    category: 'archimedean',
    name: 'Truncated Icosidodecahedron',
    shortName: 'Trunc. Icosidodecahedron',
    classificationLabel: 'Archimedean Solid',
    schlafli: '4.6.10',
    faceShape: '30 Sq · 20 Hex · 12 Dec',
    dihedralAngle: '148.28° / 142.62° / 159.09°',
    ...buildUniformGeometry(truncIcosidodecaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Centers a square face in 2-Fold Orthogonal pose or shows flat decagonal caps in 5-Fold pose across its 120 vertices.',
      top:
        'In 5-Fold Top Axis pose, a regular decagon sits centered in the plan view, surrounded by an alternating ring of squares and hexagons.',
      side:
        'Projects the full 120-vertex profile aligned horizontally with the Front View; hover any vertex dot to highlight its exact ray across all three views.',
    },
  },
  'snub-dodecahedron': {
    id: 'snub-dodecahedron',
    category: 'archimedean',
    name: 'Snub Dodecahedron',
    shortName: 'Snub Dodecahedron',
    classificationLabel: 'Archimedean Solid · Chiral',
    schlafli: '3.3.3.3.5',
    faceShape: '80 Tri · 12 Pent',
    dihedralAngle: '152.93° / 164.18°',
    ...buildUniformGeometry(snubDodecaRaw),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Displays a chiral icosahedral envelope of 80 equilateral triangles and 12 pentagons tilted relative to the primary coordinate axes.',
      top:
        'In 5-Fold Top Axis pose, a rotated central pentagon sits inside a swirling pinwheel of equilateral triangles.',
      side:
        'Aligns the tilted pentagonal faces horizontally with the Front View, illustrating the handedness of the snub transformation.',
    },
  },
};

// === 13 CATALAN SOLIDS (Duals of the 13 Archimedean Solids) ===
const CATALAN_BASE: Record<CatalanSolidId, PolyhedronDef> = {
  'triakis-tetrahedron': {
    id: 'triakis-tetrahedron',
    category: 'catalan',
    name: 'Triakis Tetrahedron',
    shortName: 'Triakis Tetrahedron',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.6.6',
    faceShape: '12 Isosceles Tri',
    dihedralAngle: '129.52°',
    dualOf: 'Truncated Tetrahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-tetrahedron']),
    presets: TETRAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Shows a regular tetrahedron augmented with four low triangular pyramids; its silhouette reveals the raised central ridges across each base face.',
      top:
        'In 3-Fold Top Axis pose, three raised apexes sit symmetrically inside the triangular outline, forming 12 congruent isosceles facets.',
      side:
        'Aligns the dual ridges horizontally with the Front View, contrasting the sharper base edges against the shallower pyramid slopes.',
    },
  },
  'rhombic-dodecahedron': {
    id: 'rhombic-dodecahedron',
    category: 'catalan',
    name: 'Rhombic Dodecahedron',
    shortName: 'Rhombic Dodecahedron',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.4.3.4',
    faceShape: '12 Rhombi',
    dihedralAngle: '120.00°',
    dualOf: 'Cuboctahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE.cuboctahedron),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 4-Fold Orthogonal pose, the Front View forms a crisp square silhouette partitioned into four congruent rhombic quadrants meeting at the central 4-valent vertex.',
      top:
        'All three 4-fold orthogonal views are identical rhombic-quartered squares; in 3-Fold Corner-Up pose, the Top View transforms into a regular hexagon!',
      side:
        'Demonstrates space-filling honeycomb symmetry, aligning every rhombic diagonal horizontally with the Front View.',
    },
  },
  'triakis-octahedron': {
    id: 'triakis-octahedron',
    category: 'catalan',
    name: 'Triakis Octahedron',
    shortName: 'Triakis Octahedron',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.8.8',
    faceShape: '24 Isosceles Tri',
    dihedralAngle: '147.35°',
    dualOf: 'Truncated Cube',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-cube']),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Along a 4-fold axis, the Front View projects a diamond-faceted octahedron silhouette with eight raised triangular pyramid peaks.',
      top:
        'In 45° Plan pose, the outer boundary becomes a regular octagon with an inscribed square ridge network; 3-Fold centers a 3-valent pyramid peak.',
      side:
        'Shows the obtuse 147.35° dihedral ridges where adjacent triangular facets meet over the octahedral core edges.',
    },
  },
  'tetrakis-hexahedron': {
    id: 'tetrakis-hexahedron',
    category: 'catalan',
    name: 'Tetrakis Hexahedron',
    shortName: 'Tetrakis Hexahedron',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V4.6.6',
    faceShape: '24 Isosceles Tri',
    dihedralAngle: '143.13°',
    dualOf: 'Truncated Octahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-octahedron']),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Projects a cube augmented by six square pyramids—in 4-Fold Orthogonal pose the central pyramid apex sits dead center inside a square boundary.',
      top:
        'Each square pyramid projects its four diagonal ridges from the corners to the center, while four flanking pyramids form the octagonal perimeter.',
      side:
        'Aligns the 4-valent pyramid tips horizontally with the Front View, with hidden rear pyramid edges dashed behind.',
    },
  },
  'deltoidal-icositetrahedron': {
    id: 'deltoidal-icositetrahedron',
    category: 'catalan',
    name: 'Deltoidal Icositetrahedron',
    shortName: 'Deltoidal Icositetra.',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.4.4.4',
    faceShape: '24 Kites',
    dihedralAngle: '138.12°',
    dualOf: 'Rhombicuboctahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE.rhombicuboctahedron),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Along a 4-fold axis, four congruent kite faces meet at the central 4-valent apex inside an octagonal outer envelope.',
      top:
        'Shows clean radial symmetry in both 4-fold (4 kites) and 3-fold (3 kites around a central vertex) orientations.',
      side:
        'Maps the two distinct kite edge lengths cleanly in profile, aligning the equatorial 8-gon belt with the Front View.',
    },
  },
  'disdyakis-dodecahedron': {
    id: 'disdyakis-dodecahedron',
    category: 'catalan',
    name: 'Disdyakis Dodecahedron',
    shortName: 'Disdyakis Dodeca.',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V4.6.8',
    faceShape: '48 Scalene Tri',
    dihedralAngle: '155.08°',
    dualOf: 'Truncated Cuboctahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-cuboctahedron']),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Projects 48 congruent scalene triangles arranged symmetrically around an 8-valent central apex in 4-Fold Orthogonal pose.',
      top:
        'Switches smoothly between 8-fold radial star geometry (4-Fold Orthogonal) and 6-fold hexagonal star geometry (3-Fold Corner-Up).',
      side:
        'Aligns all 26 vertices horizontally with the Front View, displaying the full barycentric subdivision of the octahedral symmetry group.',
    },
  },
  'pentagonal-icositetrahedron': {
    id: 'pentagonal-icositetrahedron',
    category: 'catalan',
    name: 'Pentagonal Icositetrahedron',
    shortName: 'Pent. Icositetra.',
    classificationLabel: 'Catalan Solid · Chiral',
    schlafli: 'V3.3.3.3.4',
    faceShape: '24 Irregular Pent',
    dihedralAngle: '136.31°',
    dualOf: 'Snub Cube',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['snub-cube']),
    presets: OCTAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Centers a 4-fold chiral pinwheel of four congruent pentagons spiraling around the central vertex.',
      top:
        'In 3-Fold Corner-Up pose, the chiral pinwheel transforms into a 3-fold vortex of three pentagons around a 3-valent vertex.',
      side:
        'Projects the asymmetric chiral profile aligned with the Front View, contrasting the short and long pentagonal edges.',
    },
  },
  'rhombic-triacontahedron': {
    id: 'rhombic-triacontahedron',
    category: 'catalan',
    name: 'Rhombic Triacontahedron',
    shortName: 'Rhombic Triaconta.',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.5.3.5',
    faceShape: '30 Golden Rhombi',
    dihedralAngle: '144.00°',
    dualOf: 'Icosidodecahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE.icosidodecahedron),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 2-Fold Orthogonal pose, a single golden rhombus sits dead-center facing the viewer inside a regular decagonal silhouette.',
      top:
        'In 5-Fold Top Axis pose, five golden rhombi meet at the central 5-valent vertex inside a regular decagonal perimeter.',
      side:
        'Projects the icosahedral zonohedron belts along the X-axis; every edge in this Catalan solid has the exact same length!',
    },
  },
  'triakis-icosahedron': {
    id: 'triakis-icosahedron',
    category: 'catalan',
    name: 'Triakis Icosahedron',
    shortName: 'Triakis Icosahedron',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.10.10',
    faceShape: '60 Isosceles Tri',
    dihedralAngle: '160.61°',
    dualOf: 'Truncated Dodecahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-dodecahedron']),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Shows an icosahedron with shallow triangular pyramids raised over each of its 20 faces, creating 60 isosceles facets.',
      top:
        'In 5-Fold Top Axis pose, a 10-valent star ring surrounds the 5-valent icosahedral peak; 3-Fold centers a low pyramid apex.',
      side:
        'Aligns the upper and lower 5-fold vertex rings horizontally with the Front View across its 90 edges.',
    },
  },
  'pentakis-dodecahedron': {
    id: 'pentakis-dodecahedron',
    category: 'catalan',
    name: 'Pentakis Dodecahedron',
    shortName: 'Pentakis Dodeca.',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V5.6.6',
    faceShape: '60 Isosceles Tri',
    dihedralAngle: '156.72°',
    dualOf: 'Truncated Icosahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-icosahedron']),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Projects a dodecahedron augmented by 12 pentagonal pyramids—in 5-Fold Top Axis pose, top and bottom pyramid peaks cap the profile.',
      top:
        'Centers a crisp 5-pointed pentagonal pyramid surrounded by five flanking pyramid ridges inside a 10-sided envelope.',
      side:
        'Maps the geodesic-like triangular subdivisions aligned with the Front View, revealing the dual vertices of the buckyball.',
    },
  },
  'deltoidal-hexecontahedron': {
    id: 'deltoidal-hexecontahedron',
    category: 'catalan',
    name: 'Deltoidal Hexecontahedron',
    shortName: 'Deltoidal Hexeconta.',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V3.4.5.4',
    faceShape: '60 Kites',
    dihedralAngle: '154.12°',
    dualOf: 'Rhombicosidodecahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE.rhombicosidodecahedron),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'In 2-Fold Orthogonal pose, a symmetric kite cross sits centered inside a smooth 20-sided geodesic-like silhouette.',
      top:
        'In 5-Fold Top Axis pose, five congruent kites radiate from the central apex, surrounded by a secondary decagonal kite band.',
      side:
        'Projects all 62 vertices and 120 edges cleanly along the X-axis, aligned horizontally with the Front View.',
    },
  },
  'disdyakis-triacontahedron': {
    id: 'disdyakis-triacontahedron',
    category: 'catalan',
    name: 'Disdyakis Triacontahedron',
    shortName: 'Disdyakis Triaconta.',
    classificationLabel: 'Catalan Solid',
    schlafli: 'V4.6.10',
    faceShape: '120 Scalene Tri',
    dihedralAngle: '164.89°',
    dualOf: 'Truncated Icosidodecahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['truncated-icosidodecahedron']),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Displays the maximal icosahedral subdivision of 120 scalene triangles—centering a 4-valent ridge cross in 2-Fold pose.',
      top:
        'In 5-Fold Top Axis pose, ten triangles alternate in a 10-valent star around the central apex inside a circular-looking 20-gon hull.',
      side:
        'Maps 62 vertices and 180 edges in profile aligned with the Front View; hover any vertex dot to trace its exact ray.',
    },
  },
  'pentagonal-hexecontahedron': {
    id: 'pentagonal-hexecontahedron',
    category: 'catalan',
    name: 'Pentagonal Hexecontahedron',
    shortName: 'Pent. Hexeconta.',
    classificationLabel: 'Catalan Solid · Chiral',
    schlafli: 'V3.3.3.3.5',
    faceShape: '60 Irregular Pent',
    dihedralAngle: '153.18°',
    dualOf: 'Snub Dodecahedron',
    ...buildCatalanFromDual(ARCHIMEDEAN_BASE['snub-dodecahedron']),
    presets: ICOSAHEDRAL_PRESETS,
    viewNotes: {
      front:
        'Projects 60 chiral pentagonal facets in a swirling icosahedral arrangement with 92 vertices and 150 edges.',
      top:
        'In 5-Fold Top Axis pose, five irregular pentagons spiral around the central 5-valent apex; 3-Fold shows a 3-petal vortex.',
      side:
        'Aligns the chiral pentagon bands horizontally with the Front View, revealing the handed dual of the snub dodecahedron.',
    },
  },
};

export const POLYHEDRA: Record<PolyhedronId, PolyhedronDef> = {
  ...PLATONIC_BASE,
  ...ARCHIMEDEAN_BASE,
  ...CATALAN_BASE,
};

export const PLATONIC_SOLID_LIST: PolyhedronDef[] = [
  POLYHEDRA.tetrahedron,
  POLYHEDRA.hexahedron,
  POLYHEDRA.octahedron,
  POLYHEDRA.dodecahedron,
  POLYHEDRA.icosahedron,
];

export const ARCHIMEDEAN_SOLID_LIST: PolyhedronDef[] = [
  POLYHEDRA['truncated-tetrahedron'],
  POLYHEDRA.cuboctahedron,
  POLYHEDRA['truncated-cube'],
  POLYHEDRA['truncated-octahedron'],
  POLYHEDRA.rhombicuboctahedron,
  POLYHEDRA['truncated-cuboctahedron'],
  POLYHEDRA['snub-cube'],
  POLYHEDRA.icosidodecahedron,
  POLYHEDRA['truncated-dodecahedron'],
  POLYHEDRA['truncated-icosahedron'],
  POLYHEDRA.rhombicosidodecahedron,
  POLYHEDRA['truncated-icosidodecahedron'],
  POLYHEDRA['snub-dodecahedron'],
];

export const CATALAN_SOLID_LIST: PolyhedronDef[] = [
  POLYHEDRA['rhombic-dodecahedron'],
  POLYHEDRA['rhombic-triacontahedron'],
  POLYHEDRA['deltoidal-icositetrahedron'],
  POLYHEDRA['deltoidal-hexecontahedron'],
  POLYHEDRA['pentagonal-icositetrahedron'],
  POLYHEDRA['pentagonal-hexecontahedron'],
  POLYHEDRA['triakis-tetrahedron'],
  POLYHEDRA['triakis-octahedron'],
  POLYHEDRA['tetrakis-hexahedron'],
  POLYHEDRA['disdyakis-dodecahedron'],
  POLYHEDRA['triakis-icosahedron'],
  POLYHEDRA['pentakis-dodecahedron'],
  POLYHEDRA['disdyakis-triacontahedron'],
];

export const ALL_SOLIDS_LIST: PolyhedronDef[] = [
  ...PLATONIC_SOLID_LIST,
  ...ARCHIMEDEAN_SOLID_LIST,
  ...CATALAN_SOLID_LIST,
];

export function rotateVec3(v: Vec3, angles: RotationAngles): Vec3 {
  const yaw = angles.yaw * DEG_TO_RAD;
  const pitch = angles.pitch * DEG_TO_RAD;
  const roll = angles.roll * DEG_TO_RAD;

  // 1. Yaw around Y
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v.x * cy + v.z * sy;
  const y1 = v.y;
  const z1 = -v.x * sy + v.z * cy;

  // 2. Pitch around X
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  const x2 = x1;
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  // 3. Roll around Z
  const cz = Math.cos(roll);
  const sz = Math.sin(roll);
  const x3 = x2 * cz - y2 * sz;
  const y3 = x2 * sz + y2 * cz;
  const z3 = z2;

  return { x: x3, y: y3, z: z3 };
}

export interface ProjectedVertex {
  id: number;
  label: string;
  pos2d: Vec2;
  depth: number;
  world: Vec3;
}

export interface ProjectedFace {
  id: number;
  points: Vec2[];
  depth: number;
  normal: Vec3;
  lightIntensity: number;
  visible: boolean;
}

export interface ProjectedEdge {
  id: number;
  a: Vec2;
  b: Vec2;
  vertexA: number;
  vertexB: number;
  visible: boolean;
  isSilhouette: boolean;
}

export interface ViewProjection {
  kind: ViewKind;
  title: string;
  planeLabel: string;
  directionLabel: string;
  vertices: ProjectedVertex[];
  faces: ProjectedFace[];
  edges: ProjectedEdge[];
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  };
}

export function getRotatedVertices(
  solid: PolyhedronDef,
  angles: RotationAngles
): Vec3[] {
  return solid.vertices.map((v) => rotateVec3(v.position, angles));
}

function projectPointForView(
  p: Vec3,
  kind: ViewKind
): { pos2d: Vec2; depth: number } {
  if (kind === 'front') {
    return { pos2d: { x: p.x, y: -p.y }, depth: p.z };
  }
  if (kind === 'top') {
    return { pos2d: { x: p.x, y: p.z }, depth: p.y };
  }
  // Third-angle Right Side View (looking from +X toward -X)
  return { pos2d: { x: -p.z, y: -p.y }, depth: p.x };
}

function getViewDirection(kind: ViewKind): Vec3 {
  if (kind === 'front') return { x: 0, y: 0, z: 1 };
  if (kind === 'top') return { x: 0, y: 1, z: 0 };
  return { x: 1, y: 0, z: 0 };
}

function computeFaceNormal(rotatedVertices: Vec3[], face: SolidFace): Vec3 {
  const p0 = rotatedVertices[face.vertices[0]];
  const p1 = rotatedVertices[face.vertices[1]];
  const p2 = rotatedVertices[face.vertices[2]];
  return normalizeVec3(crossVec3(subVec3(p1, p0), subVec3(p2, p0)));
}

export function computeViewProjection(
  solid: PolyhedronDef,
  rotatedVertices: Vec3[],
  kind: ViewKind
): ViewProjection {
  const viewDir = getViewDirection(kind);
  const lightDir = normalizeVec3({ x: -0.45, y: 0.72, z: 0.53 });
  const EPS = 1e-4;

  const vertices: ProjectedVertex[] = rotatedVertices.map((world, idx) => {
    const { pos2d, depth } = projectPointForView(world, kind);
    return {
      id: idx,
      label: solid.vertices[idx].label,
      pos2d,
      depth,
      world,
    };
  });

  const faceNormals = solid.faces.map((face) => computeFaceNormal(rotatedVertices, face));

  const faces: ProjectedFace[] = solid.faces
    .map((face, idx) => {
      const normal = faceNormals[idx];
      const facingDot = dotVec3(normal, viewDir);
      const visible = facingDot > EPS;
      const avgDepth =
        face.vertices.reduce((sum, vIdx) => sum + vertices[vIdx].depth, 0) /
        face.vertices.length;
      const light = Math.max(0.15, Math.min(1, 0.52 + 0.48 * dotVec3(normal, lightDir)));

      return {
        id: face.id,
        points: face.vertices.map((vIdx) => vertices[vIdx].pos2d),
        depth: avgDepth,
        normal,
        lightIntensity: light,
        visible,
      };
    })
    .filter((f) => f.visible)
    .sort((a, b) => a.depth - b.depth);

  const edges: ProjectedEdge[] = solid.edges.map((edge) => {
    const [f1, f2] = edge.faces;
    const d1 = dotVec3(faceNormals[f1], viewDir);
    const d2 = dotVec3(faceNormals[f2], viewDir);

    const visible = d1 > -EPS || d2 > -EPS;
    const isSilhouette = (d1 > -EPS && d2 <= EPS) || (d2 > -EPS && d1 <= EPS);

    return {
      id: edge.id,
      a: vertices[edge.a].pos2d,
      b: vertices[edge.b].pos2d,
      vertexA: edge.a,
      vertexB: edge.b,
      visible,
      isSilhouette,
    };
  });

  const xs = vertices.map((v) => v.pos2d.x);
  const ys = vertices.map((v) => v.pos2d.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const meta = {
    front: {
      title: 'Front View',
      planeLabel: 'XY Elevation',
      directionLabel: 'Viewed from +Z',
    },
    top: {
      title: 'Top View',
      planeLabel: 'XZ Plan',
      directionLabel: 'Viewed from +Y',
    },
    side: {
      title: 'Right Side View',
      planeLabel: 'ZY Profile',
      directionLabel: 'Viewed from +X',
    },
  }[kind];

  return {
    kind,
    ...meta,
    vertices,
    faces,
    edges,
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}

export interface IsometricProjectedData {
  vertices: ProjectedVertex[];
  faces: ProjectedFace[];
  edges: ProjectedEdge[];
}

export function computeIsometricPreview(
  solid: PolyhedronDef,
  rotatedVertices: Vec3[],
  cameraTilt = 26,
  cameraAzimuth = 34
): IsometricProjectedData {
  const az = cameraAzimuth * DEG_TO_RAD;
  const el = cameraTilt * DEG_TO_RAD;
  const ca = Math.cos(az);
  const sa = Math.sin(az);
  const ce = Math.cos(el);
  const se = Math.sin(el);

  const toCamera = (p: Vec3): Vec3 => {
    const x1 = p.x * ca - p.z * sa;
    const z1 = p.x * sa + p.z * ca;
    const y2 = p.y * ce - z1 * se;
    const z2 = p.y * se + z1 * ce;
    return { x: x1, y: y2, z: z2 };
  };

  const camVerts = rotatedVertices.map(toCamera);
  const lightDir = normalizeVec3({ x: -0.4, y: 0.75, z: 0.55 });
  const viewDir = { x: 0, y: 0, z: 1 };
  const EPS = 1e-4;

  const vertices: ProjectedVertex[] = camVerts.map((cv, idx) => ({
    id: idx,
    label: solid.vertices[idx].label,
    pos2d: { x: cv.x, y: -cv.y },
    depth: cv.z,
    world: rotatedVertices[idx],
  }));

  const faceNormals = solid.faces.map((face) => computeFaceNormal(camVerts, face));

  const faces: ProjectedFace[] = solid.faces
    .map((face, idx) => {
      const normal = faceNormals[idx];
      const visible = dotVec3(normal, viewDir) > EPS;
      const avgDepth =
        face.vertices.reduce((sum, vIdx) => sum + camVerts[vIdx].z, 0) /
        face.vertices.length;
      const light = Math.max(0.18, Math.min(1, 0.5 + 0.5 * dotVec3(normal, lightDir)));
      return {
        id: face.id,
        points: face.vertices.map((vIdx) => vertices[vIdx].pos2d),
        depth: avgDepth,
        normal,
        lightIntensity: light,
        visible,
      };
    })
    .filter((f) => f.visible)
    .sort((a, b) => a.depth - b.depth);

  const edges: ProjectedEdge[] = solid.edges.map((edge) => {
    const [f1, f2] = edge.faces;
    const d1 = dotVec3(faceNormals[f1], viewDir);
    const d2 = dotVec3(faceNormals[f2], viewDir);
    return {
      id: edge.id,
      a: vertices[edge.a].pos2d,
      b: vertices[edge.b].pos2d,
      vertexA: edge.a,
      vertexB: edge.b,
      visible: d1 > -EPS || d2 > -EPS,
      isSilhouette: (d1 > -EPS && d2 <= EPS) || (d2 > -EPS && d1 <= EPS),
    };
  });

  return { vertices, faces, edges };
}

export function generateOrthographicSvgString(options: {
  solid: PolyhedronDef;
  front: ViewProjection;
  top: ViewProjection;
  side: ViewProjection;
  showHidden: boolean;
  showProjectionLines: boolean;
  showLabels: boolean;
  showShading: boolean;
  angles: RotationAngles;
}): string {
  const {
    solid,
    front,
    top,
    side,
    showHidden,
    showProjectionLines,
    showLabels,
    showShading,
    angles,
  } = options;

  const width = 920;
  const height = 740;
  const scale = 115;
  const offset = 290;

  const frontCx = 275;
  const frontCy = 495;
  const topCx = frontCx;
  const topCy = frontCy - offset;
  const sideCx = frontCx + offset;
  const sideCy = frontCy;

  const denseVerts = solid.vertices.length > 24;

  const renderViewSvg = (view: ViewProjection, cx: number, cy: number) => {
    const parts: string[] = [];
    if (showShading) {
      view.faces.forEach((f) => {
        const pts = f.points
          .map((p) => `${(cx + p.x * scale).toFixed(2)},${(cy + p.y * scale).toFixed(2)}`)
          .join(' ');
        const alpha = (0.06 + f.lightIntensity * 0.14).toFixed(3);
        parts.push(`<polygon points="${pts}" fill="rgba(2, 132, 199, ${alpha})" />`);
      });
    }
    if (showHidden) {
      view.edges
        .filter((e) => !e.visible)
        .forEach((e) => {
          parts.push(
            `<line x1="${(cx + e.a.x * scale).toFixed(2)}" y1="${(cy + e.a.y * scale).toFixed(2)}" x2="${(cx + e.b.x * scale).toFixed(2)}" y2="${(cy + e.b.y * scale).toFixed(2)}" stroke="#94a3b8" stroke-width="${denseVerts ? '0.95' : '1.25'}" stroke-dasharray="4 3.5" stroke-linecap="round" opacity="${denseVerts ? '0.65' : '0.9'}" />`
          );
        });
    }
    view.edges
      .filter((e) => e.visible)
      .forEach((e) => {
        parts.push(
          `<line x1="${(cx + e.a.x * scale).toFixed(2)}" y1="${(cy + e.a.y * scale).toFixed(2)}" x2="${(cx + e.b.x * scale).toFixed(2)}" y2="${(cy + e.b.y * scale).toFixed(2)}" stroke="#0f172a" stroke-width="${e.isSilhouette ? '2.1' : denseVerts ? '1.3' : '1.65'}" stroke-linecap="round" />`
        );
      });
    if (showLabels) {
      const fontSize = view.vertices.length > 10 ? 8.5 : 10;
      view.vertices.forEach((v) => {
        const vx = cx + v.pos2d.x * scale;
        const vy = cy + v.pos2d.y * scale;
        parts.push(
          `<circle cx="${vx.toFixed(2)}" cy="${vy.toFixed(2)}" r="${denseVerts ? '2' : '2.75'}" fill="#0284c7" />`
        );
        if (!denseVerts) {
          parts.push(
            `<text x="${(vx + 7).toFixed(2)}" y="${(vy - 6).toFixed(2)}" font-family="monospace" font-size="${fontSize}" fill="#334155">${v.label}</text>`
          );
        }
      });
    }
    parts.push(
      `<text x="${cx}" y="${cy + 148}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="600" fill="#0f172a">${view.title.toUpperCase()}</text>`
    );
    return parts.join('\n    ');
  };

  const projLines: string[] = [];
  if (showProjectionLines) {
    const rayOpacity = denseVerts ? '0.35' : '0.75';
    const rayWidth = denseVerts ? '0.6' : '0.85';
    front.vertices.forEach((fv, idx) => {
      const tv = top.vertices[idx];
      const sv = side.vertices[idx];
      const fx = frontCx + fv.pos2d.x * scale;
      const fy = frontCy + fv.pos2d.y * scale;
      const tx = topCx + tv.pos2d.x * scale;
      const ty = topCy + tv.pos2d.y * scale;
      const sx = sideCx + sv.pos2d.x * scale;
      const sy = sideCy + sv.pos2d.y * scale;

      projLines.push(
        `<line x1="${tx.toFixed(2)}" y1="${ty.toFixed(2)}" x2="${fx.toFixed(2)}" y2="${fy.toFixed(2)}" stroke="#cbd5e1" stroke-width="${rayWidth}" stroke-dasharray="3 3" opacity="${rayOpacity}" />`
      );
      projLines.push(
        `<line x1="${fx.toFixed(2)}" y1="${fy.toFixed(2)}" x2="${sx.toFixed(2)}" y2="${sy.toFixed(2)}" stroke="#cbd5e1" stroke-width="${rayWidth}" stroke-dasharray="3 3" opacity="${rayOpacity}" />`
      );
    });
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#ffffff" />
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="#cbd5e1" stroke-width="1.5" />
  <text x="40" y="52" font-family="sans-serif" font-size="16" font-weight="700" fill="#0f172a">${solid.name.toUpperCase()} — ORTHOGONAL PROJECTIONS</text>
  <text x="40" y="72" font-family="monospace" font-size="11" fill="#64748b">${solid.classificationLabel.toUpperCase()} · ${solid.faceShape.toUpperCase()} · PITCH ${angles.pitch.toFixed(1)}° · YAW ${angles.yaw.toFixed(1)}° · ROLL ${angles.roll.toFixed(1)}°</text>
  <g>
    ${projLines.join('\n    ')}
  </g>
  <g>
    ${renderViewSvg(top, topCx, topCy)}
    ${renderViewSvg(front, frontCx, frontCy)}
    ${renderViewSvg(side, sideCx, sideCy)}
  </g>
</svg>`;
}

export function generateIsometricSvgString(options: {
  solid: PolyhedronDef;
  rotatedVertices: Vec3[];
  showHidden: boolean;
  showLabels: boolean;
  angles: RotationAngles;
}): string {
  const { solid, rotatedVertices, showHidden, showLabels, angles } = options;
  const iso = computeIsometricPreview(solid, rotatedVertices);
  const width = 480;
  const height = 420;
  const cx = 240;
  const cy = 215;
  const scale = 132;
  const denseVerts = solid.vertices.length > 24;

  const parts: string[] = [];

  iso.faces.forEach((face) => {
    const pts = face.points
      .map((p) => `${(cx + p.x * scale).toFixed(2)},${(cy + p.y * scale).toFixed(2)}`)
      .join(' ');
    const l = Math.round(236 - (1 - face.lightIntensity) * 58);
    parts.push(
      `<polygon points="${pts}" fill="rgb(${Math.max(185, l - 28)}, ${Math.max(205, l - 6)}, ${Math.min(255, l + 16)})" fill-opacity="0.88" />`
    );
  });

  if (showHidden) {
    iso.edges
      .filter((e) => !e.visible)
      .forEach((e) => {
        parts.push(
          `<line x1="${(cx + e.a.x * scale).toFixed(2)}" y1="${(cy + e.a.y * scale).toFixed(2)}" x2="${(cx + e.b.x * scale).toFixed(2)}" y2="${(cy + e.b.y * scale).toFixed(2)}" stroke="#94a3b8" stroke-width="${denseVerts ? '0.95' : '1.25'}" stroke-dasharray="4 4" stroke-linecap="round" opacity="0.7" />`
        );
      });
  }

  iso.edges
    .filter((e) => e.visible)
    .forEach((e) => {
      parts.push(
        `<line x1="${(cx + e.a.x * scale).toFixed(2)}" y1="${(cy + e.a.y * scale).toFixed(2)}" x2="${(cx + e.b.x * scale).toFixed(2)}" y2="${(cy + e.b.y * scale).toFixed(2)}" stroke="#0f172a" stroke-width="${e.isSilhouette ? '2.2' : denseVerts ? '1.3' : '1.65'}" stroke-linecap="round" />`
      );
    });

  if (showLabels) {
    iso.vertices.forEach((v) => {
      const vx = cx + v.pos2d.x * scale;
      const vy = cy + v.pos2d.y * scale;
      parts.push(
        `<circle cx="${vx.toFixed(2)}" cy="${vy.toFixed(2)}" r="${denseVerts ? '2' : '2.75'}" fill="#0284c7" stroke="#ffffff" stroke-width="0.8" />`
      );
      if (!denseVerts) {
        parts.push(
          `<text x="${(vx + (v.pos2d.x >= 0 ? 10 : -10)).toFixed(2)}" y="${(vy + (v.pos2d.y >= 0 ? 12 : -6)).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">${v.label}</text>`
        );
      }
    });
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#ffffff" />
  <rect x="16" y="16" width="${width - 32}" height="${height - 32}" fill="none" stroke="#cbd5e1" stroke-width="1.25" />
  <text x="32" y="42" font-family="sans-serif" font-size="14" font-weight="700" fill="#0f172a">${solid.name.toUpperCase()} — 3D VIEW</text>
  <text x="32" y="59" font-family="monospace" font-size="10" fill="#64748b">${solid.classificationLabel.toUpperCase()} · PITCH ${angles.pitch.toFixed(1)}° · YAW ${angles.yaw.toFixed(1)}° · ROLL ${angles.roll.toFixed(1)}°</text>
  <g>
    ${parts.join('\n    ')}
  </g>
</svg>`;
}
