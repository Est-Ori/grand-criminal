import * as THREE from "three";
import { createWeaponMesh } from "./weapons";

const SKIN = [0xe6b98f, 0xd39b73, 0xa86b45, 0xf2cba6, 0x8a5533];
const SHIRTS = [0x2f3e56, 0x7a2e3a, 0x2f5d4a, 0x4a3b6b, 0x8a6a2f, 0x2b2b33, 0x3f5a72, 0x6b3f2f, 0xd6d0c4];
const PANTS = [0x1f2530, 0x24262b, 0x2b3340, 0x3a3a3f, 0x5a4a38, 0x2f4466];
const HAIR = [0x14100d, 0x2b1c12, 0x5a3a1e, 0x8a6a3a, 0x3a3a3e];
const SHOES = [0x111114, 0x3a2418, 0xd8d8dc, 0x7a1f26];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const materials = new Map();
function mat(color, roughness = 0.82) {
  const key = `${color}-${roughness}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
  return materials.get(key);
}

let geo = null;
function G() {
  if (geo) return geo;
  geo = {
    thigh: new THREE.CapsuleGeometry(0.105, 0.27, 4, 10),
    shin: new THREE.CapsuleGeometry(0.083, 0.3, 4, 10),
    shoe: new THREE.BoxGeometry(0.17, 0.11, 0.3),
    hips: new THREE.CapsuleGeometry(0.15, 0.08, 4, 12).scale(1.3, 1, 0.85),
    belt: new THREE.CylinderGeometry(0.19, 0.19, 0.07, 16).scale(1.12, 1, 0.78),
    torso: new THREE.CapsuleGeometry(0.2, 0.24, 6, 16).scale(1.22, 1, 0.72),
    collar: new THREE.TorusGeometry(0.085, 0.022, 6, 16).rotateX(Math.PI / 2),
    neck: new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10),
    shoulder: new THREE.SphereGeometry(0.095, 10, 8),
    upperArm: new THREE.CapsuleGeometry(0.072, 0.18, 4, 8),
    foreArm: new THREE.CapsuleGeometry(0.058, 0.18, 4, 8),
    hand: new THREE.SphereGeometry(0.062, 10, 8).scale(0.85, 1.2, 1),
    head: new THREE.SphereGeometry(0.165, 20, 16).scale(0.95, 1.12, 1),
    hair: new THREE.SphereGeometry(0.176, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.98, 1.12, 1.03),
    hairBack: new THREE.SphereGeometry(0.15, 14, 10).scale(1.05, 1.15, 0.65),
    eye: new THREE.SphereGeometry(0.02, 8, 6),
    brow: new THREE.BoxGeometry(0.06, 0.014, 0.02),
    nose: new THREE.ConeGeometry(0.025, 0.07, 8),
    mouth: new THREE.BoxGeometry(0.065, 0.014, 0.012),
    ear: new THREE.SphereGeometry(0.035, 8, 6).scale(0.5, 1, 0.8),
    cap: new THREE.CylinderGeometry(0.17, 0.18, 0.1, 16),
    brim: new THREE.BoxGeometry(0.24, 0.02, 0.12),
    badge: new THREE.BoxGeometry(0.07, 0.08, 0.02),
  };
  return geo;
}

function part(parent, geometry, material, x, y, z, shadow = false) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}

function joint(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

export function createHuman(opts = {}) {
  const g = new THREE.Group();
  const gm = G();
  const skin = mat(opts.skin ?? pick(SKIN), 0.7);
  const shirt = mat(opts.shirt ?? pick(SHIRTS));
  const pants = mat(opts.pants ?? pick(PANTS), 0.9);
  const hairMat = mat(pick(HAIR), 0.95);
  const shoes = mat(opts.isCop ? 0x111114 : pick(SHOES), 0.6);
  const dark = mat(0x17120f, 0.5);

  const leg = (x) => {
    const hip = joint(g, x, 0.9, 0);
    part(hip, gm.thigh, pants, 0, -0.21, 0, true);
    const knee = joint(hip, 0, -0.44, 0);
    part(knee, gm.shin, pants, 0, -0.2, 0, true);
    part(knee, gm.shoe, shoes, 0, -0.405, 0.05);
    return [hip, knee];
  };
  const arm = (x) => {
    const shoulder = joint(g, x, 1.45, 0);
    part(shoulder, gm.shoulder, shirt, 0, -0.01, 0);
    part(shoulder, gm.upperArm, shirt, 0, -0.14, 0, true);
    const elbow = joint(shoulder, 0, -0.29, 0);
    part(elbow, gm.foreArm, opts.isCop || Math.random() > 0.5 ? shirt : skin, 0, -0.13, 0);
    part(elbow, gm.hand, skin, 0, -0.3, 0);
    return [shoulder, elbow];
  };

  const [legL, kneeL] = leg(-0.12);
  const [legR, kneeR] = leg(0.12);
  const [armL, elbowL] = arm(-0.31);
  const [armR, elbowR] = arm(0.31);

  part(g, gm.hips, pants, 0, 0.93, 0);
  part(g, gm.belt, dark, 0, 0.99, 0);
  part(g, gm.torso, shirt, 0, 1.23, 0, true);
  part(g, gm.collar, shirt, 0, 1.51, 0);
  part(g, gm.neck, skin, 0, 1.54, 0);

  const head = joint(g, 0, 1.71, 0);
  part(head, gm.head, skin, 0, 0, 0, true);
  [-0.058, 0.058].forEach((x) => {
    part(head, gm.eye, dark, x, 0.015, 0.15);
    part(head, gm.brow, hairMat, x, 0.058, 0.152);
  });
  part(head, gm.nose, skin, 0, -0.025, 0.17).rotation.x = Math.PI / 2.6;
  part(head, gm.mouth, mat(0x6a2f2c), 0, -0.085, 0.147);
  [-0.155, 0.155].forEach((x) => part(head, gm.ear, skin, x, 0, 0));
  part(head, gm.hair, hairMat, 0, 0.022, -0.012).rotation.x = -0.28;
  if (!opts.isCop && Math.random() > 0.65) part(head, gm.hairBack, hairMat, 0, -0.04, -0.09);

  if (opts.isCop) {
    const capMat = mat(0x18233f, 0.6);
    part(head, gm.cap, capMat, 0, 0.17, 0);
    part(head, gm.brim, capMat, 0, 0.125, 0.18);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffcf5a, emissive: 0xffb020, emissiveIntensity: 0.7 });
    part(g, gm.badge, gold, 0.11, 1.34, 0.145);
  }

  g.userData = { legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, head, aiming: false };
  animateHuman(g, 0, 0);
  return g;
}

export function createGunHolder() {
  const holder = new THREE.Group();
  holder.position.set(0.31, 1.34, 0.6);
  return holder;
}

export function armHuman(mesh) {
  const holder = createGunHolder();
  holder.add(createWeaponMesh("pistol"));
  mesh.add(holder);
  mesh.userData.aiming = true;
  animateHuman(mesh, 0, 0);
}

export function animateHuman(mesh, phase, moving) {
  const u = mesh.userData;
  if (!u || !u.legL) return;
  const amount = Number(moving) || 0;
  const swing = Math.sin(phase) * 0.62 * amount;
  u.legL.rotation.x = swing;
  u.legR.rotation.x = -swing;
  u.kneeL.rotation.x = Math.max(0, -Math.cos(phase)) * 0.95 * amount;
  u.kneeR.rotation.x = Math.max(0, Math.cos(phase)) * 0.95 * amount;
  u.armL.rotation.x = -swing * 0.8;
  u.armR.rotation.x = u.aiming ? -1.35 : u.knife ? -0.35 + swing * 0.3 : swing * 0.8;
  u.armR.rotation.z = u.knife ? 0.22 : 0;
  u.elbowL.rotation.x = -0.18 - 0.35 * amount;
  u.elbowR.rotation.x = u.aiming ? 0 : u.knife ? -1.1 : -0.18 - 0.35 * amount;
  u.head.position.y = 1.71 + Math.abs(Math.sin(phase)) * 0.02 * amount;
}