// Copies for the showroom (src/main.js) of what is drawn in one mesh all over the city: its
// geometry and material are shared, only where its instances stand is their own.
import * as THREE from "three";

const GONE = -500; // scene y, below it one is hidden
const [matrix, at, turn, size] = [
  new THREE.Matrix4(),
  new THREE.Vector3(),
  new THREE.Quaternion(),
  new THREE.Vector3(),
];
const solid = (mesh) => mesh.isInstancedMesh && mesh.count > 0 && !mesh.material.transparent;

// All instances in object in rows of perRow, apart meters, upright, facing south.
export function lineup(object, perRow, apart) {
  const group = new THREE.Group();
  const meshes = [];
  object.updateMatrixWorld(true);
  object.traverse((o) => solid(o) && meshes.push(o));
  const count = meshes.reduce((sum, { count }) => sum + count, 0);
  const across = (Math.min(count, perRow) - 1) / 2;
  let k = 0;
  for (const mesh of meshes) {
    const own = new THREE.InstancedMesh(mesh.geometry, mesh.material, mesh.count);
    for (let i = 0; i < mesh.count; i++, k++) {
      mesh.getMatrixAt(i, matrix);
      matrix.decompose(at, turn, size);
      at.set(((k % perRow) - across) * apart, 0, -Math.floor(k / perRow) * apart);
      own.setMatrixAt(i, matrix.compose(at, turn.identity(), size.setScalar(size.x)));
    }
    own.instanceColor = mesh.instanceColor;
    own.frustumCulled = false; // limbs move beyond it
    group.add(own);
  }
  return group;
}

// A flock (its mesh, round center) as it flies, drawn together: near meters of it for one out
// there.
export function flock(mesh, center, near, low) {
  const own = new THREE.InstancedMesh(mesh.geometry, mesh.material, mesh.count);
  own.instanceColor = mesh.instanceColor;
  own.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  own.frustumCulled = false; // it moves
  const follow = () => {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      at.setFromMatrixPosition(matrix).sub(center).multiplyScalar(near).y += low;
      own.setMatrixAt(i, matrix.setPosition(at));
    }
    own.instanceMatrix.needsUpdate = true;
  };
  own.onBeforeRender = follow;
  follow();
  return own;
}

// Groups that move, side by side, apart meters, each in its place facing south, its parts moving as
// the group's do.
export function inPlace(groups, apart) {
  const all = new THREE.Group();
  const pairs = []; // [a group's part, its copy's]
  groups.forEach((group, k) => {
    const own = group.clone();
    own.position.set(k * apart, 0, 0);
    all.add(own);
    const copies = [];
    own.traverse((o) => copies.push(o));
    let n = 0;
    group.traverse((o) => pairs.push([o, copies[n++], o === group]));
  });
  const follow = () => {
    for (const [from, to, root] of pairs) {
      if (root) {
        to.rotation.set(from.rotation.x, 0, 0); // its wheelies, not its way
        continue;
      }
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
      to.visible = from.visible;
      if (!from.isInstancedMesh) continue;
      to.instanceMatrix.array.set(from.instanceMatrix.array);
      to.instanceMatrix.needsUpdate = true;
    }
  };
  for (const [, to] of pairs) if (to.isInstancedMesh) to.frustumCulled = false; // limbs move beyond it
  follow(); // so it is measured as it is shown
  return Object.assign(all, { userData: { follow } });
}

// The instances of meshes within r meters of x, z, as they are now.
export function cluster(meshes, x, z, r) {
  const group = new THREE.Group();
  for (const mesh of meshes) {
    if (!solid(mesh)) continue;
    const list = [];
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      at.setFromMatrixPosition(matrix);
      const shown = matrix.determinant() !== 0 && at.y > GONE;
      if (shown && Math.hypot(at.x - x, at.z - z) < r) list.push(i);
    }
    if (!list.length) continue;
    const geometry = new THREE.BufferGeometry().setIndex(mesh.geometry.index);
    const picked = ({ array, itemSize }) => {
      const own = new THREE.InstancedBufferAttribute(
        new array.constructor(itemSize * list.length),
        itemSize,
      );
      list.forEach((i, k) =>
        own.array.set(array.subarray(itemSize * i, itemSize * (i + 1)), itemSize * k),
      );
      return own;
    };
    for (const [name, a] of Object.entries(mesh.geometry.attributes))
      geometry.setAttribute(name, a.isInstancedBufferAttribute ? picked(a) : a);
    const own = new THREE.InstancedMesh(geometry, mesh.material, list.length);
    list.forEach((i, k) => {
      mesh.getMatrixAt(i, matrix);
      own.setMatrixAt(k, matrix);
    });
    if (mesh.instanceColor) own.instanceColor = picked(mesh.instanceColor);
    own.frustumCulled = false;
    group.add(own);
  }
  return group;
}
