import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

const FINGER_SPECS = {
  index: { x: -0.026, y: 0.050, z: 0, fan: 0.046, lengths: [0.036, 0.029, 0.022], radii: [0.0102, 0.0088, 0.0072] },
  middle: { x: -0.007, y: 0.056, z: 0, fan: 0.013, lengths: [0.041, 0.032, 0.024], radii: [0.0108, 0.0093, 0.0075] },
  ring: { x: 0.012, y: 0.053, z: 0, fan: -0.015, lengths: [0.038, 0.030, 0.022], radii: [0.0100, 0.0087, 0.0071] },
  pinky: { x: 0.030, y: 0.045, z: 0, fan: -0.048, lengths: [0.031, 0.025, 0.019], radii: [0.0088, 0.0077, 0.0063] },
};

const CURL = {
  open: [0.025, 0.03, 0.02],
  relaxed: [0.24, 0.31, 0.18],
  blue: [0.10, 0.18, 0.12],
  fist: [1.39, 1.60, 1.08],
  grip: [1.05, 1.38, 0.96],
  point: [0.02, 0.025, 0.015],
};

export const HAND_POSES = Object.freeze({
  idle: {
    fingers: { index: CURL.relaxed, middle: CURL.relaxed, ring: CURL.relaxed, pinky: CURL.relaxed },
    spread: 0.018,
    thumb: [0.34, 0.44, 0.24],
    thumbBase: 0.03,
    wrist: [0.02, 0, 0],
    palm: 0.99,
  },
  open: {
    fingers: { index: CURL.open, middle: CURL.open, ring: CURL.open, pinky: CURL.open },
    spread: 0.086,
    thumb: [0.06, 0.08, 0.04],
    thumbBase: -0.05,
    wrist: [0, 0, 0],
    palm: 1.035,
  },
  fist: {
    fingers: { index: CURL.fist, middle: CURL.fist, ring: CURL.fist, pinky: CURL.fist },
    spread: -0.005,
    thumb: [1.00, 1.06, 0.68],
    thumbBase: 0.38,
    wrist: [0.03, 0, 0],
    palm: 0.965,
  },
  solarGrip: {
    fingers:{index:[.877,1.1,.897],middle:[1.024,1.314,.73],ring:[1.016,1.115,.943],pinky:[.755,.877,.909]},
    spread:-.004,thumb:[.9,.62,.48],thumbBase:.4,wrist:[0,0,0],palm:.985,
  },
  staff: {
    fingers: { index: CURL.grip, middle: CURL.grip, ring: CURL.grip, pinky: CURL.grip },
    spread: -0.004,
    thumb: [0.87, 0.89, 0.56],
    thumbBase: 0.34,
    wrist: [0.015, 0, 0],
    palm: 0.975,
  },
  point: {
    fingers: { index: CURL.point, middle: CURL.fist, ring: CURL.fist, pinky: CURL.fist },
    spread: 0.025,
    thumb: [0.94, 1.04, 0.72],
    thumbBase: 0.28,
    wrist: [0.015, 0, 0],
    palm: 0.985,
  },
  blue: {
    fingers: { index: CURL.blue, middle: [0.08, 0.14, 0.10], ring: [0.10, 0.17, 0.11], pinky: [0.14, 0.21, 0.13] },
    spread: 0.078,
    thumb: [0.14, 0.22, 0.12],
    thumbBase: -0.03,
    wrist: [-0.04, 0.05, 0.02],
    palm: 1.025,
  },
  red: {
    fingers: { index: CURL.point, middle: [0.035, 0.03, 0.02], ring: CURL.fist, pinky: CURL.fist },
    spread: 0.058,
    thumb: [0.87, 0.96, 0.54],
    thumbBase: 0.24,
    wrist: [-0.02, 0.18, 0],
    palm: 0.98,
  },
  redReturn: {
    fingers: { index: [0.10, 0.14, 0.08], middle: [0.24, 0.32, 0.20], ring: [0.40, 0.50, 0.30], pinky: [0.34, 0.44, 0.26] },
    spread: 0.026,
    thumb: [0.58, 0.72, 0.46],
    thumbBase: 0.16,
    wrist: [-0.01, 0.24, 0],
    palm: 0.992,
  },
  redIdle: {
    fingers: { index: CURL.relaxed, middle: CURL.relaxed, ring: CURL.relaxed, pinky: CURL.relaxed },
    spread: 0.018,
    thumb: [0.34, 0.44, 0.24],
    thumbBase: 0.03,
    wrist: [0.02, 0.02, 0],
    palm: 0.99,
  },
  purple: {
    fingers: { index: CURL.blue, middle: CURL.blue, ring: CURL.blue, pinky: CURL.blue },
    spread: 0.058,
    thumb: [0.22, 0.32, 0.18],
    thumbBase: 0.02,
    wrist: [0, 0, 0],
    palm: 1.02,
  },
  kirinCharge: {
    fingers: { index: [0.28, 0.42, 0.26], middle: [0.32, 0.46, 0.28], ring: [0.36, 0.50, 0.30], pinky: [0.40, 0.54, 0.32] },
    spread: 0.14,
    thumb: [0.36, 0.48, 0.28],
    thumbBase: 0.12,
    wrist: [-0.14, 0.08, 0.06],
    palm: 1.04,
  },
  kirinDrop: {
    fingers: { index: CURL.open, middle: CURL.open, ring: CURL.open, pinky: CURL.open },
    spread: 0.11,
    thumb: [0.12, 0.16, 0.08],
    thumbBase: -0.04,
    wrist: [0.18, 0.04, 0],
    palm: 1.03,
  },
  kirinIdle: {
    fingers: { index: CURL.relaxed, middle: CURL.relaxed, ring: CURL.relaxed, pinky: CURL.relaxed },
    spread: 0.032,
    thumb: [0.30, 0.40, 0.22],
    thumbBase: 0.04,
    wrist: [0.02, 0, 0],
    palm: 1.0,
  },
  shinraIdle: {
    fingers: { index: [0.16, 0.22, 0.14], middle: [0.18, 0.24, 0.14], ring: [0.22, 0.28, 0.16], pinky: [0.26, 0.32, 0.18] },
    spread: 0.055,
    thumb: [0.22, 0.30, 0.16],
    thumbBase: 0.02,
    wrist: [0.04, 0, 0],
    palm: 1.01,
  },
  shinraCharge: {
    fingers: { index: [0.10, 0.14, 0.08], middle: [0.10, 0.14, 0.08], ring: [0.12, 0.16, 0.10], pinky: [0.14, 0.18, 0.10] },
    spread: 0.11,
    thumb: [0.14, 0.20, 0.10],
    thumbBase: -0.02,
    wrist: [-0.08, 0, 0],
    palm: 1.03,
  },
  shinraPush: {
    fingers: { index: CURL.open, middle: CURL.open, ring: CURL.open, pinky: CURL.open },
    spread: 0.14,
    thumb: [0.06, 0.08, 0.04],
    thumbBase: -0.05,
    wrist: [-0.26, 0, 0],
    palm: 1.045,
  },
  babylonIdle: {
    fingers: { index: CURL.relaxed, middle: CURL.relaxed, ring: CURL.relaxed, pinky: CURL.relaxed },
    spread: 0.035,
    thumb: [0.28, 0.36, 0.20],
    thumbBase: 0.03,
    wrist: [0.04, 0, 0],
    palm: 1.0,
  },
  babylonOpen: {
    fingers: { index: [0.08, 0.10, 0.06], middle: [0.10, 0.14, 0.08], ring: [0.16, 0.22, 0.12], pinky: [0.20, 0.26, 0.14] },
    spread: 0.11,
    thumb: [0.14, 0.18, 0.10],
    thumbBase: -0.02,
    wrist: [-0.14, 0.06, 0],
    palm: 1.03,
  },
  babylonEa: {
    fingers: { index: CURL.grip, middle: CURL.grip, ring: CURL.grip, pinky: CURL.grip },
    spread: 0.0,
    thumb: [0.85, 0.98, 0.72],
    thumbBase: 0.30,
    wrist: [-0.12, 0, 0],
    palm: 0.985,
  },
  jceIdle: {
    fingers: { index: CURL.relaxed, middle: CURL.relaxed, ring: CURL.relaxed, pinky: CURL.relaxed },
    spread: 0.02,
    thumb: [0.30, 0.40, 0.22],
    thumbBase: 0.04,
    wrist: [0.02, 0, 0],
    palm: 1.0,
  },
  jceStance: {
    fingers: { index: CURL.grip, middle: CURL.grip, ring: CURL.grip, pinky: CURL.grip },
    spread: -0.005,
    thumb: [0.55, 0.68, 0.42],
    thumbBase: 0.24,
    wrist: [0.08, 0.04, 0],
    palm: 0.98,
  },
  jceSlash: {
    fingers: { index: CURL.open, middle: CURL.open, ring: CURL.open, pinky: CURL.open },
    spread: 0.09,
    thumb: [0.12, 0.16, 0.08],
    thumbBase: -0.03,
    wrist: [-0.22, 0.08, 0],
    palm: 1.03,
  },
  jceSheath: {
    fingers: { index: CURL.grip, middle: CURL.grip, ring: CURL.grip, pinky: CURL.grip },
    spread: 0.0,
    thumb: [0.25, 0.32, 0.18],
    thumbBase: 0.14,
    wrist: [0.12, -0.06, 0],
    palm: 0.985,
  },
  susanooIdle: {
    fingers: { index: [0.24, 0.34, 0.20], middle: [0.28, 0.38, 0.22], ring: [0.34, 0.44, 0.26], pinky: [0.38, 0.48, 0.28] },
    spread: 0.08,
    thumb: [0.28, 0.36, 0.20],
    thumbBase: 0.04,
    wrist: [-0.06, 0, 0],
    palm: 1.01,
  },
  susanooCast: {
    fingers: { index: [0.32, 0.46, 0.30], middle: [0.36, 0.50, 0.32], ring: [0.42, 0.56, 0.36], pinky: [0.46, 0.60, 0.38] },
    spread: 0.14,
    thumb: [0.34, 0.46, 0.26],
    thumbBase: 0.08,
    wrist: [-0.14, 0.06, 0],
    palm: 1.035,
  },
  domainIdle: {
    fingers: { index: CURL.relaxed, middle: CURL.relaxed, ring: CURL.relaxed, pinky: CURL.relaxed },
    spread: 0.03,
    thumb: [0.28, 0.38, 0.20],
    thumbBase: 0.04,
    wrist: [0.02, 0, 0],
    palm: 1.0,
  },
  // 宿傩「伏魔御厨子」双掌合十扣指结印
  domainShrineCharge: {
    fingers: { index: [0.42, 0.62, 0.44], middle: [0.08, 0.12, 0.06], ring: [0.08, 0.12, 0.06], pinky: [0.48, 0.66, 0.44] },
    spread: 0.02,
    thumb: [0.22, 0.28, 0.14],
    thumbBase: 0.06,
    wrist: [-0.12, 0, 0],
    palm: 1.01,
  },
  domainShrineLive: {
    fingers: { index: [0.45, 0.68, 0.48], middle: [0.04, 0.06, 0.04], ring: [0.04, 0.06, 0.04], pinky: [0.50, 0.70, 0.48] },
    spread: 0.01,
    thumb: [0.18, 0.24, 0.12],
    thumbBase: 0.05,
    wrist: [-0.16, 0, 0],
    palm: 1.02,
  },
  // 五条悟「无量空处」单手食指中指交叠结印
  domainVoidCharge: {
    fingers: { index: [0.04, 0.06, 0.04], middle: [0.16, 0.14, 0.08], ring: CURL.grip, pinky: CURL.grip },
    spread: -0.045,
    thumb: [0.58, 0.72, 0.48],
    thumbBase: 0.28,
    wrist: [-0.08, 0.08, 0],
    palm: 1.0,
  },
  domainVoidLive: {
    fingers: { index: [0.02, 0.04, 0.02], middle: [0.14, 0.12, 0.06], ring: CURL.grip, pinky: CURL.grip },
    spread: -0.055,
    thumb: [0.62, 0.76, 0.50],
    thumbBase: 0.30,
    wrist: [-0.12, 0.12, 0],
    palm: 1.01,
  },
  // 符阵：道门剑指凌空画符手印（食指中指并拢如剑笔，无名指小指扣掌）
  sigilIdle: {
    fingers: { index: [0.06, 0.08, 0.04], middle: [0.08, 0.10, 0.05], ring: [0.95, 1.08, 0.76], pinky: [1.0, 1.12, 0.82] },
    spread: -0.025,
    thumb: [0.68, 0.82, 0.54],
    thumbBase: 0.28,
    wrist: [-0.05, 0, 0],
    palm: 1.01,
  },
  sigilDraw: {
    fingers: { index: [0.02, 0.03, 0.02], middle: [0.03, 0.04, 0.02], ring: CURL.grip, pinky: CURL.grip },
    spread: -0.035,
    thumb: [0.74, 0.88, 0.62],
    thumbBase: 0.32,
    wrist: [-0.18, 0.14, 0],
    palm: 1.02,
  },
  sigilRelease: {
    fingers: { index: [0.02, 0.02, 0.02], middle: [0.02, 0.02, 0.02], ring: CURL.grip, pinky: CURL.grip },
    spread: -0.035,
    thumb: [0.72, 0.86, 0.60],
    thumbBase: 0.30,
    wrist: [-0.30, 0.08, 0],
    palm: 1.03,
  },
});

