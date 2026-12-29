import * as THREE from "three";

export const WEAPONS = [
  { id: "fists", name: "Punhos", melee: true, damage: 12, range: 2.3, rate: 0.34 },
  { id: "knife", name: "Faca", melee: true, damage: 60, range: 2.6, rate: 0.48 },
  { id: "pistol", name: "Pistola", damage: 34, rate: 0.26, mag: 12, reserve: 84, range: 90 },
  { id: "smg", name: "SMG", damage: 19, rate: 0.085, mag: 30, reserve: 150, range: 70, spread: 0.035 },
];

export function createWeaponMesh(id) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.7 });

  if (id === "knife") {
    const steel = new THREE.MeshStandardMaterial({ color: 0xe4e9f2, emissive: 0x4a505c, roughness: 0.22, metalness: 0.8 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.34), steel);
    blade.position.set(0, 0.02, 0.27);
    // four-sided cone, flattened to the blade's thickness
    const tipShape = new THREE.ConeGeometry(0.06, 0.13, 4).rotateY(Math.PI / 4).scale(0.21, 1, 1).rotateX(Math.PI / 2);
    const tip = new THREE.Mesh(tipShape, steel);
    tip.position.set(0, 0.02, 0.505);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.035), metal);
    guard.position.set(0, 0.02, 0.09);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.065, 0.17), dark);
    handle.position.set(0, 0.02, -0.01);
    g.add(blade, tip, guard, handle);
  } else if (id === "pistol") {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.3), metal);
    slide.position.set(0, 0.05, 0.15);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.1), dark);
    grip.position.set(0, -0.05, 0.02);
    g.add(slide, grip);
  } else if (id === "smg") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.46), metal);
    body.position.set(0, 0.04, 0.2);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.08), dark);
    mag.position.set(0, -0.09, 0.16);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.16), dark);
    stock.position.set(0, 0.03, -0.05);
    g.add(body, mag, stock);
  }
  return g;
}