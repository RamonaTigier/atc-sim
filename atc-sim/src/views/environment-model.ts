import * as THREE from "three";
import { Windsock } from "./windsock";
import type { AirportDef } from "../sim/types";
import type { World } from "../sim/world";
import { inspectionVehiclePose } from "../sim/operations";

/** Small animated scene cues; their positions are derived from fixed simulation time. */
export class EnvironmentModel {
  readonly root = new THREE.Group();
  private readonly windsock: Windsock;
  private closure = new THREE.Group();
  private vehicle = new THREE.Group();
  private beacon: THREE.Mesh;

  constructor(airport?: AirportDef) {
    this.windsock = new Windsock(airport);
    const orange = new THREE.MeshStandardMaterial({ color: 0xf16c32, roughness: .85 });
    const yellow = new THREE.MeshBasicMaterial({ color: 0xffcb4e });
    for (const x of [-1120, 1120]) for (const angle of [-Math.PI / 4, Math.PI / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(20, .15, 2.5), yellow); bar.position.set(x, .45, 0); bar.rotation.y = angle; this.closure.add(bar);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.7, 2.5), orange); body.position.y = 1.2;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 2.3), new THREE.MeshStandardMaterial({ color: 0x314b58, roughness: .3 })); cab.position.set(1, 2.3, 0);
    const wheels = new THREE.InstancedMesh(new THREE.CylinderGeometry(.55, .55, .35, 10), new THREE.MeshStandardMaterial({ color: 0x202b30 }), 4);
    const wheel = new THREE.Object3D(); wheel.rotation.x = Math.PI / 2; let i = 0;
    for (const x of [-1.8, 1.8]) for (const z of [-1.25, 1.25]) { wheel.position.set(x, .55, z); wheel.updateMatrix(); wheels.setMatrixAt(i++, wheel.matrix); }
    this.beacon = new THREE.Mesh(new THREE.BoxGeometry(.7, .25, .6), yellow); this.beacon.position.set(.6, 3.1, 0);
    this.vehicle.add(body, cab, wheels, this.beacon);
    this.closure.visible = this.vehicle.visible = false;
    this.root.add(this.windsock.root, this.closure, this.vehicle);
  }

  update(world: World): void {
    this.windsock.update(world.windDirDeg, world.windKt, world.time);
    const inspection = world.operations.snapshot().find((event) => event.kind === "inspection" && event.stage === "active");
    this.closure.visible = this.vehicle.visible = !!inspection;
    if (inspection) {
      const pose = inspectionVehiclePose(inspection, world.time);
      this.vehicle.position.set(pose.x, .1, -pose.y);
      this.vehicle.rotation.y = pose.hdg === 270 ? Math.PI : 0;
      this.beacon.visible = Math.floor(world.time * 3) % 2 === 0;
    }
  }
}
