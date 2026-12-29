import * as THREE from "three";
import { Batch } from "./map/batch";

const std = (color, roughness = 0.5, metalness = 0.4, extra) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const glow = (color, intensity) => std(color, 0.4, 0, { emissive: color, emissiveIntensity: intensity });

let shared = null;
function M() {
  if (!shared) {
    shared = {
      glass: std(0x0d141c, 0.12, 0.8),
      tire: std(0x101216, 0.95, 0),
      metal: std(0x8c9099, 0.35, 0.9),
      seat: std(0x15161b, 0.9, 0),
      head: glow(0xfff4d6, 2.4),
      tail: glow(0xff2a2a, 1.8),
      sign: glow(0xffd23f, 1.4),
      blue: glow(0x2f6bff, 2.6),
      white: std(0xe8e8ea),
    };
  }
  return shared;
}

// size: [width, length]; body, cabin and roof: [height, centre y, length, centre z]
const CARS = {
  sedan: { size: [1.9, 4.2], body: [0.6, 0.68], cabin: [0.5, 1.18, 1.9, -0.18] },
  taxi: { size: [1.9, 4.2], body: [0.6, 0.68], cabin: [0.5, 1.18, 1.9, -0.18], color: 0xf2b705 },
  police: { size: [1.95, 4.3], body: [0.6, 0.68], cabin: [0.5, 1.18, 1.9, -0.18], color: 0x16213d },
  sport: { size: [2, 4.3], body: [0.46, 0.57], cabin: [0.4, 0.98, 1.5, -0.35] },
  suv: { size: [2.05, 4.5], body: [0.75, 0.82], cabin: [0.66, 1.52, 2.7, -0.6] },
  pickup: { size: [2.05, 4.9], body: [0.65, 0.8], cabin: [0.66, 1.45, 1.6, 0.35] },
  van: { size: [2.1, 5], body: [1.5, 1.22], cabin: [0.6, 1.6, 1.2, 1.91] },
  bus: { size: [2.6, 10.5], body: [2.5, 1.75], cabin: [0.9, 2.15, 10.54, 0], wheel: 0.5 },
};

function car(kind, color) {
  const spec = CARS[kind];
  const m = M();
  const g = new THREE.Group();
  const batch = new Batch();
  const paint = std(spec.color ?? color, 0.35, 0.55);
  const [w, len] = spec.size;
  const [bh, by] = spec.body;
  const [ch, cy, cl, cz] = spec.cabin;
  const box = (bw, h, d, mat, x, y, z) => batch.add(new THREE.BoxGeometry(bw, h, d), mat, x, y, z, 0, true);

  box(w, bh, len, paint, 0, by, 0);
  box(w - 0.2 + (kind === "van" || kind === "bus" ? 0.24 : 0), ch, cl, m.glass, 0, cy, cz);
  if (kind !== "bus") box(w - 0.38, 0.1, cl - 0.3, paint, 0, cy + ch / 2 + 0.04, cz);
  if (kind === "bus") box(2.2, 1.1, 0.06, m.glass, 0, 2.15, len / 2 + 0.02);
  if (kind === "sport") box(w - 0.1, 0.08, 0.4, paint, 0, 1.05, -len / 2 + 0.25);
  if (kind === "pickup") {
    [-1, 1].forEach((s) => box(0.14, 0.45, 1.9, paint, s * (w / 2 - 0.08), by + 0.54, -1.45));
    box(w, 0.45, 0.14, paint, 0, by + 0.54, -len / 2 + 0.08);
  }
  if (kind === "taxi") box(0.6, 0.24, 0.3, m.sign, 0, cy + ch / 2 + 0.22, cz);
  if (kind === "police") {
    box(w + 0.03, 0.36, 1.4, m.white, 0, by, -0.2);
    box(0.5, 0.14, 0.3, m.tail, -0.3, cy + ch / 2 + 0.17, cz);
    box(0.5, 0.14, 0.3, m.blue, 0.3, cy + ch / 2 + 0.17, cz);
  }
  [-0.62, 0.62].forEach((x) => {
    box(0.42, 0.16, 0.08, m.head, x, by + 0.1, len / 2 + 0.02);
    box(0.42, 0.14, 0.08, m.tail, x, by + 0.1, -len / 2 - 0.02);
  });
  [-1, 1].forEach((s) => {
    box(0.16, 0.12, 0.2, paint, s * (w / 2 + 0.06), by + bh / 2 + 0.1, cz + cl / 2 - 0.1);
    box(w - 0.1, 0.2, 0.14, m.seat, 0, by - bh / 2 + 0.1, s * (len / 2 + 0.03));
  });
  batch.build(g);

  const radius = spec.wheel ?? 0.38;
  const tire = new THREE.CylinderGeometry(radius, radius, 0.28, 16).rotateZ(Math.PI / 2);
  const hub = new THREE.BoxGeometry(0.3, radius * 1.1, 0.09);
  const wheels = [];
  [1, -1].forEach((front) => {
    [-1, 1].forEach((side) => {
      const wheel = new THREE.Mesh(tire, m.tire);
      wheel.add(new THREE.Mesh(hub, m.metal));
      wheel.position.set(side * (w / 2 - 0.02), radius, front * (len / 2 - radius - 0.45));
      g.add(wheel);
      wheels.push(wheel);
    });
  });
  g.userData = { wheels };
  return g;
}

