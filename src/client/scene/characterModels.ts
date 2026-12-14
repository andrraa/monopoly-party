import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PawnId } from '@shared/types/game';

const matCache = new Map<string, THREE.MeshLambertMaterial>();

export function pmMat(
  color: string,
  _roughness = 0.78,
  extra?: THREE.MeshStandardMaterialParameters
): THREE.MeshLambertMaterial {
  const emissive = extra?.emissive;
  const emissiveIntensity = extra?.emissiveIntensity;
  const transparent = extra?.transparent;
  const opacity = extra?.opacity;
  const side = extra?.side;
  const key = `${color}|${emissive ? new THREE.Color(emissive).getHexString() : ''}|${emissiveIntensity ?? ''}|${transparent ?? ''}|${opacity ?? ''}|${side ?? ''}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color: new THREE.Color(color),
      flatShading: true,
      ...(emissive !== undefined ? { emissive } : {}),
      ...(emissiveIntensity !== undefined ? { emissiveIntensity } : {}),
      ...(transparent !== undefined ? { transparent } : {}),
      ...(opacity !== undefined ? { opacity } : {}),
      ...(side !== undefined ? { side } : {}),
    });
    matCache.set(key, mat);
  }
  return mat;
}

/**
 * Merges static child meshes sharing the same material and shadow flags into
 * single batched meshes, dramatically cutting WebGL draw calls.
 */
export function optimizeStaticGroup(
  root: THREE.Group,
  skipRoots?: Iterable<THREE.Object3D>
): THREE.Group {
  const skipSet = new Set<THREE.Object3D>(skipRoots ?? []);
  const buckets = new Map<
    string,
    {
      material: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      meshes: THREE.Mesh[];
    }
  >();

  const collect = (obj: THREE.Object3D) => {
    if (obj !== root && skipSet.has(obj)) return;
    if (obj instanceof THREE.Mesh && !Array.isArray(obj.material)) {
      const mat = obj.material;
      const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: obj.castShadow,
          receiveShadow: obj.receiveShadow,
          meshes: [],
        };
        buckets.set(key, bucket);
      }
      bucket.meshes.push(obj);
      return;
    }
    for (const child of obj.children) {
      collect(child);
    }
  };

  root.updateMatrixWorld(true);
  collect(root);

  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const needsUv = Boolean((bucket.material as THREE.MeshLambertMaterial).map);
    const prepared: THREE.BufferGeometry[] = [];
    let valid = true;

    for (const mesh of bucket.meshes) {
      const src = mesh.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      relMatrix.multiplyMatrices(invRoot, mesh.matrixWorld);
      g.applyMatrix4(relMatrix);

      if (!g.getAttribute('normal')) {
        g.computeVertexNormals();
      }
      // Keep consistent attributes across geometries so mergeGeometries succeeds
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName === 'position' || attrName === 'normal') continue;
        if (needsUv && attrName === 'uv') continue;
        g.deleteAttribute(attrName);
      }
      if (needsUv && !g.getAttribute('uv')) {
        valid = false;
      }
      prepared.push(g);
    }

    if (!valid) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!merged) continue;

    for (const mesh of bucket.meshes) {
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose();
    }

    const combined = new THREE.Mesh(merged, bucket.material);
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    root.add(combined);
  }

  return root;
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  if (ry) m.rotation.y = ry;
  if (rz) m.rotation.z = rz;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const BOX = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const SPH = (r: number, w = 14, h = 11) => new THREE.SphereGeometry(r, w, h);
const CYL = (rt: number, rb: number, h: number, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s);
const CONE = (r: number, h: number, s = 14) => new THREE.ConeGeometry(r, h, s);
const TOR = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 20, arc);

export function addLimb(
  parent: THREE.Object3D,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  r: number,
  material: THREE.Material
): THREE.Mesh {
  const a = new THREE.Vector3(x1, y1, z1);
  const b = new THREE.Vector3(x2, y2, z2);
  const len = a.distanceTo(b);
  const m = addMesh(parent, CYL(r, r * 0.85, len, 9), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

function addEye(parent: THREE.Object3D, x: number, y: number, z: number, r = 0.032) {
  const eye = addMesh(parent, SPH(r, 8, 6), pmMat('#241812', 0.35), x, y, z);
  eye.castShadow = false;
  eye.receiveShadow = false;
}

function buildKomodo(): THREE.Group {
  const g = new THREE.Group();
  const body = addMesh(g, SPH(0.28, 16, 12), pmMat('#5da34c'), 0, 0.28, -0.02);
  body.scale.set(0.84, 0.64, 1.24);
  const belly = addMesh(g, SPH(0.24, 14, 10), pmMat('#8fce7d'), 0, 0.21, 0.02);
  belly.scale.set(0.72, 0.46, 1.08);
  const head = addMesh(g, SPH(0.16, 14, 11), pmMat('#6cb45a'), 0, 0.36, 0.34);
  head.scale.set(0.85, 0.72, 1.15);
  const snout = addMesh(g, BOX(0.19, 0.12, 0.24), pmMat('#6cb45a'), 0, 0.31, 0.52);
  snout.rotation.x = 0.06;
  addMesh(g, BOX(0.16, 0.05, 0.2), pmMat('#4c8a3f'), 0, 0.25, 0.51);
  addEye(g, -0.095, 0.44, 0.39, 0.036);
  addEye(g, 0.095, 0.44, 0.39, 0.036);
  addMesh(g, SPH(0.042, 10, 8), pmMat('#fff3d6'), -0.095, 0.43, 0.36).scale.set(1, 1, 0.6);
  addMesh(g, SPH(0.042, 10, 8), pmMat('#fff3d6'), 0.095, 0.43, 0.36).scale.set(1, 1, 0.6);

  const tongue = new THREE.Group();
  tongue.position.set(0, 0.28, 0.63);
  g.add(tongue);
  addMesh(tongue, BOX(0.032, 0.015, 0.12), pmMat('#d94f4f', 0.5), 0, 0, 0.05);
  addMesh(tongue, BOX(0.028, 0.015, 0.08), pmMat('#d94f4f', 0.5), -0.03, 0, 0.13, 0, 0.5, 0);
  addMesh(tongue, BOX(0.028, 0.015, 0.08), pmMat('#d94f4f', 0.5), 0.03, 0, 0.13, 0, -0.5, 0);

  for (let i = 0; i < 5; i++) {
    const z = 0.24 - i * 0.15;
    const s = 1 - i * 0.1;
    addMesh(
      g,
      CONE(0.072 * s, 0.16 * s, 4),
      pmMat('#3d7a33'),
      0,
      0.5 - Math.abs(i - 1.6) * 0.03,
      z,
      0,
      Math.PI / 4,
      0
    );
  }

  // Curled tail stays compact within base disc so Komo never spills outside its tile
  const tail = new THREE.Group();
  tail.position.set(0, 0.26, -0.32);
  g.add(tail);
  const segs: Array<[number, number, number, number, number]> = [
    [0, 0, -0.1, 0.1, 0],
    [0.12, -0.02, -0.22, 0.085, 0.7],
    [0.27, -0.04, -0.25, 0.068, 1.4],
    [0.37, -0.05, -0.16, 0.05, 2.05],
  ];
  for (const s of segs) {
    const m = addMesh(tail, CONE(s[3], 0.26, 10), pmMat('#4c8a3f'), s[0], s[1], s[2]);
    m.rotation.set(-Math.PI / 2 + 0.15, 0, 0);
    m.rotateY(s[4]);
  }

  const legs: Array<[number, number]> = [
    [-0.22, 0.22],
    [0.22, 0.22],
    [-0.23, -0.24],
    [0.23, -0.24],
  ];
  for (const p of legs) {
    addLimb(g, p[0] * 0.7, 0.24, p[1], p[0] * 1.18, 0.05, p[1] + (p[1] > 0 ? 0.08 : -0.08), 0.058, pmMat('#4c8a3f'));
    addMesh(
      g,
      SPH(0.065, 10, 8),
      pmMat('#3d7a33'),
      p[0] * 1.22,
      0.045,
      p[1] + (p[1] > 0 ? 0.1 : -0.1)
    ).scale.set(1, 0.55, 1.2);
  }

  g.userData.parts = { tail, tongue };
  return g;
}

function buildOndel(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, CYL(0.16, 0.34, 0.7, 18), pmMat('#c94c3a'), 0, 0.35, 0);
  const rings: Array<[number, number, string]> = [
    [0.2, 0.28, '#f2b705'],
    [0.36, 0.238, '#7fd1c0'],
    [0.52, 0.198, '#f2b705'],
  ];
  for (const r of rings) {
    addMesh(g, TOR(r[1], 0.026), pmMat(r[2], 0.6), 0, r[0], 0, Math.PI / 2, 0, 0);
  }
  addLimb(g, -0.15, 0.58, 0, -0.38, 0.42, 0.06, 0.052, pmMat('#a83a2b'));
  addLimb(g, 0.15, 0.58, 0, 0.38, 0.42, 0.06, 0.052, pmMat('#a83a2b'));
  addMesh(g, SPH(0.062, 10, 8), pmMat('#f0c297', 0.6), -0.4, 0.4, 0.07);
  addMesh(g, SPH(0.062, 10, 8), pmMat('#f0c297', 0.6), 0.4, 0.4, 0.07);
  const head = addMesh(g, SPH(0.21, 18, 14), pmMat('#fff7e6', 0.55), 0, 0.87, 0);
  head.scale.set(0.94, 1.06, 0.94);
  addEye(g, -0.075, 0.91, 0.175, 0.032);
  addEye(g, 0.075, 0.91, 0.175, 0.032);
  addMesh(g, SPH(0.05, 10, 8), pmMat('#f2a49a', 0.6), -0.13, 0.82, 0.15).scale.set(1, 0.8, 0.5);
  addMesh(g, SPH(0.05, 10, 8), pmMat('#f2a49a', 0.6), 0.13, 0.82, 0.15).scale.set(1, 0.8, 0.5);
  const smile = addMesh(g, TOR(0.07, 0.016, Math.PI), pmMat('#c94c3a', 0.5), 0, 0.835, 0.185, 0, 0, Math.PI);
  smile.castShadow = false;

  // Prominent 3D starburst kembang kelapa crown so Oni reads unmistakably from Top-Down AND Diorama
  const crown = new THREE.Group();
  crown.position.set(0, 1.03, 0);
  g.add(crown);
  // Central golden headband ring on top of head
  addMesh(crown, TOR(0.15, 0.032), pmMat('#f2b705', 0.45), 0, 0.02, 0, Math.PI / 2, 0, 0);
  const cols = [
    '#facc15',
    '#ec4899',
    '#14b8a6',
    '#fb923c',
    '#a3e635',
    '#f43f5e',
    '#38bdf8',
    '#facc15',
    '#ec4899',
    '#14b8a6',
  ];
  // Radial starburst ring of 10 flowers (visible as vivid flower halo from straight above)
  for (let i = 0; i < 10; i++) {
    const yaw = (i / 10) * Math.PI * 2;
    const rad = 0.36;
    const x = Math.cos(yaw) * rad;
    const z = Math.sin(yaw) * rad;
    const y = 0.24 + (i % 2) * 0.08;
    addLimb(crown, 0, 0.02, 0, x, y, z, 0.015, pmMat('#8a5a2b'));
    addMesh(crown, SPH(0.095, 10, 8), pmMat(cols[i], 0.45), x, y + 0.02, z);
    addMesh(crown, SPH(0.048, 8, 6), pmMat('#ffffff', 0.4), x * 1.08, y + 0.09, z * 1.08);
  }
  // Tall center finial blossom
  addLimb(crown, 0, 0.04, 0, 0, 0.38, 0, 0.018, pmMat('#8a5a2b'));
  addMesh(crown, SPH(0.105, 10, 8), pmMat('#facc15', 0.4), 0, 0.41, 0);

  g.userData.parts = { crown };
  return g;
}

function buildBakso(): THREE.Group {
  const g = new THREE.Group();
  // Compact warm orange wooden cart body centered closely around origin so it fits neatly inside the base disc
  addMesh(g, BOX(0.54, 0.38, 0.44), pmMat('#f07d2b'), -0.1, 0.42, 0);
  addMesh(g, BOX(0.6, 0.065, 0.5), pmMat('#b85216'), -0.1, 0.64, 0);
  // Subtle red/cream front apron stripe on cart
  addMesh(g, BOX(0.58, 0.07, 0.04), pmMat('#c94c3a'), -0.1, 0.58, 0.24);
  addMesh(g, BOX(0.58, 0.07, 0.04), pmMat('#c94c3a'), -0.1, 0.58, -0.24);

  // Cart wheels + rear stands
  addMesh(g, TOR(0.18, 0.042), pmMat('#2a1c10', 0.6), -0.26, 0.18, 0.25);
  addMesh(g, CYL(0.06, 0.06, 0.055, 10), pmMat('#f2b705', 0.5), -0.26, 0.18, 0.25, Math.PI / 2, 0, 0);
  addMesh(g, TOR(0.18, 0.042), pmMat('#2a1c10', 0.6), -0.26, 0.18, -0.25);
  addMesh(g, CYL(0.06, 0.06, 0.055, 10), pmMat('#f2b705', 0.5), -0.26, 0.18, -0.25, Math.PI / 2, 0, 0);
  addLimb(g, 0.1, 0.24, 0.16, 0.15, 0.02, 0.18, 0.03, pmMat('#5f3c1a'));
  addLimb(g, 0.1, 0.24, -0.16, 0.15, 0.02, -0.18, 0.03, pmMat('#5f3c1a'));

  // Oversized iconic WHITE/CREAM porcelain Bakso Bowl (never blue so it never clashes with blue player color)
  const bowl = new THREE.Group();
  bowl.position.set(-0.1, 0.68, 0);
  g.add(bowl);
  // Bright cream-white porcelain bowl exterior + red decorative rim band
  addMesh(bowl, CYL(0.41, 0.22, 0.34, 20), pmMat('#fffaf0', 0.35), 0, 0.17, 0);
  addMesh(bowl, TOR(0.38, 0.034), pmMat('#d6362a', 0.4), 0, 0.27, 0, Math.PI / 2, 0, 0);
  addMesh(bowl, TOR(0.405, 0.04), pmMat('#ffffff', 0.35), 0, 0.33, 0, Math.PI / 2, 0, 0);
  // Warm golden broth surface
  addMesh(bowl, CYL(0.36, 0.36, 0.035, 20), pmMat('#f5d78e', 0.4), 0, 0.32, 0);
  // Rich brown meatballs + red chili & green scallion accents
  const balls: Array<[number, number, number]> = [
    [-0.13, 0.09, 0.098],
    [0.12, -0.09, 0.1],
    [0.09, 0.14, 0.088],
    [-0.08, -0.13, 0.088],
  ];
  for (const [bx, bz, br] of balls) {
    addMesh(bowl, SPH(br, 10, 8), pmMat('#6b3e1e', 0.55), bx, 0.37, bz);
  }
  const scallions: Array<[number, number, string]> = [
    [0, 0, '#d6362a'],
    [-0.19, -0.05, '#2e9e6b'],
    [0.19, 0.04, '#2e9e6b'],
  ];
  for (const [sx, sz, col] of scallions) {
    addMesh(bowl, CYL(0.042, 0.042, 0.03, 8), pmMat(col), sx, 0.355, sz);
  }
  // Bold diagonal chopsticks with crimson tips jutting out of the bowl
  addLimb(bowl, -0.14, 0.34, -0.08, 0.4, 0.78, 0.26, 0.028, pmMat('#4a2c10'));
  addLimb(bowl, -0.08, 0.34, -0.14, 0.46, 0.7, 0.12, 0.028, pmMat('#4a2c10'));
  addMesh(bowl, SPH(0.034, 8, 6), pmMat('#d6362a'), 0.4, 0.78, 0.26);
  addMesh(bowl, SPH(0.034, 8, 6), pmMat('#d6362a'), 0.46, 0.7, 0.12);

  // Rising translucent white steam spheres right above the rooftop bowl
  const steam = new THREE.Group();
  steam.position.set(-0.1, 1.08, 0);
  g.add(steam);
  for (let i = 0; i < 3; i++) {
    const sMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      flatShading: true,
    });
    const s = addMesh(steam, SPH(0.09, 8, 6), sMat, (i - 1) * 0.12, i * 0.18, 0);
    s.castShadow = false;
    s.receiveShadow = false;
  }

  // Taller seller standing right behind cart (neutral warm apron so no player-color mimicry)
  const seller = new THREE.Group();
  seller.position.set(0.34, 0, 0);
  seller.rotation.y = -Math.PI / 2;
  g.add(seller);
  addLimb(seller, -0.07, 0.5, 0, -0.09, 0.03, 0.07, 0.052, pmMat('#3b2f24'));
  addLimb(seller, 0.07, 0.5, 0, 0.1, 0.03, -0.07, 0.052, pmMat('#3b2f24'));
  const torso = addMesh(seller, CYL(0.135, 0.16, 0.46, 12), pmMat('#f5ecd8'), 0, 0.74, 0.02);
  torso.rotation.x = 0.1;
  addLimb(seller, -0.14, 0.9, 0.04, -0.19, 0.72, 0.24, 0.042, pmMat('#f5ecd8'));
  addLimb(seller, 0.14, 0.9, 0.04, 0.19, 0.72, 0.24, 0.042, pmMat('#f5ecd8'));
  addMesh(seller, SPH(0.155, 14, 10), pmMat('#f0c297', 0.6), 0, 1.12, 0.05);
  const cap = addMesh(seller, SPH(0.16, 14, 10), pmMat('#c94c3a', 0.6), 0, 1.18, 0.04);
  cap.scale.set(1, 0.62, 1);
  addMesh(seller, BOX(0.22, 0.03, 0.13), pmMat('#a83a2b'), 0, 1.15, 0.19);
  addEye(seller, -0.055, 1.13, 0.195, 0.026);
  addEye(seller, 0.055, 1.13, 0.195, 0.026);
  // Push handles from cart to seller
  addLimb(g, 0.16, 0.64, 0.16, 0.3, 0.7, 0.16, 0.024, pmMat('#5f3c1a'));
  addLimb(g, 0.16, 0.64, -0.16, 0.3, 0.7, -0.16, 0.024, pmMat('#5f3c1a'));

  g.userData.parts = { steam };
  return g;
}

function buildBecak(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, BOX(0.56, 0.34, 0.5), pmMat('#17a892'), 0, 0.42, 0.18);
  addMesh(g, BOX(0.5, 0.1, 0.42), pmMat('#f2b705', 0.65), 0, 0.62, 0.18);
  addMesh(g, BOX(0.56, 0.4, 0.09), pmMat('#12907f'), 0, 0.72, -0.08);
  const canL = addMesh(g, BOX(0.64, 0.045, 0.52), pmMat('#12907f', 0.65), 0, 0.94, 0.3);
  canL.rotation.x = 0.62;
  const canR = addMesh(g, BOX(0.64, 0.045, 0.52), pmMat('#0d6e60', 0.65), 0, 0.94, -0.02);
  canR.rotation.x = -0.62;
  addMesh(g, BOX(0.66, 0.05, 0.07), pmMat('#f2b705', 0.55), 0, 1.09, 0.14);
  addMesh(g, BOX(0.62, 0.05, 0.06), pmMat('#0d6e60'), 0, 0.78, 0.5);

  const addWheel = (x: number, y: number, z: number, r: number) => {
    addMesh(g, TOR(r, 0.035), pmMat('#2a1c10', 0.6), x, y, z, 0, Math.PI / 2, 0);
    addMesh(g, CYL(0.045, 0.045, 0.05, 10), pmMat('#f2b705', 0.5), x, y, z, 0, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      addMesh(g, BOX(0.025, r * 1.85, 0.025), pmMat('#9aa7bd', 0.4), x, y, z, (i * Math.PI) / 3, 0, 0);
    }
  };
  addWheel(-0.34, 0.24, 0.3, 0.24);
  addWheel(0.34, 0.24, 0.3, 0.24);
  addWheel(0, 0.2, -0.52, 0.2);

  addLimb(g, -0.3, 0.3, 0.28, 0, 0.34, -0.3, 0.028, pmMat('#5f3c1a'));
  addLimb(g, 0.3, 0.3, 0.28, 0, 0.34, -0.3, 0.028, pmMat('#5f3c1a'));
  addLimb(g, 0, 0.34, -0.3, 0, 0.2, -0.52, 0.028, pmMat('#5f3c1a'));
  addLimb(g, 0, 0.42, -0.28, 0, 0.78, -0.34, 0.026, pmMat('#33415e'));
  addLimb(g, -0.24, 0.8, -0.34, 0.24, 0.8, -0.34, 0.024, pmMat('#33415e'));
  addMesh(g, SPH(0.05, 12, 10), pmMat('#f2b705', 0.3, { metalness: 0.55 }), 0.17, 0.85, -0.34);

  const driver = new THREE.Group();
  driver.position.set(0, 0.52, -0.42);
  g.add(driver);
  addMesh(driver, CYL(0.09, 0.11, 0.08, 12), pmMat('#5f3c1a'), 0, 0.02, 0);
  addLimb(driver, -0.08, 0.06, 0.02, -0.16, -0.3, 0.16, 0.048, pmMat('#33415e'));
  addLimb(driver, 0.08, 0.06, 0.02, 0.16, -0.34, 0.02, 0.048, pmMat('#33415e'));
  const torso = addMesh(driver, CYL(0.125, 0.155, 0.4, 14), pmMat('#c94c3a'), 0, 0.3, 0);
  torso.rotation.x = 0.1;
  addLimb(driver, -0.13, 0.44, 0.02, -0.23, 0.3, 0.1, 0.04, pmMat('#c94c3a'));
  addLimb(driver, 0.13, 0.44, 0.02, 0.23, 0.3, 0.1, 0.04, pmMat('#c94c3a'));
  addMesh(driver, SPH(0.135, 16, 12), pmMat('#f0c297', 0.6), 0, 0.63, 0.03);
  const cap = addMesh(driver, SPH(0.14, 16, 10), pmMat('#f2b705', 0.6), 0, 0.68, 0.02);
  cap.scale.set(1, 0.6, 1);
  addMesh(driver, BOX(0.19, 0.025, 0.11), pmMat('#d99a06'), 0, 0.65, 0.16);
  addEye(driver, -0.048, 0.64, 0.155, 0.025);
  addEye(driver, 0.048, 0.64, 0.155, 0.025);

  g.userData.parts = { driver };
  return g;
}

function buildGaruda(): THREE.Group {
  const g = new THREE.Group();
  const hover = new THREE.Group();
  hover.position.y = 0.22;
  g.add(hover);

  // Dark espresso-chocolate body with high-contrast pure white chest & head
  const body = addMesh(hover, SPH(0.23, 14, 11), pmMat('#4a2810'), 0, 0.42, 0);
  body.scale.set(0.86, 1.14, 0.94);
  const chest = addMesh(hover, SPH(0.19, 12, 10), pmMat('#ffffff', 0.5), 0, 0.4, 0.12);
  chest.scale.set(0.8, 1.06, 0.72);
  // Broad fanned dark-chocolate tail
  for (let i = -2; i <= 2; i++) {
    addMesh(hover, BOX(0.1, 0.34, 0.035), pmMat('#3b1e0a'), i * 0.09, 0.08, -0.14, 0.52, i * 0.18, 0);
  }

  // Spread dark-chocolate wingspan (widest of all 6 pawns yet contained inside tile footprint)
  const makeWing = (side: number) => {
    const w = new THREE.Group();
    w.position.set(side * 0.14, 0.56, 0);
    hover.add(w);
    // Bold golden shoulder bar along top leading edge
    const shoulder = addMesh(w, BOX(0.44, 0.08, 0.16), pmMat('#f2b705'), side * 0.28, 0.16, 0.06);
    shoulder.rotation.z = side * 0.2;
    for (let i = 0; i < 5; i++) {
      const len = 0.68 - i * 0.075;
      const f = addMesh(
        w,
        SPH(0.15, 10, 8),
        pmMat(i % 2 ? '#5e3214' : '#3d1f0b'),
        side * (0.2 + i * 0.13),
        0.14 - i * 0.048,
        -0.02 - i * 0.038
      );
      f.scale.set(len / 0.32, 0.3, 0.9);
      f.rotation.z = side * (0.34 - i * 0.12);
    }
    return w;
  };
  const wingL = makeWing(-1);
  const wingR = makeWing(1);

  // Crisp pure white head + bold orange beak + gleaming golden crown
  addMesh(hover, SPH(0.2, 14, 12), pmMat('#ffffff', 0.5), 0, 0.8, 0.04);
  addEye(hover, -0.075, 0.84, 0.2, 0.034);
  addEye(hover, 0.075, 0.84, 0.2, 0.034);
  addMesh(hover, CONE(0.095, 0.26, 10), pmMat('#f07d2b', 0.45), 0, 0.72, 0.22, Math.PI * 0.72, 0, 0);
  for (let i = -2; i <= 2; i++) {
    addMesh(
      hover,
      CONE(0.055, 0.22 - Math.abs(i) * 0.028, 6),
      pmMat('#f2b705', 0.3, { emissive: new THREE.Color('#b8860b'), emissiveIntensity: 0.35 }),
      i * 0.085,
      1.02,
      0.02,
      0,
      0,
      -i * 0.24
    );
  }
  addLimb(hover, -0.09, 0.2, 0.05, -0.11, 0.02, 0.1, 0.038, pmMat('#f07d2b'));
  addLimb(hover, 0.09, 0.2, 0.05, 0.11, 0.02, 0.1, 0.038, pmMat('#f07d2b'));

  g.userData.parts = { hover, wingL, wingR };
  return g;
}

function buildOrangutan(): THREE.Group {
  const g = new THREE.Group();
  const body = addMesh(g, SPH(0.27, 16, 13), pmMat('#d96f26'), 0, 0.44, 0);
  body.scale.set(0.92, 1.12, 0.88);
  const belly = addMesh(g, SPH(0.2, 14, 11), pmMat('#f0a35e', 0.65), 0, 0.4, 0.11);
  belly.scale.set(0.78, 1.05, 0.66);

  const armL = new THREE.Group();
  armL.position.set(-0.22, 0.66, 0);
  g.add(armL);
  addLimb(armL, 0, 0, 0, -0.2, -0.6, 0.08, 0.075, pmMat('#c25e1e'));
  addMesh(armL, SPH(0.085, 12, 10), pmMat('#a34d16', 0.65), -0.22, -0.63, 0.1).scale.set(1, 0.6, 1.25);

  const armR = new THREE.Group();
  armR.position.set(0.22, 0.66, 0);
  g.add(armR);
  addLimb(armR, 0, 0, 0, 0.2, -0.6, 0.08, 0.075, pmMat('#c25e1e'));
  addMesh(armR, SPH(0.085, 12, 10), pmMat('#a34d16', 0.65), 0.22, -0.63, 0.1).scale.set(1, 0.6, 1.25);

  addLimb(g, -0.13, 0.22, 0.05, -0.18, 0.04, 0.16, 0.07, pmMat('#c25e1e'));
  addLimb(g, 0.13, 0.22, 0.05, 0.18, 0.04, 0.16, 0.07, pmMat('#c25e1e'));

  addMesh(g, SPH(0.23, 18, 14), pmMat('#e07b2e'), 0, 0.86, 0);
  const tufts: Array<[number, number]> = [
    [-0.19, 0.95],
    [0.19, 0.95],
    [0, 1.06],
    [-0.22, 0.78],
    [0.22, 0.78],
    [-0.12, 1.03],
    [0.12, 1.03],
  ];
  for (const p of tufts) {
    addMesh(g, SPH(0.115, 12, 10), pmMat('#e07b2e'), p[0], p[1], -0.03);
  }
  const face = addMesh(g, SPH(0.165, 16, 12), pmMat('#f7ddba', 0.6), 0, 0.83, 0.1);
  face.scale.set(0.9, 0.95, 0.72);
  addEye(g, -0.06, 0.89, 0.235, 0.03);
  addEye(g, 0.06, 0.89, 0.235, 0.03);
  const muzzle = addMesh(g, SPH(0.09, 14, 10), pmMat('#eecfa5', 0.6), 0, 0.76, 0.19);
  muzzle.scale.set(1.05, 0.72, 0.8);
  addMesh(g, SPH(0.028, 10, 8), pmMat('#8a5a2b', 0.5), 0, 0.8, 0.27);
  addMesh(g, TOR(0.14, 0.04, Math.PI * 0.85), pmMat('#f2b705', 0.55), 0.46, 0.16, 0.16, 0.4, 0.3, 2.4);

  g.userData.parts = { armL, armR };
  return g;
}

export function buildCharacterModel(pawnId: PawnId): THREE.Group {
  let g: THREE.Group;
  switch (pawnId) {
    case 'komodo':
      g = buildKomodo();
      break;
    case 'ondel':
      g = buildOndel();
      break;
    case 'bakso':
      g = buildBakso();
      break;
    case 'becak':
      g = buildBecak();
      break;
    case 'garuda':
      g = buildGaruda();
      break;
    case 'orangutan':
    default:
      g = buildOrangutan();
      break;
  }

  const parts = (g.userData.parts ?? {}) as Record<string, THREE.Object3D | undefined>;
  const skip = Object.values(parts).filter((v): v is THREE.Object3D => Boolean(v));
  optimizeStaticGroup(g, skip);

  // Also merge static meshes inside animated sub-groups (e.g. Garuda body, Ondel crown, Becak driver)
  if (pawnId === 'garuda' && parts.hover instanceof THREE.Group) {
    const wingSkip = [parts.wingL, parts.wingR].filter((v): v is THREE.Object3D => Boolean(v));
    optimizeStaticGroup(parts.hover, wingSkip);
  }
  for (const part of skip) {
    if (part === parts.steam || part === parts.hover) continue;
    if (part instanceof THREE.Group) {
      optimizeStaticGroup(part);
    }
  }
  return g;
}

export function idleAnimateCharacter(
  group: THREE.Group,
  pawnId: PawnId,
  t: number,
  phase: number,
  reducedMotion = false
) {
  if (reducedMotion) return;
  const p = (group.userData.parts ?? {}) as Record<string, THREE.Object3D | undefined>;
  const s = Math.sin(t * 2.1 + phase);

  if (pawnId === 'garuda') {
    if (p.hover) p.hover.position.y = 0.22 + Math.sin(t * 2.6 + phase) * 0.045;
    if (p.wingL) p.wingL.rotation.z = Math.sin(t * 5.2 + phase) * 0.18;
    if (p.wingR) p.wingR.rotation.z = -Math.sin(t * 5.2 + phase) * 0.18;
  } else if (pawnId === 'ondel') {
    group.rotation.z = s * 0.055;
    if (p.crown) p.crown.rotation.z = Math.sin(t * 2.1 + phase + 0.5) * 0.06;
  } else if (pawnId === 'komodo') {
    if (p.tail) p.tail.rotation.y = Math.sin(t * 2.8 + phase) * 0.28;
    if (p.tongue) {
      const k = Math.max(0, Math.sin(t * 1.4 + phase));
      p.tongue.scale.z = 0.35 + k * k * 0.85;
    }
    group.position.y = (group.userData.baseY ?? 0) + Math.abs(Math.sin(t * 3.4 + phase)) * 0.012;
  } else if (pawnId === 'bakso') {
    if (p.steam) {
      p.steam.children.forEach((child, i) => {
        const sp = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
        const k = (t * 0.52 + phase * 0.13 + i / 3) % 1;
        sp.position.y = k * 0.62;
        sp.position.x = (i - 1) * 0.12 + Math.sin(t * 2 + i) * 0.03;
        const sc = 0.72 + k * 1.1;
        sp.scale.set(sc, sc, sc);
        sp.material.opacity = 0.72 * (1 - k);
      });
    }
  } else if (pawnId === 'orangutan') {
    if (p.armL) p.armL.rotation.x = Math.sin(t * 2.2 + phase) * 0.09;
    if (p.armR) p.armR.rotation.x = -Math.sin(t * 2.2 + phase) * 0.09;
    group.position.y = (group.userData.baseY ?? 0) + Math.abs(Math.sin(t * 2.2 + phase)) * 0.02;
  } else if (pawnId === 'becak') {
    if (p.driver) p.driver.position.y = 0.52 + Math.sin(t * 4.4 + phase) * 0.014;
    group.rotation.z = s * 0.012;
  }
}

/* ================= PASAR MALAM WORLD PROPS ================= */

const BULB_COLORS = ['#f2b705', '#f07d2b', '#e56aa0', '#7fd1c0', '#f6e27a', '#ff8a70'];

export function buildLightStrand(
  a: THREE.Vector3,
  b: THREE.Vector3,
  sag: number,
  bulbs: number
): THREE.Group {
  const g = new THREE.Group();
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  const pts = curve.getPoints(24);
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x3b5c8c, transparent: true, opacity: 0.42 })
  );
  g.add(line);

  for (let i = 1; i < bulbs; i++) {
    const p = curve.getPoint(i / bulbs);
    const c = BULB_COLORS[i % BULB_COLORS.length];
    const bulb = addMesh(
      g,
      SPH(0.055, 10, 8),
      pmMat(c, 0.4, { emissive: new THREE.Color(c), emissiveIntensity: 1.5 }),
      p.x,
      p.y - 0.09,
      p.z
    );
    bulb.castShadow = false;
    addLimb(g, p.x, p.y, p.z, p.x, p.y - 0.045, p.z, 0.008, pmMat('#0a1830', 0.9)).castShadow = false;
  }
  return g;
}

export function buildNightStars(count: number, radius: number): THREE.Points {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,246,220,1)');
  grad.addColorStop(0.4, 'rgba(255,246,220,.55)');
  grad.addColorStop(1, 'rgba(255,246,220,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);

  const pos = new Float32Array(count * 3);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const e = 0.25 + rand() * 1.15;
    const r = radius * (0.85 + rand() * 0.3);
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r * 0.62;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.55,
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
      sizeAttenuation: true,
    })
  );
}

export function buildPasarMalamTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  addMesh(g, CYL(0.07, 0.11, 0.7, 9), pmMat('#5f3c1a'), 0, 0.35, 0);
  addMesh(g, SPH(0.46, 13, 10), pmMat('#1f7049'), 0, 1.0, 0);
  addMesh(g, SPH(0.34, 12, 9), pmMat('#2e9e6b'), 0.3, 0.8, 0.12);
  addMesh(g, SPH(0.3, 12, 9), pmMat('#257a52'), -0.3, 0.84, -0.08);
  return g;
}

export function buildPasarMalamStall(colorA: string, colorB: string): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, BOX(1.7, 0.85, 0.95), pmMat('#7a4a20'), 0, 0.43, 0);
  addMesh(g, BOX(1.8, 0.08, 1.05), pmMat('#8a5a2b'), 0, 0.9, 0);
  const posts: Array<[number, number]> = [
    [-0.8, 0.42],
    [0.8, 0.42],
    [-0.8, -0.42],
    [0.8, -0.42],
  ];
  for (const p of posts) {
    addLimb(g, p[0], 0.85, p[1], p[0], 1.95, p[1], 0.035, pmMat('#5f3c1a'));
  }

  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? colorA : colorB;
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const roofMat = new THREE.MeshLambertMaterial({ map: tex, flatShading: true });
  const roofL = addMesh(g, BOX(2.0, 0.05, 0.85), roofMat, 0, 2.14, 0.34);
  roofL.rotation.x = 0.52;
  const roofR = addMesh(g, BOX(2.0, 0.05, 0.85), roofMat, 0, 2.14, -0.34);
  roofR.rotation.x = -0.52;

  addMesh(g, BOX(0.34, 0.3, 0.34), pmMat('#c94c3a'), -0.5, 1.09, 0.15);
  addMesh(g, BOX(0.3, 0.26, 0.3), pmMat('#f2b705'), 0.05, 1.07, -0.1);
  addMesh(g, SPH(0.17, 12, 10), pmMat('#2e9e6b'), 0.55, 1.1, 0.12);
  const bulb = addMesh(
    g,
    SPH(0.07, 10, 8),
    pmMat('#f6e27a', 0.4, { emissive: new THREE.Color('#f6e27a'), emissiveIntensity: 1.6 }),
    0,
    1.82,
    0.3
  );
  bulb.castShadow = false;
  return g;
}

export function buildRefereeCat(): THREE.Group {
  const g = new THREE.Group();
  const body = addMesh(g, SPH(0.3, 16, 13), pmMat('#f08c2e'), 0, 0.34, 0);
  body.scale.set(0.95, 1.05, 0.9);
  const belly = addMesh(g, SPH(0.21, 14, 11), pmMat('#ffe3c2', 0.65), 0, 0.3, 0.14);
  belly.scale.set(0.8, 1, 0.65);
  addMesh(g, SPH(0.26, 18, 14), pmMat('#f08c2e'), 0, 0.82, 0);

  const ears: Array<[number, number]> = [
    [-0.16, 1],
    [0.16, 1],
  ];
  for (const p of ears) {
    addMesh(g, CONE(0.11, 0.24, 4), pmMat('#f08c2e'), p[0], 1.06, 0, 0, Math.PI / 4, p[1] * -0.18);
    addMesh(g, CONE(0.055, 0.13, 4), pmMat('#f2a49a', 0.6), p[0], 1.05, 0.045, 0, Math.PI / 4, p[1] * -0.18);
  }
  for (const x of [-0.09, 0, 0.09]) {
    addMesh(g, BOX(0.035, 0.1, 0.02), pmMat('#c25e1e'), x, 1.0, 0.21, -0.35, 0, 0);
  }
  addEye(g, -0.095, 0.85, 0.225, 0.036);
  addEye(g, 0.095, 0.85, 0.225, 0.036);
  addMesh(g, SPH(0.035, 10, 8), pmMat('#d94f6a', 0.5), 0, 0.78, 0.25).scale.set(1.2, 0.7, 0.7);

  addLimb(g, 0.26, 0.22, -0.12, 0.46, 0.3, -0.3, 0.06, pmMat('#e07b2e'));
  addLimb(g, 0.46, 0.3, -0.3, 0.5, 0.58, -0.34, 0.05, pmMat('#e07b2e'));
  addMesh(g, SPH(0.065, 10, 8), pmMat('#ffe3c2', 0.6), 0.5, 0.62, -0.34);

  addLimb(g, -0.14, 0.42, 0.16, -0.18, 0.06, 0.24, 0.065, pmMat('#f08c2e'));
  addMesh(g, BOX(0.11, 0.07, 0.05), pmMat('#33415e', 0.4), 0, 0.56, 0.27);
  addLimb(g, 0.2, 0.5, 0.12, 0.4, 0.62, 0.22, 0.06, pmMat('#f08c2e'));

  const card = new THREE.Group();
  card.position.set(0.46, 0.78, 0.26);
  card.rotation.set(-0.15, -0.3, 0.18);
  g.add(card);
  addMesh(card, BOX(0.3, 0.42, 0.025), pmMat('#c94c3a', 0.55), 0, 0, 0);

  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#c94c3a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '800 84px "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 64, 70);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = addMesh(
    card,
    new THREE.PlaneGeometry(0.28, 0.4),
    new THREE.MeshLambertMaterial({ map: tex }),
    0,
    0,
    0.015
  );
  face.castShadow = false;

  g.userData.parts = { card };
  return optimizeStaticGroup(g, [card]);
}

export function buildJogloHouse(scale = 1): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, BOX(0.22, 0.16, 0.2), pmMat('#f2b705', 0.65), 0, 0.08, 0);
  addMesh(g, BOX(0.32, 0.05, 0.29), pmMat('#8a5a2b'), 0, 0.18, 0);
  const roof = addMesh(g, CONE(0.23, 0.18, 4), pmMat('#a83a2b', 0.7), 0, 0.29, 0, 0, Math.PI / 4, 0);
  roof.scale.set(1.15, 1, 1);
  addMesh(g, CONE(0.11, 0.13, 4), pmMat('#c94c3a', 0.7), 0, 0.42, 0, 0, Math.PI / 4, 0);
  g.scale.setScalar(scale);
  return optimizeStaticGroup(g);
}

export function buildJogloHotel(scale = 1): THREE.Group {
  const g = new THREE.Group();
  // Grand Landmark / Hotel Joglo: unmistakable size & crimson/gold silhouette
  addMesh(g, BOX(0.46, 0.28, 0.3), pmMat('#c94c3a', 0.55), 0, 0.14, 0);
  addMesh(g, BOX(0.52, 0.06, 0.36), pmMat('#5f3c1a', 0.7), 0, 0.3, 0);
  const lowerRoof = addMesh(g, CONE(0.36, 0.22, 4), pmMat('#f2b705', 0.45, { metalness: 0.25 }), 0, 0.43, 0, 0, Math.PI / 4, 0);
  lowerRoof.scale.set(1.25, 1, 0.9);
  const upperRoof = addMesh(g, CONE(0.18, 0.18, 4), pmMat('#e8a10c', 0.4, { metalness: 0.3 }), 0, 0.6, 0, 0, Math.PI / 4, 0);
  upperRoof.scale.set(1.15, 1, 0.9);
  const lantern = addMesh(
    g,
    SPH(0.065, 8, 6),
    pmMat('#f6e27a', 0.3, { emissive: new THREE.Color('#f2b705'), emissiveIntensity: 1.2 }),
    0,
    0.74,
    0
  );
  lantern.castShadow = false;
  g.scale.setScalar(scale);
  return optimizeStaticGroup(g);
}
