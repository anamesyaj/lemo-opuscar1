import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { placeProp } from './kenney.js';
import { TOTAL, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1200);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => {
  const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 2, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const signMat = (canvasEl, emissive = '#111111', eInt = 0.0) => {
  const t = P.tex(canvasEl, 1, 1);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshToonMaterial({
    gradientMap: grad, map: t,
    emissive: new THREE.Color(emissive), emissiveMap: eInt > 0 ? t : null, emissiveIntensity: eInt,
  });
};

const M = {
  tile: texM(P.storeTile(101), 4, 5),
  sidewalk: texM(P.sidewalk(102), 18, 8),
  asphalt: texM(P.asphalt(103), 18, 3),
  wallCream: toon({ color: '#f4eee2' }),
  wallMint: toon({ color: '#dbeee4' }),
  wallDark: toon({ color: '#2b3240' }),
  green: toon({ color: '#1e8a4c' }),
  orange: toon({ color: '#f26b21' }),
  red: toon({ color: '#d92b2b' }),
  gold: toon({ color: '#f6c343' }),
  blue: toon({ color: '#2b6cb0' }),
  cyan: toon({ color: '#38bdf8' }),
  wood: toon({ color: '#8a5d3b' }),
  counterTop: toon({ color: '#f8f5ef' }),
  steel: toon({ color: '#aeb7c2' }),
  bun: toon({ color: '#fff8ec' }),
  lampPole: toon({ color: '#353d4f' }),
  glass: new THREE.MeshToonMaterial({ gradientMap: grad, color: '#cfe9ff', transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
  lampGlow: new THREE.MeshBasicMaterial({ color: '#fff2be', fog: false }),
  lineYellow: new THREE.MeshBasicMaterial({ color: '#f7d154' }),
  lineWhite: new THREE.MeshBasicMaterial({ color: '#eef2f7' }),
  arrowOn: new THREE.MeshBasicMaterial({ color: '#4ade80', fog: false }),
  arrowOff: toon({ color: '#cbd5e1' }),
  curb: toon({ color: '#949bab' }),
  shedRoof: toon({ color: '#2563eb' }),
};

// ---------- ink / normal-depth contract ----------
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  if (opts.ndSkip) m.userData.ndSkip = true;
  parent.add(m);
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};
const makeSignBoard = (w, h, d, canvasEl, matOpts = {}) => {
  const g = new THREE.Group();
  const face = signMat(canvasEl, matOpts.emissive || '#ffffff', matOpts.eInt ?? 0.35);
  const body = toon({ color: matOpts.sideColor || '#1e2430' });
  const mats = [body, body, body, body, face, face]; // +Z and -Z faces readable; rotate group as needed
  const m = new THREE.Mesh(box(w, h, d), mats);
  m.castShadow = matOpts.cast ?? true;
  m.receiveShadow = true;
  g.add(m);
  return g;
};
const makeFloatBadge = (w, h, canvasEl, bgCol = '#18141c') => {
  const g = new THREE.Group();
  const f = signMat(canvasEl, '#ffffff', 0.45);
  const s = toon({ color: bgCol });
  const mesh = new THREE.Mesh(box(w, h, 0.08), [s, s, s, s, f, s]);
  mesh.castShadow = false; mesh.receiveShadow = false;
  g.add(mesh);
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#223562', 30, 140);

// Warm interior storefront fill light (always makes the 24/7 store glow!)
const storeGlow = new THREE.PointLight('#fff0d2', 1.8, 18, 1.4);
storeGlow.position.set(0, 3.6, -2.5);
scene.add(storeGlow);

// ---------- world ----------
const STORE_Y = 0.12;
const world = new THREE.Group(); scene.add(world);

// 1. Ground: sidewalk, road, far sidewalk, curb
add(box(120, 0.2, 60), M.sidewalk, 0, -0.1, 0, world, { cast: false });
add(box(120, 0.04, 8.2), M.asphalt, 0, 0.01, 8.7, world, { cast: false });
for (let x = -48; x <= 48; x += 6) {
  add(box(2.8, 0.05, 0.18), M.lineYellow, x, 0.03, 8.7, world, { cast: false, receive: false, ndSkip: true });
}
for (let z = 4.9; z <= 12.5; z += 1.1) {
  add(box(2.2, 0.05, 0.45), M.lineWhite, 6.2, 0.03, z, world, { cast: false, receive: false, ndSkip: true });
}
add(box(120, 0.18, 0.35), M.curb, 0, 0.07, 4.55, world, { cast: false });
add(box(120, 0.18, 0.35), M.curb, 0, 0.07, 12.85, world, { cast: false });

// 2. Store floor & open-top walls (x in [-4.8, 4.8], z in [-9.2, 2.0])
add(tbox(9.6, STORE_Y, 11.2, 2.5), M.tile, 0, STORE_Y / 2, -3.6, world, { cast: false });
// Back wall (z = -9.2)
add(tbox(9.6, 4.2, 0.35, 3), M.wallCream, 0, 2.1, -9.2, world);
// Left & right side walls (low enough / open-top above y = 4.2 so overhead cam sees everything)
add(tbox(0.35, 4.2, 11.2, 3), M.wallMint, -4.8, 2.1, -3.6, world);
add(tbox(0.35, 4.2, 11.2, 3), M.wallMint, 4.8, 2.1, -3.6, world);
// Interior top color stripe band inside back & side walls
add(box(9.3, 0.25, 0.38), M.green, 0, 3.65, -9.05, world, { cast: false });
add(box(9.3, 0.16, 0.38), M.orange, 0, 3.42, -9.05, world, { cast: false });

// Front storefront fascia header (y = 3.25..4.25) + corner pillars leaving wide doorway x = -1.6..1.6
for (const s of [-1, 1]) {
  add(tbox(0.55, 3.3, 0.55, 1.5), M.wallCream, s * 4.65, 1.65, 2.0, world);
  add(tbox(0.28, 3.25, 0.28, 1.5), M.green, s * 1.75, 1.62, 2.0, world);
}
const fascia = makeSignBoard(9.8, 1.15, 0.42, P.stripeFascia(1024, 256), { emissive: '#fff4dc', eInt: 0.42, sideColor: '#1e8a4c' });
fascia.position.set(0, 3.78, 2.05);
world.add(fascia);
// Thin glowing awning overhang above entrance
add(box(9.8, 0.16, 0.9), M.green, 0, 3.16, 2.45, world);
add(box(9.8, 0.08, 0.92), M.orange, 0, 3.06, 2.46, world, { cast: false });

// Glass storefront window panes (left & right of open entrance)
for (const s of [-1, 1]) {
  add(box(2.75, 2.9, 0.08), M.glass, s * 3.2, 1.55, 2.0, world, { cast: false, receive: false, ndSkip: true });
}

// 3. Prepared Food Counter (left interior, x = -3.6, z = -4.2 .. -1.0)
const foodCounter = new THREE.Group(); world.add(foodCounter);
add(tbox(1.15, 1.04, 3.8, 1.8), M.orange, -3.75, STORE_Y + 0.52, -2.7, foodCounter);
add(tbox(1.32, 0.10, 3.96, 1.8), M.counterTop, -3.75, STORE_Y + 1.09, -2.7, foodCounter);
// Hotdog roller base
add(box(0.65, 0.14, 1.15), M.steel, -3.65, STORE_Y + 1.21, -3.45, foodCounter);
// Custom 3D glass Siopao Steamer + white fluffy buns
const steamer = new THREE.Group(); steamer.position.set(-3.65, STORE_Y + 1.14, -2.05); foodCounter.add(steamer);
add(box(0.68, 0.14, 0.72), M.steel, 0, 0.07, 0, steamer);
add(box(0.68, 0.08, 0.72), M.red, 0, 0.92, 0, steamer);
add(box(0.64, 0.76, 0.68), M.glass, 0, 0.51, 0, steamer, { cast: false, ndSkip: true });
for (let tier = 0; tier < 3; tier++) {
  const ry = 0.24 + tier * 0.22;
  add(box(0.58, 0.03, 0.62), M.steel, 0, ry, 0, steamer, { cast: false });
  for (const bx of [-0.15, 0.15]) for (const bz of [-0.16, 0.16]) {
    const bun = add(new THREE.SphereGeometry(0.11, 10, 8), M.bun, bx, ry + 0.06, bz, steamer);
    bun.scale.set(1, 0.72, 1);
  }
}

// 4. Checkout / Kahera Counter (right-front interior, x = +2.3, z = +0.1)
const checkout = new THREE.Group(); world.add(checkout);
add(tbox(2.6, 1.02, 1.05, 1.8), M.green, 2.3, STORE_Y + 0.51, 0.15, checkout);
add(tbox(2.74, 0.10, 1.2, 1.8), M.counterTop, 2.3, STORE_Y + 1.07, 0.15, checkout);
// Front impulse snack rack facing customers
add(tbox(2.1, 0.78, 0.42, 1.5), M.orange, 2.1, STORE_Y + 0.39, -0.56, checkout);
add(box(2.16, 0.06, 0.46), M.gold, 2.1, STORE_Y + 0.80, -0.56, checkout);

// 5. Traffic Magnet Kiosk (Bills / Cash-In) just inside entrance left (x = -2.4, z = +0.7)
const kiosk = new THREE.Group(); kiosk.position.set(-2.5, STORE_Y, 0.85); kiosk.rotation.y = rx(35); world.add(kiosk);
add(tbox(0.68, 1.72, 0.42, 1.2), M.blue, 0, 0.86, 0, kiosk);
const kioskScreen = makeSignBoard(0.58, 0.86, 0.05, P.signCanvas('BILLS &', 'CASH-IN', '#0ea5e9', '#ffffff', '#ffe066', 512, 768), { emissive: '#7dd3fc', eInt: 0.45 });
kioskScreen.position.set(0, 1.18, 0.22);
kiosk.add(kioskScreen);

// 6. Streetlamps & Waiting Shed (Sakayan)
const makeLamp = (x, z) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  add(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), M.lampPole, 0, 2.6, 0, g, { cast: false });
  add(box(1.1, 0.12, 0.14), M.lampPole, x < 0 ? 0.45 : -0.45, 5.15, 0, g, { cast: false });
  add(new THREE.SphereGeometry(0.26, 12, 8), M.lampGlow, x < 0 ? 0.85 : -0.85, 4.98, 0, g, { cast: false, receive: false, ndSkip: true });
};
makeLamp(-6.8, 4.2); makeLamp(6.2, 4.2); makeLamp(-11.5, 13.4); makeLamp(16.8, 13.4);

// Sakayan waiting shed across road left
const shed = new THREE.Group(); shed.position.set(-8.2, 0, 14.5); world.add(shed);
for (const sx of [-1.8, 1.8]) add(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 8), M.lampPole, sx, 1.25, 0, shed, { cast: false });
add(box(4.4, 0.18, 2.0), M.shedRoof, 0, 2.55, 0, shed, { cast: false });
const shedSign = makeSignBoard(2.4, 0.56, 0.08, P.signCanvas('SAKAYAN', '', '#1d4ed8', '#ffffff', '#ffd447'), { emissive: '#60a5fa', eInt: 0.25, cast: false });
shedSign.position.set(0, 2.95, -1.0); shed.add(shedSign);

