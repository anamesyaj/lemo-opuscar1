import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

// Matches engine/main.js 2-step toon gradient (dark band 90/255, lit band 255/255)
const toonGrad = (() => {
  const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 2, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export function toToonMaterial(mat) {
  if (!mat) return new THREE.MeshToonMaterial({ gradientMap: toonGrad });
  if (Array.isArray(mat)) return mat.map(toToonMaterial);
  if (mat.isMeshToonMaterial) return mat;
  if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshToonMaterial({
    gradientMap: toonGrad,
    color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
    map: mat.map || null,
    vertexColors: !!mat.vertexColors,
    transparent: !!mat.transparent,
    opacity: mat.opacity ?? 1,
    alphaTest: mat.alphaTest || 0,
    side: mat.side ?? THREE.FrontSide,
  });
}

/**
 * Load a Kenney CC0 3D GLB model from web/kenney/<relPath> (e.g. "pirate/barrel.glb" or "furniture/chairCushion.glb"),
 * convert all materials to 2-step MeshToonMaterial, enable shadows, and keep world-ink outline compatibility.
 */
export async function loadKenneyTemplate(relPath) {
  const clean = relPath.replace(/^\/?(kenney\/)?/, '');
  if (cache.has(clean)) return cache.get(clean);
  const p = loader.loadAsync(`./kenney/${clean}`).then((gltf) => {
    const root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = toToonMaterial(o.material);
      o.castShadow = true;
      o.receiveShadow = true;
    });
    return root;
  });
  cache.set(clean, p);
  return p;
}

/**
 * Instantiate and stage a Kenney 3D prop in the scene/parent group.
 * Options:
 *   x, y, z: world/local position of the pivot (default 0, 0, 0)
 *   rx, ry, rz: rotation in radians (default 0, 0, 0)
 *   height: target height in metres (auto-scales uniformly; character cards are 2.25 m tall)
 *   width / depth: alternative target dimension in metres
 *   scale: explicit uniform scale factor (used if height/width/depth omitted; default 1)
 *   ground: if true (default), shifts geometry so lowest point sits at local y = 0
 *   centerXZ: if true (default), centers prop horizontally on local x = 0, z = 0 (set false for modular grid tiles)
 *   castShadow, receiveShadow: override shadow flags (default true)
 *   tint: optional hex/color multiplier cloned onto materials
 */
export async function placeProp(parent, relPath, opts = {}) {
  const tpl = await loadKenneyTemplate(relPath);
  const inner = tpl.clone(true);

  if (opts.tint || opts.castShadow !== undefined || opts.receiveShadow !== undefined) {
    inner.traverse((o) => {
      if (!o.isMesh) return;
      if (opts.castShadow !== undefined) o.castShadow = opts.castShadow;
      if (opts.receiveShadow !== undefined) o.receiveShadow = opts.receiveShadow;
      if (opts.tint) {
        const cloneMat = (m) => { const c = m.clone(); c.color.multiply(new THREE.Color(opts.tint)); return c; };
        o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
      }
    });
  }

  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let s = opts.scale ?? 1;
  if (opts.height && size.y > 1e-5) s = opts.height / size.y;
  else if (opts.width && size.x > 1e-5) s = opts.width / size.x;
  else if (opts.depth && size.z > 1e-5) s = opts.depth / size.z;

  const ground = opts.ground ?? true;
  const centerXZ = opts.centerXZ ?? true;
  inner.scale.setScalar(s);
  inner.position.set(
    centerXZ ? -center.x * s : 0,
    ground ? -box.min.y * s : 0,
    centerXZ ? -center.z * s : 0
  );

  const pivot = new THREE.Group();
  pivot.name = `kenney:${relPath}`;
  pivot.add(inner);
  pivot.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  pivot.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  if (parent) parent.add(pivot);
  return pivot;
}
