// Neta build: load each tangyuan from its GLB.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
function normalise(root, D) {
  let mesh = null;
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const g = mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  g.computeBoundingBox();
  const b = g.boundingBox, c = new THREE.Vector3(); b.getCenter(c);
  g.translate(-c.x, -b.min.y, -c.z);
  const s = D / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  g.scale(s, s, s);
  if (!g.attributes.normal) g.computeVertexNormals();
  g.computeBoundingBox(); g.computeBoundingSphere();
  return { geo: g, map: mesh.material.map || null, h: g.boundingBox.max.y };
}
export function loadModel(def, base, D, onProgress) {
  return new Promise((res, rej) => {
    loader.load(base + def.glb, (gltf) => res(normalise(gltf.scene, D)),
      (e) => onProgress && e.total && onProgress(e.loaded / e.total), rej);
  });
}
