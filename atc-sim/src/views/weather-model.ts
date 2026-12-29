import * as THREE from "three";
import type { World } from "../sim/world";
import { CloudModel } from "./clouds";
import type { LightPeriod } from "./lighting";
import { fogRange, skyAt, type Sky } from "./sky";

const DROPS = 1500, BOX = 90, HEIGHT = 60, FALL_MS = 26;

/** Haze in front of the sky and rain around the camera. */
export class WeatherModel {
  root = new THREE.Group();
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private rain: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private fogColor: THREE.Color;
  private clouds: CloudModel;
  private night: boolean;

  constructor(fogColor: number, period: LightPeriod, sun: THREE.Vector3) {
    const night = this.night = period === "night"; this.clouds = new CloudModel(period, sun);
    this.fogColor = new THREE.Color(fogColor);
    // Fog does not cover the background, so a dome hides the sky, most of all near the horizon.
    const canvas = document.createElement("canvas"); canvas.width = 1; canvas.height = 128;
    const g = canvas.getContext("2d")!, fade = g.createLinearGradient(0, 0, 0, 128);
    fade.addColorStop(0, "#777"); fade.addColorStop(.3, "#aaa"); fade.addColorStop(.47, "#fff"); fade.addColorStop(1, "#fff"); g.fillStyle = fade; g.fillRect(0, 0, 1, 128);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(30_000, 24, 24), new THREE.MeshBasicMaterial({ color: this.fogColor, alphaMap: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; this.dome.name = "haze";
    // Two boxes on top of each other, so the pattern can wrap without a jump.
    const points: number[] = [];
    for (let i = 0; i < DROPS; i++) {
      const x = (Math.random() - .5) * BOX, z = (Math.random() - .5) * BOX, y = Math.random() * HEIGHT, length = .7 + Math.random() * .9;
      for (const level of [0, HEIGHT]) points.push(x, y + level, z, x, y + level + length, z);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    this.rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: night ? 0x9fb4c6 : 0xe4edf0, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.rain.frustumCulled = false; this.rain.name = "rain"; this.rain.visible = false;
    this.root.add(this.dome, this.rain, this.clouds.root);
  }

  update(world: World, camera: THREE.PerspectiveCamera, fog: THREE.Fog): Sky & { overcast: number } {
    const sky = skyAt(world.level, world.time), height = camera.position.y, range = fogRange(sky.visibilityM, height);
    fog.near = range.near; fog.far = range.far;
    const overcast = this.clouds.update(world, camera, sky, fog);
    // Rain clouds are darker than mist.
    fog.color.copy(this.fogColor).multiplyScalar(1 - sky.rain * (this.night ? .1 : .22));
    this.dome.position.copy(camera.position); this.dome.material.color.copy(fog.color);
    this.dome.material.opacity = Math.min(1, Math.max(sky.murk * 1.25 + sky.rain * .35, overcast * .6)); this.dome.visible = this.dome.material.opacity > .01;
    // High above there is nothing but cloud tops.
    const visible = sky.rain * Math.min(1, Math.max(0, (1100 - height) / 400));
    this.rain.visible = visible > .02;
    if (this.rain.visible) {
      this.rain.material.opacity = visible * .32;
      this.rain.geometry.setDrawRange(0, Math.round(DROPS * (.35 + .65 * visible)) * 4);
      // Lines lean with the wind and stop in a pause because they follow the simulation clock.
      const lean = Math.min(.45, world.windKt * .5144 / FALL_MS), from = world.windDirDeg * Math.PI / 180;
      this.rain.position.set(camera.position.x, camera.position.y - HEIGHT / 2 - world.time * FALL_MS % HEIGHT, camera.position.z);
      this.rain.rotation.set(-Math.cos(from) * lean, 0, Math.sin(from) * lean);
    }
    return { ...sky, overcast };
  }

  dispose(): void { this.clouds.dispose(); }
}