// Distant skyline backdrop hills/blocks so camera never sees empty horizon
for (let i = -3; i <= 3; i++) {
  if (Math.abs(i) === 1) continue;
  add(box(12, 10 + (Math.abs(i) * 4) % 14, 8), toon({ color: i % 2 ? '#23304c' : '#2a3754' }), i * 16, 5 + (Math.abs(i) * 2) % 7, -34, world, { cast: false });
}

// ---------- rival Mega Supermarket signs (placed in front of building-d across street) ----------
const superSign = makeSignBoard(6.6, 1.15, 0.35, P.signCanvas('MEGA SUPERMARKET', '', '#2c3e55', '#e2e8f0', '#94a3b8', 1024, 256), { emissive: '#94a3b8', eInt: 0.15, cast: false });
superSign.position.set(12.2, 5.8, 14.7);
superSign.rotation.y = Math.PI;
world.add(superSign);

const pilaSign = makeSignBoard(2.7, 1.0, 0.18, P.signCanvas('20 MIN', 'PILA', '#b91c1c', '#ffffff', '#fde047', 512, 256), { emissive: '#ef4444', eInt: 0.35, cast: false });
pilaSign.position.set(11.6, 2.75, 13.7);
pilaSign.rotation.y = Math.PI;
world.add(pilaSign);

