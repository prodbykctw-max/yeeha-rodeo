// Scenery never moves, so pieces that share a surface are joined and drawn in one go. Hundreds of bench boards become one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const sig = m => { if (m.type !== 'MeshStandardMaterial' && m.type !== 'MeshBasicMaterial') return m.uuid; if (Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(m, 'customProgramCacheKey')) return m.uuid; for (const k in m) if (m[k] && m[k].isTexture) return m.uuid;
  return [m.type, m.color.toArray(), m.roughness, m.metalness, m.emissive && m.emissive.toArray(), m.side, m.fog, m.toneMapped, m.flatShading, m.depthWrite, m.polygonOffset, m.envMapIntensity].join('|'); };
// movers: groups inside this one that move on their own and must be left alone
export function still(scene, group, movers = []) {
  scene.updateMatrixWorld(true); const sets = new Map(), inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), one = new THREE.Matrix4();
  const walk = (o, f) => { if (movers.includes(o)) return; f(o); for (const c of o.children.slice()) walk(c, f); };
  walk(group, o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isReflector || Array.isArray(o.material) || o.material.transparent || o.children.length || !o.visible || o.renderOrder || o.customDepthMaterial) return;
    const k = sig(o.material) + '|' + o.castShadow + '|' + o.receiveShadow + '|' + Object.keys(o.geometry.attributes).sort().join(); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); });
  for (const list of sets.values()) { if (list.length < 2) continue; const gs = list.map(o => { let g = o.geometry.clone(); g.clearGroups(); one.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(one); if (one.determinant() < 0) return null; return g.index ? g.toNonIndexed() : g; }); if (gs.includes(null)) continue;
    const g = mergeGeometries(gs); if (!g) continue; const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; for (const o of list) { o.parent.remove(o); o.geometry.dispose(); } group.add(m); }
  scene.updateMatrixWorld(true); if (!movers.length) group.traverse(o => { o.matrixAutoUpdate = false; });
}
