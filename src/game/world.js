import * as THREE from "three";
import { Batch } from "./map/batch";
import { groundTexture } from "./map/textures";
import { createBuilder } from "./map/buildings";
import { addStreets } from "./map/streets";
import { createProps } from "./map/props";
import { addSurroundings } from "./map/surroundings";

export const CITY = { period: 80, road: 18, block: 62, n: 5 };
export const ROAD_LINES = [-200, -120, -40, 40, 120, 200];

export const blockCenter = (i, j) => ({ x: -160 + i * 80, z: -160 + j * 80 });

const PARKS = new Set(["1,1", "3,3"]);
const PLAZA = "2,2";

function ground(group, size, map, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ map, roughness: 0.95 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  group.add(mesh);
}

export function buildWorld(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const colliders = [];
  const pedPaths = [];
  const blocks = [];
  const batch = new Batch();
  const addBuilding = createBuilder(batch, colliders);
  const props = createProps(batch);

  const sidewalk = groundTexture("#77787d", 17, 64);
  const grass = groundTexture("#3f5c34", 8);
  const plaza = groundTexture("#8b8175", 10, 128);
  ground(group, 415, groundTexture("#33353b", 48), 0, 0, 0);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0xa4947a, roughness: 1 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9a968e, roughness: 0.8 });
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x3b86a8, roughness: 0.15, metalness: 0.5 });

  for (let i = 0; i < CITY.n; i++) {
    for (let j = 0; j < CITY.n; j++) {
      const { x: bx, z: bz } = blockCenter(i, j);
      const key = `${i},${j}`;
      const isPark = PARKS.has(key);
      const isPlaza = key === PLAZA;
      blocks.push({ x: bx, z: bz });
      ground(group, 68, isPark ? grass : isPlaza ? plaza : sidewalk, bx, 0.02, bz);

      pedPaths.push([
        new THREE.Vector3(bx + 33, 0, bz + 33),
        new THREE.Vector3(bx - 33, 0, bz + 33),
        new THREE.Vector3(bx - 33, 0, bz - 33),
        new THREE.Vector3(bx + 33, 0, bz - 33),
      ]);

      // street furniture along the sidewalk, corners left clear
      [-20, -7, 7, 20].forEach((t) => {
        props.tree(bx + t, bz + 30.8, 0.85);
        props.tree(bx + t, bz - 30.8, 0.85);
        props.tree(bx + 30.8, bz + t, 0.85);
        props.tree(bx - 30.8, bz + t, 0.85);
      });
      props.bench(bx, bz + 30.5, 0);
      props.bench(bx + 30.5, bz, Math.PI / 2);
      props.hydrant(bx - 13, bz + 32);
      props.bin(bx + 13, bz + 32);
      props.bin(bx - 32, bz - 13);

      if (isPark) {
        batch.add(new THREE.BoxGeometry(68, 0.03, 4), pathMat, bx, 0.035, bz);
        batch.add(new THREE.BoxGeometry(4, 0.03, 68), pathMat, bx, 0.04, bz);
        for (let t = 0; t < 22; t++) {
          const tx = bx + (t % 2 ? 1 : -1) * (5 + Math.random() * 20);
          const tz = bz + (t % 4 < 2 ? 1 : -1) * (5 + Math.random() * 20);
          props.tree(tx, tz, 0.9 + Math.random() * 0.5);
        }
        continue;
      }

      if (isPlaza) {
        addBuilding(bx, bz, 18, 18, 118, 2);
        batch.add(new THREE.CylinderGeometry(6, 6.4, 0.8, 28), stoneMat, bx + 20, 0.4, bz - 18);
        batch.add(new THREE.CylinderGeometry(5.3, 5.3, 0.1, 28), poolMat, bx + 20, 0.82, bz - 18);
        batch.add(new THREE.CylinderGeometry(0.5, 0.9, 3, 12), stoneMat, bx + 20, 2, bz - 18);
        continue;
      }

      const centerBias = 1 - Math.min(1, Math.hypot(bx, bz) / 240);
      [
        [-14.5, -14.5],
        [14.5, -14.5],
        [-14.5, 14.5],
        [14.5, 14.5],
      ].forEach(([ox, oz]) => {
        if (Math.random() < 0.08) return;
        const w = 19 + Math.random() * 6;
        const d = 19 + Math.random() * 6;
        const h = 14 + Math.random() * (28 + centerBias * 46);
        addBuilding(bx + ox, bz + oz, w, d, h);
      });
    }
  }

  addStreets(batch, ROAD_LINES, blocks);

  ROAD_LINES.forEach((x) => {
    ROAD_LINES.forEach((z) => {
      if (Math.abs(x) === 200 || Math.abs(z) === 200) return;
      props.lamp(x + 11, z + 11);
      props.trafficLight(x + 6.8, z - 6.8);
      props.trafficLight(x - 6.8, z + 6.8);
    });
  });

  // neon accents
  const neon = [0xff2d6f, 0x22d3ee, 0xffb020, 0x8b5cf6, 0x34d399].map(
    (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2, roughness: 0.4 })
  );
  for (let i = 0; i < 30; i++) {
    const c = colliders[Math.floor(Math.random() * colliders.length)];
    if (!c) break;
    batch.add(
      new THREE.BoxGeometry(0.3, 1.1, 4.2),
      neon[i % neon.length],
      c.x + c.hw + 0.2,
      5 + Math.random() * 7,
      c.z + (Math.random() - 0.5) * c.hd
    );
  }

  addSurroundings(group, batch);
  batch.build(group);

  return {
    group,
    colliders,
    pedPaths,
    roads: { xs: ROAD_LINES, zs: ROAD_LINES },
  };
}