// ---------- distant mini-branch beacons for Shot 4 ("lalo lang silang dumadami") ----------
const beacons = [];
[[-11.5, 4.0], [-18.5, 4.0], [10.5, 4.0], [17.5, 4.0], [-15.0, -5.0], [15.5, -6.0]].forEach(([bx, bz], i) => {
  const g = new THREE.Group(); g.position.set(bx, 0, bz);
  add(box(2.6, 2.8, 2.2), M.wallCream, 0, 1.4, 0, g, { cast: false });
  const top = makeSignBoard(2.8, 0.72, 0.25, P.signCanvas('24/7', '', '#1e8a4c', '#ffffff', '#f26b21', 512, 192), { emissive: '#4ade80', eInt: 0.55, cast: false });
  top.position.set(0, 3.1, 1.12); g.add(top);
  world.add(g);
  beacons.push(g);
});

// ---------- animated 3D diegetic infographics (sized cleanly for 9:16 vertical frame) ----------
const badge10Peso = makeFloatBadge(1.05, 0.54, P.signCanvas('+₱10', 'MAS MAHAL', '#dc2626', '#ffffff', '#fde047', 512, 256));
scene.add(badge10Peso);

const counter5000 = new THREE.Group();
const c5000Plate = makeFloatBadge(1.85, 0.92, P.signCanvas('5,000+', 'BRANCHES (2026)', '#1e8a4c', '#ffffff', '#fde047', 768, 384));
counter5000.add(c5000Plate);
scene.add(counter5000);