const geometryCache = new Map();
const cacheKey = (...values) => values.map((v) => Number(v).toFixed(5)).join(':');

// Sweep a single surface along all three bones. At each joint the middle
// section bisects the bend, with extra length on the outside of the knuckle.
function digitSurface(bones, lengths, radii, thumb) {
  const rows = [
    [0,-.25,.53],[0,0,1.02],[0,.27,1],[0,.55,.95],[0,.79,.96],
    [1,0,1.06],[1,.29,.97],[1,.54,.96],[1,.76,.95],
    [2,0,1.06],[2,.32,1],[2,.58,.97],[2,.76,.90],[2,.9,.71],[2,.98,.39],[2,1,.025],
  ];
  const count=14, index=[];
  const geometry=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(new Float32Array(rows.length*count*3),3);
  pos.setUsage(THREE.DynamicDrawUsage);
  for(let j=1;j<rows.length;j++) for(let i=0;i<count;i++){
    const a=(j-1)*count+i, b=(j-1)*count+(i+1)%count;
    index.push(a,a+count,b,b,a+count,b+count);
  }
  geometry.setAttribute('position',pos);
  geometry.setIndex(index);
  const centres=[V(),V(),V()], axes=bones.map(()=>new THREE.Quaternion());
  const mid=new THREE.Quaternion(), p=V(), centre=V();
  const circle=Array.from({length:count},(_,i)=>[Math.cos(i*TAU/count),Math.sin(i*TAU/count)]);
  const last = bones.map(() => new THREE.Quaternion());
  let ready = false;
  function deform(){
    if (ready && bones.every((b,i) => Math.abs(last[i].dot(b.quaternion)) > .99999999)) return;
    ready = true;
    for (let j=0;j<3;j++) last[j].copy(bones[j].quaternion);
    centres[0].copy(bones[0].position);
    axes[0].copy(bones[0].quaternion);
    for(let j=1;j<3;j++){
      centres[j].copy(bones[j].position).applyQuaternion(axes[j-1]).add(centres[j-1]);
      axes[j].copy(axes[j-1]).multiply(bones[j].quaternion);
    }
    for(let row=0;row<rows.length;row++){
      const [j,t,shape]=rows[row], joint=j>0 && t===0;
      const radius=shape*THREE.MathUtils.lerp(radii[j],radii[Math.min(j+1,2)],Math.max(0,t));
      const q=joint ? mid.copy(axes[j-1]).slerp(axes[j],.5) : axes[j];
      centre.set(0,t*lengths[j],0).applyQuaternion(axes[j]).add(centres[j]);
      const flex=joint ? Math.abs(bones[j].rotation.x) : 0;
      for(let i=0;i<count;i++){
        const [x,z]=circle[i];
        const pad=z>0 ? 1.01 : .91;
        const depth=pad*(1+(z>0 ? -.22 : .095)*flex);
        p.set(x*radius*(thumb?1.04:.97),0,z*radius*depth).applyQuaternion(q).add(centre);
        pos.setXYZ(row*count+i,p.x,p.y,p.z);
      }
    }
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  return {geometry,deform};
}

function palmGeometry(side) {
  const key = `palm:${side}`;
  if (geometryCache.has(key)) return geometryCache.get(key);
  const rings = 30, around = 28;
  const positions = [], indices = [], uvs = [];
  const stops = [
    [0.00, 0.026, 0.014, -0.078],
    [0.10, 0.035, 0.019, -0.061],
    [0.30, 0.043, 0.022, -0.030],
    [0.56, 0.044, 0.020, 0.006],
    [0.78, 0.044, 0.017, 0.037],
    [0.92, 0.042, 0.013, 0.050],
    [1.00, 0.035, 0.008, 0.061],
  ];
  const sample = (t, column) => {
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i], b = stops[i + 1];
      if (t <= b[0] || i === stops.length - 2) {
        const u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
        const smooth = u * u * (3 - 2 * u);
        return a[column] + (b[column] - a[column]) * smooth;
      }
    }
    return stops[stops.length - 1][column];
  };
  if (!geometryCache.has(`palmSampleCount:${side}`)) {
    geometryCache.set(`palmSampleCount:${side}`, stops);
  }
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const cap = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.075);
    const halfWidth = sample(t, 1) * cap;
    const halfDepth = sample(t, 2) * cap;
    const y = sample(t, 3);
    const thumbSide = -side;
    const centreX = thumbSide * 0.0028 * Math.sin(Math.PI * t);
    const thenarY = Math.exp(-(((t - 0.27) / 0.17) ** 2));
    const hypothenarY = Math.exp(-(((t - 0.20) / 0.21) ** 2));
    for (let j = 0; j < around; j++) {
      const a = (j / around) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      let x = centreX + ca * halfWidth;
      let z = sa * halfDepth;
      const across = halfWidth > 1e-6 ? ca : 0;
      if (sa > 0) {
        // A shallow longitudinal cup keeps the palm from reading as a flat slab.
        const cup = (0.0018 + 0.0028 * Math.sin(Math.PI * t)) * Math.max(0, 1 - across * across);
        z -= cup;
        z += 0.009 * thenarY * Math.exp(-(((x - thumbSide * halfWidth * 0.62) / 0.017) ** 2));
        z += 0.0025 * hypothenarY * Math.exp(-(((x + thumbSide * halfWidth * 0.68) / 0.018) ** 2));
      } else {
        // The back is broader below the knuckles, with a slight dorsal arch.
        z -= 0.0015 * Math.sin(Math.PI * t) * Math.max(0, 1 - across * across);
        for (const spec of Object.values(FINGER_SPECS)) {
          const dx = (x-side*spec.x*(.72+.28*t))/.005;
          z -= .0017*Math.exp(-dx*dx-((t-.75)**2)/.036);
        }
      }
      positions.push(x, y, z);
      uvs.push(j / around, t);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const j1 = (j + 1) % around;
      const a = i * around + j, b = i * around + j1;
      const c = (i + 1) * around + j, d = (i + 1) * around + j1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geometryCache.set(key, geo);
  return geo;
}

