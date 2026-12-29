import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Collects static pieces and merges them into one mesh per material (fast to render).
export class Batch {
  constructor() {
    this.buckets = new Map();
  }

  add(geometry, material, x = 0, y = 0, z = 0, rotY = 0, shadow = false) {
    const g = geometry.clone();
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    if (!this.buckets.has(material)) this.buckets.set(material, { list: [], shadow });
    this.buckets.get(material).list.push(g);
  }

  build(parent) {
    this.buckets.forEach(({ list, shadow }, material) => {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    });
    this.buckets.clear();
  }
}