const clock2am = new THREE.Group();
const clockDisc = add(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 32), M.wallDark, 0, 0, 0, clock2am);
clockDisc.rotation.x = Math.PI / 2;
const cFace = new THREE.Mesh(new THREE.CircleGeometry(0.51, 32), signMat(P.clockFace(), '#fff7e0', 0.4));
cFace.position.z = 0.07; clock2am.add(cFace);
scene.add(clock2am);

const badge30Sec = makeFloatBadge(1.30, 0.65, P.signCanvas('30 SEG', 'MALAMIG AGAD!', '#0284c7', '#ffffff', '#7dd3fc', 512, 256));
scene.add(badge30Sec);

// NACS 2025 profit bars (28.5% sales vs 39% gross profit) — labels are unstretched siblings!
const profitBars = new THREE.Group();
profitBars.position.set(-1.35, STORE_Y, -4.6);
const b285Geo = box(0.68, 1.0, 0.68); b285Geo.translate(0, 0.5, 0);
const bar285 = add(b285Geo, M.blue, -0.62, 0, 0, profitBars);
const lbl285 = makeFloatBadge(0.98, 0.50, P.signCanvas('28.5%', 'SALES', '#1d4ed8', '#ffffff', '#93c5fd', 512, 256));
lbl285.position.set(-0.62, 1.68, 0.02); profitBars.add(lbl285);

const b390Geo = box(0.68, 1.0, 0.68); b390Geo.translate(0, 0.5, 0);
const bar390 = add(b390Geo, M.gold, 0.62, 0, 0, profitBars);
const lbl390 = makeFloatBadge(0.98, 0.50, P.signCanvas('39%', 'PROFIT!', '#b45309', '#ffffff', '#fef08a', 512, 256));
lbl390.position.set(0.62, 2.28, 0.02); profitBars.add(lbl390);
scene.add(profitBars);

const badge55 = makeFloatBadge(1.05, 0.52, P.signCanvas('~55%', 'GROSS MARGIN', '#ea580c', '#ffffff', '#fef08a', 512, 256));
scene.add(badge55);
const badge40 = makeFloatBadge(1.25, 0.62, P.signCanvas('40%+', 'COLD DRINKS', '#0284c7', '#ffffff', '#bae6fd', 512, 256));
scene.add(badge40);
const badgeImpulse = makeFloatBadge(1.06, 0.53, P.signCanvas('40–50%+', 'IMPULSE MARGIN', '#be185d', '#ffffff', '#fde047', 512, 256));
scene.add(badgeImpulse);

// Glowing planned-path floor chevrons (Shot 18: Entrance -> Back Chiller -> Hot Food -> Kahera)
const pathPts = [
  [-0.1, 1.1, Math.PI],
  [-0.1, -1.8, Math.PI],
  [-0.3, -4.7, Math.PI],
  [-1.9, -6.1, -Math.PI / 2],
  [-2.1, -3.2, 0],
  [0.5, -1.6, Math.PI / 2],
];
const pathArrows = pathPts.map(([px, pz, rot]) => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.55); sh.lineTo(0.45, -0.2); sh.lineTo(0.18, -0.2); sh.lineTo(0.18, -0.5);
  sh.lineTo(-0.18, -0.5); sh.lineTo(-0.18, -0.2); sh.lineTo(-0.45, -0.2); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, M.arrowOff);
  m.position.set(px, STORE_Y + 0.03, pz);
  m.rotation.y = rot;
  m.userData.ndSkip = true;
  scene.add(m);
  return m;
});

// ---------- Kenney CC0 3D props (loaded asynchronously before window.ready) ----------
const hotdogs = [];
let carSedan = null, carTaxi = null;