function wristGeometry() {
  const key = 'wrist';
  if (geometryCache.has(key)) return geometryCache.get(key);
  const points = [
    new THREE.Vector2(0.0002, -0.074),
    new THREE.Vector2(0.026, -0.068),
    new THREE.Vector2(0.031, -0.045),
    new THREE.Vector2(0.030, -0.020),
    new THREE.Vector2(0.027, 0.002),
    new THREE.Vector2(0.0002, 0.008),
  ];
  const geo = new THREE.LatheGeometry(points, 18);
  geometryCache.set(key, geo);
  return geo;
}

function nailGeometry(width, height) {
  const key = `nail:${cacheKey(width, height)}`;
  if (geometryCache.has(key)) return geometryCache.get(key);
  const geo = new THREE.SphereGeometry(1, 20, 12);
  geo.scale(width * 0.5, height * 0.5, 0.00145);
  geo.computeVertexNormals();
  geometryCache.set(key, geo);
  return geo;
}

function creaseGeometry(points) {
  const key = `crease:${points.map((p) => cacheKey(...p)).join('|')}`;
  if (geometryCache.has(key)) return geometryCache.get(key);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
  const geo = new THREE.TubeGeometry(curve, 16, 0.00045, 5, false);
  geometryCache.set(key, geo);
  return geo;
}