function motorcycle(color) {
  const m = M();
  const g = new THREE.Group();
  const paint = std(color, 0.4, 0.6);
  const part = (parent, geometry, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  part(g, new THREE.BoxGeometry(0.34, 0.32, 1.7), paint, 0, 0.72, 0);
  part(g, new THREE.BoxGeometry(0.46, 0.34, 0.62), paint, 0, 0.98, 0.22);
  part(g, new THREE.BoxGeometry(0.4, 0.14, 0.66), m.seat, 0, 0.96, -0.38);
  part(g, new THREE.BoxGeometry(0.72, 0.06, 0.06), m.metal, 0, 1.16, 0.62);
  part(g, new THREE.BoxGeometry(0.1, 0.72, 0.1), m.metal, 0, 0.76, 0.66);
  part(g, new THREE.SphereGeometry(0.11, 10, 8), m.head, 0, 1.06, 0.82);

  const tire = new THREE.CylinderGeometry(0.38, 0.38, 0.16, 16).rotateZ(Math.PI / 2);
  const wheels = [0.82, -0.82].map((z) => part(g, tire, m.tire, 0, 0.38, z));

  const rider = new THREE.Group();
  part(rider, new THREE.CapsuleGeometry(0.2, 0.3, 4, 12), m.seat, 0, 1.36, -0.2).rotation.x = 0.35;
  part(rider, new THREE.SphereGeometry(0.19, 14, 12), paint, 0, 1.82, -0.06);
  [-0.14, 0.14].forEach((x) => part(rider, new THREE.BoxGeometry(0.15, 0.15, 0.6), m.seat, x, 1.02, -0.1));
  rider.visible = false;
  g.add(rider);

  g.userData = { wheels, rider };
  return g;
}

// eye: [height, forward] for first person; chase: [distance, height] for third person
export const VEHICLES = {
  sedan: { name: "Sedã", max: 25, accel: 16, turn: 1.45, radius: 1.25, eye: [1.32, 0.25] },
  taxi: { name: "Táxi", max: 25, accel: 16, turn: 1.45, radius: 1.25, eye: [1.32, 0.25] },
  police: { name: "Viatura", max: 30, accel: 20, turn: 1.55, radius: 1.25, eye: [1.32, 0.25] },
  sport: { name: "Esportivo", max: 36, accel: 26, turn: 1.7, radius: 1.25, eye: [1.12, 0.1] },
  suv: { name: "SUV", max: 24, accel: 14, turn: 1.35, radius: 1.35, eye: [1.68, 0.25] },
  pickup: { name: "Picape", max: 23, accel: 13, turn: 1.3, radius: 1.35, eye: [1.62, 0.7] },
  van: { name: "Van", max: 21, accel: 11, turn: 1.2, radius: 1.4, eye: [1.7, 2], chase: [11, 4.8] },
  bus: { name: "Ônibus", max: 17, accel: 7, turn: 0.8, radius: 1.8, eye: [2.3, 4.8], chase: [16, 6.5] },
  moto: { name: "Moto", max: 32, accel: 24, turn: 2.1, radius: 1, eye: [1.66, -0.05] },
};

export function createVehicleMesh(type, color) {
  return type === "moto" ? motorcycle(color) : car(type, color);
}