await Promise.all([
  // Back-wall drink chillers
  placeProp(world, 'mini-market/freezers-standing.glb', { x: -3.2, y: STORE_Y, z: -8.35, height: 2.35 }),
  placeProp(world, 'mini-market/freezers-standing.glb', { x: -1.1, y: STORE_Y, z: -8.35, height: 2.35 }),
  placeProp(world, 'mini-market/freezers-standing.glb', { x: 1.1, y: STORE_Y, z: -8.35, height: 2.35 }),
  placeProp(world, 'mini-market/freezers-standing.glb', { x: 3.2, y: STORE_Y, z: -8.35, height: 2.35 }),

  // Right-side ordinary grocery aisles
  placeProp(world, 'mini-market/shelf-boxes.glb', { x: 3.15, y: STORE_Y, z: -5.6, height: 1.72, ry: -Math.PI / 2 }),
  placeProp(world, 'mini-market/shelf-bags.glb', { x: 3.15, y: STORE_Y, z: -3.65, height: 1.72, ry: -Math.PI / 2 }),
  placeProp(world, 'mini-market/shelf-end.glb', { x: 3.15, y: STORE_Y, z: -1.85, height: 1.45, ry: -Math.PI / 2 }),
  placeProp(world, 'mini-market/shopping-basket.glb', { x: 1.15, y: STORE_Y, z: 1.25, height: 0.34, ry: 0.3 }),

  // Prepared food counter items (hotdogs, coffee cups, soda cans/bottles)
  ...[0, 1, 2, 3, 4].map((i) =>
    placeProp(foodCounter, 'food/hot-dog.glb', { x: -3.65, y: STORE_Y + 1.30, z: -3.88 + i * 0.21, height: 0.14, ry: Math.PI / 2 })
      .then((p) => { hotdogs.push(p); })
  ),
  placeProp(foodCounter, 'food/cup-coffee.glb', { x: -3.65, y: STORE_Y + 1.14, z: -1.18, height: 0.28, ry: 0.3 }),
  placeProp(foodCounter, 'food/cup-coffee.glb', { x: -3.38, y: STORE_Y + 1.14, z: -1.42, height: 0.26, ry: -0.4 }),
  placeProp(foodCounter, 'food/soda-can.glb', { x: -3.95, y: STORE_Y + 1.14, z: -1.15, height: 0.22 }),
  placeProp(foodCounter, 'food/soda-bottle.glb', { x: -3.92, y: STORE_Y + 1.14, z: -4.25, height: 0.32 }),

  // Checkout cash register & impulse candy rack
  placeProp(checkout, 'mini-market/cash-register.glb', { x: 2.3, y: STORE_Y + 1.12, z: 0.15, height: 0.48, ry: Math.PI }),
  placeProp(checkout, 'food/candy-bar.glb', { x: 1.45, y: STORE_Y + 0.83, z: -0.56, height: 0.14, ry: 0.25 }),
  placeProp(checkout, 'food/chocolate.glb', { x: 1.88, y: STORE_Y + 0.83, z: -0.56, height: 0.16, ry: -0.2 }),
  placeProp(checkout, 'food/donut-sprinkles.glb', { x: 2.35, y: STORE_Y + 0.83, z: -0.56, height: 0.16, ry: 0.3 }),
  placeProp(checkout, 'food/candy-bar.glb', { x: 2.75, y: STORE_Y + 0.83, z: -0.56, height: 0.14, ry: -0.3 }),

  // Exterior buildings across street (castShadow: false keeps shadow map sharp inside the store!)
  placeProp(world, 'city-commercial/building-d.glb', { x: 12.2, y: 0, z: 19.2, height: 11.2, ry: Math.PI, castShadow: false }),
  placeProp(world, 'city-commercial/building-skyscraper-a.glb', { x: -12.5, y: 0, z: 19.5, height: 19.5, ry: Math.PI, castShadow: false }),
  placeProp(world, 'city-commercial/building-a.glb', { x: -0.5, y: 0, z: 20.5, height: 9.8, ry: Math.PI, castShadow: false }),
  placeProp(world, 'city-commercial/building-b.glb', { x: -13.5, y: 0, z: -4.2, height: 9.0, ry: 0, castShadow: false }),
  placeProp(world, 'city-commercial/building-c.glb', { x: 14.5, y: 0, z: -4.2, height: 9.5, ry: 0, castShadow: false }),

  // Moving street cars
  placeProp(world, 'car/sedan.glb', { x: -14, y: 0.02, z: 7.0, height: 1.48, ry: Math.PI / 2, castShadow: false })
    .then((p) => { carSedan = p; }),
  placeProp(world, 'car/taxi.glb', { x: 14, y: 0.02, z: 10.4, height: 1.50, ry: -Math.PI / 2, castShadow: false })
    .then((p) => { carTaxi = p; }),
]);

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25;
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM);
cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.58));

