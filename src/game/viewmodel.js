import * as THREE from "three";
import { createWeaponMesh } from "./weapons";

// Arms and weapon seen in first person, attached to the camera.
export class ViewModel {
  constructor(camera) {
    this.group = new THREE.Group();
    this.group.visible = false;
    camera.add(this.group);
    this.kick = 0;
    this.skin = new THREE.MeshStandardMaterial({ color: 0xc98a63, roughness: 0.7 });
    this.sleeve = new THREE.MeshStandardMaterial({ color: 0x23262f, roughness: 0.85 });
  }

  hand(x, y, z) {
    const g = new THREE.Group();
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), this.skin);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 10), this.sleeve);
    arm.rotation.x = Math.PI / 2 - 0.35;
    arm.position.set(0, -0.08, 0.19);
    g.add(fist, arm);
    g.position.set(x, y, z);
    return g;
  }

  setWeapon(weapon) {
    this.melee = !!weapon.melee;
    this.group.clear();
    if (weapon.id === "fists") {
      this.group.add(this.hand(-0.22, -0.23, -0.5), this.hand(0.22, -0.23, -0.5));
      return;
    }
    const mesh = createWeaponMesh(weapon.id);
    if (weapon.id === "knife") {
      // Turned and tilted so the side of the blade is visible.
      mesh.rotation.set(-0.45, Math.PI + 0.45, 0, "YXZ");
      mesh.position.set(0.2, -0.18, -0.5);
      this.group.add(mesh, this.hand(0.2, -0.17, -0.49));
      return;
    }
    mesh.rotation.y = Math.PI;
    mesh.position.set(0.17, -0.15, -0.45);
    this.group.add(mesh, this.hand(0.17, -0.21, -0.45));
  }

  punch() {
    this.kick = 1;
  }

  update(dt) {
    this.kick = Math.max(0, this.kick - dt * 7);
    this.group.position.z = this.kick * (this.melee ? -0.2 : 0.07);
  }
}