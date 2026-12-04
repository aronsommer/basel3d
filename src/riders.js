import * as THREE from "three";
import { highlightShader } from "./highlight.js";

// Each other material's copy that shows HIGHLIGHT, and back.
const tinted = new Map();
const untinted = new Map();
function tint(material) {
  if (untinted.has(material)) return material;
  let copy = tinted.get(material);
  if (!copy) {
    copy = material.clone();
    copy.onBeforeCompile = (shader, renderer) => {
      material.onBeforeCompile(shader, renderer);
      highlightShader(shader, "true", "");
    };
    copy.customProgramCacheKey = () => material.customProgramCacheKey() + "+highlight";
    tinted.set(material, copy);
    untinted.set(copy, material);
  }
  return copy;
}

// Riding along on single objects (ships, planes, the helicopter, the sea monster, the basilisk,
// the UFO, the police cars, the motorcycles), each { object, eye, ahead } (points in
// the object's own frame): the camera at eye (its x, y, z times scale's, if given), looking at
// ahead with the horizon level; under the mouse its meshes show HIGHLIGHT, on copies of their
// materials.
export function riders(list) {
  const ahead = new THREE.Vector3();
  let highlighted = -1;
  return {
    objects: list.map(({ object }) => object),
    vehicleOf: (hit) => list.findIndex(({ object }) => object.getObjectById(hit.object.id)),
    cab: (v, view, scale) => {
      const { object } = list[v];
      object.updateWorldMatrix(true, false);
      view.position.fromArray(list[v].eye);
      if (scale) view.position.multiply(scale);
      view.position.applyMatrix4(object.matrixWorld);
      view.lookAt(ahead.fromArray(list[v].ahead).applyMatrix4(object.matrixWorld));
    },
    // Sets eye to the eye's place and at to the object's origin, ahead's height up.
    sight: (v, eye, at) => {
      const { object } = list[v];
      object.updateWorldMatrix(true, false);
      eye.fromArray(list[v].eye).applyMatrix4(object.matrixWorld);
      at.set(0, list[v].ahead[1], 0).applyMatrix4(object.matrixWorld);
    },
    highlight: (v) => {
      if (v === highlighted) return;
      for (const i of [highlighted, v]) {
        if (!list[i]) continue;
        list[i].object.traverse((mesh) => {
          if (!mesh.isMesh) return;
          mesh.material =
            i === v ? tint(mesh.material) : (untinted.get(mesh.material) ?? mesh.material);
        });
      }
      highlighted = v;
    },
  };
}