class Card {
  constructor() {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat);
    this.mesh.userData.nd = cardNd(this.t);
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post (24-tap Vogel DOF for fast CPU WebGL) ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };

const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 2.3 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.12 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.2 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;
      if (card) ds = 1e4;
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9);
    }
    return e * (1. - smoothstep(100., 360., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.0;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));

const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<24;i++){ float fi = float(i); float r = sqrt((fi+.5)/24.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  storeGlow.intensity = L.storeGlow ?? 1.8;
}
function placeSun(L, focus) {
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 40); sun.target.position.copy(focus);
  const ext = L.shadowExt || 16, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 110; sc.updateProjectionMatrix();
}

const popTo = (obj, k, pos, cam) => {
  obj.visible = k > 0.01;
  if (!obj.visible) return;
  obj.position.set(...pos);
  obj.scale.setScalar(Math.max(0.001, k));
  obj.lookAt(cam.position.x, pos[1], cam.position.z);
};

function worldState(W_, f, cam) {
  // Moving traffic cars
  if (carSedan) carSedan.position.x = -26 + ((f * 0.14) % 52);
  if (carTaxi) carTaxi.position.x = 26 - ((f * 0.12 + 17) % 52);
  // Gently bob/roll hotdogs on the roller
  hotdogs.forEach((hd, i) => {
    hd.position.y = STORE_Y + 1.30 + 0.006 * Math.sin(f * 0.15 + i);
    hd.rotation.x = Math.sin(f * 0.08 + i * 0.6) * 0.08;
  });
  // Mini-branch beacons pop in Shot 4
  beacons.forEach((b, i) => {
    const k = W_.beacons?.[i] ?? 0;
    b.visible = k > 0.01;
    b.scale.set(1, Math.max(0.001, k), 1);
  });
  // 3D Diegetic badges
  popTo(badge10Peso, W_.b10 || 0, W_.b10Pos || [0.55, 2.38, 2.55], cam);
  popTo(counter5000, W_.b5000 || 0, W_.b5000Pos || [0.6, 2.65, 2.4], cam);
  popTo(clock2am, W_.clock || 0, W_.clockPos || [0.7, 2.35, 1.0], cam);
  popTo(badge30Sec, W_.b30 || 0, W_.b30Pos || [-0.55, 2.55, -6.2], cam);
  popTo(badge55, W_.b55 || 0, W_.b55Pos || [-2.55, 2.52, -2.5], cam);
  popTo(badge40, W_.b40 || 0, W_.b40Pos || [-0.4, 2.62, -6.9], cam);
  popTo(badgeImpulse, W_.bImp || 0, W_.bImpPos || [1.85, 2.35, -0.45], cam);

  // NACS profit bars
  profitBars.visible = (W_.bars || 0) > 0.01;
  if (profitBars.visible) {
    const h285 = Math.max(0.05, 1.35 * (W_.bar285 || 0.01));
    const h390 = Math.max(0.05, 2.05 * (W_.bar390 || 0.01));
    bar285.scale.set(1, h285, 1);
    bar390.scale.set(1, h390, 1);
    lbl285.position.y = h285 + 0.42;
    lbl390.position.y = h390 + 0.42;
    lbl285.lookAt(cam.position.x, profitBars.position.y + lbl285.position.y, cam.position.z);
    lbl390.lookAt(cam.position.x, profitBars.position.y + lbl390.position.y, cam.position.z);
  }
  // Planned path chevrons
  pathArrows.forEach((m, i) => {
    const lit = (W_.pathLit || 0) > i;
    m.visible = !!W_.showPath;
    m.material = lit ? M.arrowOn : M.arrowOff;
    m.position.y = STORE_Y + 0.03 + (lit ? 0.04 + 0.02 * Math.sin(f * 0.25 + i) : 0);
  });
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < 1.2) {
      const gy = a.ground ?? (a.z < 2.0 ? STORE_Y : 0.0);
      c.blob.visible = true; c.blob.position.set(a.x, gy + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.58 * s, 1);
    }
  });
}

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip || o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0;
      if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f);
  worldState(W_, f, camera);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  sky.position.copy(camera.position);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.3; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.2;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};

window.TOTAL = TOTAL;
window.ready = true;