function bone(name) {
  const b = new THREE.Bone();
  b.name = name;
  return b;
}

export function createHandRig({
  side = 1,
  scale = 1,
  materials,
  outlineMaterial = null,
  detail = true,
} = {}) {
  const skin = materials?.skin ?? new THREE.MeshStandardMaterial({ color: 0xb87859, roughness: 0.76 });
  const skinLight = materials?.skinLight ?? skin;
  const skinDark = materials?.skinDark ?? skin;
  const nail = materials?.nail ?? skinLight;

  const root = new THREE.Group();
  root.name = side < 0 ? 'LeftHandRig' : 'RightHandRig';
  const authoredScale = scale;
  root.scale.setScalar(authoredScale);

  const forearm = new THREE.Group();
  forearm.name = 'ForearmMount';
  root.add(forearm);

  const wrist = bone('Wrist');
  root.add(wrist);

  function mesh(geo, material, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, outline = false) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (outline && outlineMaterial) {
      const edge = new THREE.Mesh(geo, outlineMaterial);
      edge.scale.setScalar(1.025);
      edge.renderOrder = 1;
      m.add(edge);
    }
    return m;
  }

  const wristSkin=mesh(wristGeometry(), skin, wrist, 0, -0.012, 0, 1, 1, 0.82, detail);

  const palm = bone('Palm');
  palm.position.set(0, 0.050, 0);
  wrist.add(palm);
  mesh(palmGeometry(side), skin, palm, 0, 0, 0, 1, 1, 1, detail);

  // Shallow creases follow the curved palm instead of floating off its sides.
  if (detail) {
    mesh(creaseGeometry([[side * -.021,.029,.012],[0,.022,.014],[side*.017,.028,.013]]),skinDark,palm);
    mesh(creaseGeometry([[side * -.018,.015,.016],[side * -.009,-.001,.016],[side*.012,-.017,.017]]),skinDark,palm);
  }

  const surfaces = [];
  function cover(bones,lengths,radii,thumb=false) {
    const surface=digitSurface(bones,lengths,radii,thumb);
    const sleeve=mesh(surface.geometry,skin,palm);
    sleeve.name=bones[0].name.slice(0,-1)+'Surface';
    sleeve.frustumCulled=false;
    surfaces.push(surface);
  }

  function makeFinger(name, spec) {
    const bones = [bone(`${name}0`), bone(`${name}1`), bone(`${name}2`)];
    bones[0].position.set(side * spec.x, spec.y, spec.z);
    bones[0].rotation.order = 'ZXY';
    bones[0].rotation.z = side * spec.fan;
    palm.add(bones[0]);
    for (let i = 1; i < 3; i++) {
      bones[i].position.y = spec.lengths[i - 1];
      bones[i - 1].add(bones[i]);
    }
    cover(bones,spec.lengths,spec.radii);
    const tip = new THREE.Object3D();
    tip.name = `${name}Tip`;
    tip.position.y = spec.lengths[2];
    bones[2].add(tip);
    if (detail) {
      mesh(nailGeometry(spec.radii[2] * 1.24, spec.lengths[2] * 0.50), nail, bones[2], 0, spec.lengths[2] * 0.69, -spec.radii[2] * 0.92, 1, 1, 1, false);
    }
    return {
      name,
      bones,
      restFan: side * spec.fan,
      target: [...CURL.relaxed],
      targetSpread: 0,
      tip,
    };
  }

  const fingers = Object.fromEntries(Object.entries(FINGER_SPECS).map(([name, spec]) => [name, makeFinger(name, spec)]));

  const thumbBones = [bone('Thumb0'), bone('Thumb1'), bone('Thumb2')];
  thumbBones[0].position.set(side * -0.029, -0.009, 0.007);
  thumbBones[0].rotation.set(0.24, 0, side * 0.64);
  palm.add(thumbBones[0]);
  mesh(new THREE.SphereGeometry(1, 16, 12), skin, palm, side * -0.025, -0.013, 0.009, 0.017, 0.031, 0.011, false).rotation.z = side * 0.39;
  const thumbLengths = [0.029, 0.024, 0.019];
  const thumbRadii = [0.0135, 0.011, 0.0092];
  for (let i = 1; i < 3; i++) {
    thumbBones[i].position.y = thumbLengths[i - 1];
    thumbBones[i - 1].add(thumbBones[i]);
  }
  cover(thumbBones,thumbLengths,thumbRadii,true);
  const thumbAxis=V(), thumbAcross=V(), thumbNormal=V();
  const thumbBasis=new THREE.Matrix4(), thumbQ=new THREE.Quaternion();
  const thumbTip = new THREE.Object3D();
  thumbTip.name = 'ThumbTip';
  thumbTip.position.y = thumbLengths[2];
  thumbBones[2].add(thumbTip);
  if (detail) mesh(nailGeometry(thumbRadii[2] * 1.20, thumbLengths[2] * 0.48), nail, thumbBones[2], 0, thumbLengths[2] * 0.67, -thumbRadii[2] * 0.92, 1, 1, 1, false);

  const palmAnchor = new THREE.Object3D();
  palmAnchor.name = 'PalmAnchor';
  palmAnchor.position.set(0, 0.005, 0.034);
  palm.add(palmAnchor);

  const redChargeFirstAnchor = new THREE.Object3D();
  redChargeFirstAnchor.name = 'RedChargeFirstAnchor';
  redChargeFirstAnchor.position.set(-0.07, 0.145, 0.03);
  palm.add(redChargeFirstAnchor);

  const redChargeThirdAnchor = new THREE.Object3D();
  redChargeThirdAnchor.name = 'RedChargeThirdAnchor';
  redChargeThirdAnchor.position.set(0, 0.205, 0.028);
  palm.add(redChargeThirdAnchor);

  const poseTarget = {
    wrist: [0.02, 0, 0],
    palm: 0.99,
    thumb: [0.34, 0.44, 0.24],
    thumbBase: 0.03,
  };
  // Open the support fingers around the wider oval sheath.
  const sheathCurls={index:[.412,1.086,1.074],middle:[.598,1.296,1.084],ring:[.493,1.187,1.051],pinky:[.369,.737,.901]};
  let poseName = 'idle';
  let poseBlend = 1;

  function applyPose(name, blend = 1) {
    const pose = HAND_POSES[name] ?? HAND_POSES.idle;
    poseName = HAND_POSES[name] ? name : 'idle';
    poseBlend = blend;
    for (const [fingerName, f] of Object.entries(fingers)) {
      f.target = [...(name==="solarGrip" && side<0 ? sheathCurls[fingerName] : pose.fingers[fingerName] ?? CURL.relaxed)];
      if (name === 'staff' && fingerName === 'pinky') f.target = [.91,1.26,.85];
      f.targetSpread = pose.spread ?? 0;
    }
    poseTarget.wrist = [...pose.wrist];
    poseTarget.palm = pose.palm ?? 1;
    poseTarget.thumb = [...pose.thumb];
    poseTarget.thumbBase = pose.thumbBase ?? 0;
  }

  function setFinger(name, curls, spread = 0, markCustom = true) {
    const f = fingers[name];
    if (!f) return false;
    f.target = [curls[0] ?? CURL.relaxed[0], curls[1] ?? CURL.relaxed[1], curls[2] ?? CURL.relaxed[2]];
    f.targetSpread = spread;
    if (markCustom) poseName = 'custom';
    return true;
  }

  function setThumb(curls, base = 0, markCustom = true) {
    poseTarget.thumb = [curls[0] ?? 0.34, curls[1] ?? 0.44, curls[2] ?? 0.24];
    poseTarget.thumbBase = base;
    if (markCustom) poseName = 'custom';
  }

  function update(dt = 1 / 60) {
    const k = poseName==='solarGrip' ? 1 : 1 - Math.exp(-Math.max(0, dt) * 13.5);
    const blend = THREE.MathUtils.clamp(poseBlend, 0, 1);
    for (const f of Object.values(fingers)) {
      for (let i = 0; i < 3; i++) {
        const limit = i === 0 ? 1.46 : i === 1 ? 1.66 : 1.12;
        const target = THREE.MathUtils.clamp(f.target[i], -0.08, limit);
        f.bones[i].rotation.x += (target - f.bones[i].rotation.x) * k * blend;
      }
      const open = 1 - THREE.MathUtils.smoothstep(f.bones[0].rotation.x, .18, 1.2);
      const fan = {index:1,middle:.3,ring:-.32,pinky:-1.14}[f.name];
      const spreadTarget = (f.restFan + side * fan * f.targetSpread) * (.12 + .88 * open);
      f.bones[0].rotation.z += (spreadTarget - f.bones[0].rotation.z) * k * blend;
    }
    // Oppose the thumb across the palm before flexing its two joints.
    const oppose = THREE.MathUtils.clamp(poseTarget.thumbBase*1.55 + poseTarget.thumb[0]*.54,0,1);
    thumbAxis.set(side*(-.79+.76*oppose),.68-.09*oppose,.24+.72*oppose).normalize();
    thumbNormal.set(side,.12,-.08);
    thumbAcross.crossVectors(thumbAxis,thumbNormal).normalize();
    thumbNormal.crossVectors(thumbAcross,thumbAxis).normalize();
    thumbQ.setFromRotationMatrix(thumbBasis.makeBasis(thumbAcross,thumbAxis,thumbNormal));
    thumbBones[0].quaternion.slerp(thumbQ,k*blend);
    for(let j=1;j<3;j++){
      const angle = THREE.MathUtils.clamp(poseTarget.thumb[j]*(j===1 ? .93 : .84),0,j===1?1.12:.92);
      thumbBones[j].rotation.x += (angle-thumbBones[j].rotation.x)*k*blend;
      if(poseName!=='solarGrip')thumbBones[j].rotation.z*=1-k*blend;
    }
    if(poseName==='solarGrip'){
      // Wrap the thumb around the outside of the fingers, keeping the root seated.
      thumbAxis.set(-side*.12,side<0?.12:.50,.858).normalize();
      thumbNormal.set(.12,.86,-.48);
      thumbAcross.crossVectors(thumbAxis,thumbNormal).normalize();
      thumbNormal.crossVectors(thumbAcross,thumbAxis).normalize();
      thumbBones[0].quaternion.setFromRotationMatrix(thumbBasis.makeBasis(thumbAcross,thumbAxis,thumbNormal));
      thumbBones[1].rotation.set(.12,0,side*.41);
      thumbBones[2].rotation.set(.16,0,side*.64);
    }
    if (root.parent?.visible !== false) {
      for(const surface of surfaces) surface.deform();
    }
    wrist.rotation.x += (poseTarget.wrist[0] - wrist.rotation.x) * k * blend;
    wrist.rotation.y += (poseTarget.wrist[1] - wrist.rotation.y) * k * blend;
    wrist.rotation.z += (poseTarget.wrist[2] - wrist.rotation.z) * k * blend;
    // The shaft seats just below the base of the fingers.
    const seating = poseName === 'staff' || poseName === 'solarGrip' ? 1 : 0;
    palmAnchor.position.y += (.005 + .037 * seating - palmAnchor.position.y) * k;
    const palmScale = THREE.MathUtils.clamp(poseTarget.palm, .985, 1.015);
    palm.scale.x += (palmScale - palm.scale.x) * k * blend;
    palm.scale.y += (2 - palmScale - palm.scale.y) * k * blend;
  }

  function anchor(name, out = V()) {
    const object = name === 'palm'
      ? palmAnchor
      : name === 'redChargeFirst'
        ? redChargeFirstAnchor
        : name === 'redChargeThird'
          ? redChargeThirdAnchor
        : name === 'indexTip'
          ? fingers.index.tip
          : name === 'thumbTip'
            ? thumbTip
            : fingers[name]?.tip;
    if (!object) return out.set(0, 0, 0);
    root.updateMatrixWorld(true);
    return object.getWorldPosition(out);
  }

  function setMirrored(mirrored) {
    root.scale.x = (mirrored ? -1 : 1) * authoredScale;
  }

  applyPose('idle');
  update(1);

  return {
    root,
    forearm,
    wristSkin,
    wrist,
    palm,
    thumb: { bones: thumbBones, tip: thumbTip },
    fingers,
    anchors: {
      palm: palmAnchor,
      redChargeFirst: redChargeFirstAnchor,
      redChargeThird: redChargeThirdAnchor,
      indexTip: fingers.index.tip,
      middleTip: fingers.middle.tip,
      ringTip: fingers.ring.tip,
      pinkyTip: fingers.pinky.tip,
      thumbTip,
    },
    side,
    setPose: applyPose,
    setFinger,
    setThumb,
    setMirrored,
    update,
    anchor,
    get mirrored() { return root.scale.x < 0; },
    get pose() { return poseName; },
    get debug() {
      return {
        side,
        mirrored: root.scale.x < 0,
        pose: poseName,
        wrist: [wrist.rotation.x, wrist.rotation.y, wrist.rotation.z].map((v) => +v.toFixed(3)),
        palmScale: +palm.scale.x.toFixed(3),
        index: fingers.index.bones.map((b) => +b.rotation.x.toFixed(3)),
        middle: fingers.middle.bones.map((b) => +b.rotation.x.toFixed(3)),
        ring: fingers.ring.bones.map((b) => +b.rotation.x.toFixed(3)),
        pinky: fingers.pinky.bones.map((b) => +b.rotation.x.toFixed(3)),
        thumb: thumbBones.map((b) => +b.rotation.x.toFixed(3)),
      };
    },
  };
}

// Useful for deterministic pose tests without advancing the rest of the scene.
export function settleHandRig(rig, pose, seconds = 1.2) {
  rig.setPose(pose);
  const steps = Math.max(1, Math.ceil(seconds * 60));
  for (let i = 0; i < steps; i++) rig.update(1 / 60);
  return rig.debug;
}

export const HAND_FINGER_NAMES = Object.freeze(Object.keys(FINGER_SPECS));
export const HAND_CURL = CURL;
export const HAND_TAU = TAU;
