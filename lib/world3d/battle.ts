// The Ember Trials arena (client only): a small voxel stage under the Realm Gate where the player's pixel hero
// fights a monster: the painted monster art, cut out and pixelized (public/monsters), standing like a paper cut-out. The fight's rules live in lib/trials.ts; this only shows what happened: lunges, hits,
// flashes, guards and falls. Same orthographic, cut-away look as the walkable world.
import * as THREE from "three";
import { meshVoxelGrid } from "../voxel/VoxelMesher";
import { createSpriteStackHandleFromBuffers, type SpriteStackHandle } from "../voxel/VoxelMaterial";
import { VoxelBuilder } from "../voxel/VoxelBuilder";
import * as P from "./props";
import { StandeeActor } from "./engine";

const YAW = 0.3, PITCH = 0.36;
const HERO_AT = new THREE.Vector3(2.15, 0.07, 0.55);
const FOE_AT = new THREE.Vector3(-1.95, 0.07, -0.15);
const VPU = 16;

type Tween = { t0: number; dur: number; step: (k: number) => void; done?: () => void };
export type StageEvent =
  | { type: "heroStrike"; crit?: boolean } // the hero lunges and the foe takes the hit
  | { type: "foeStrike" } // the foe lunges and the hero takes the hit
  | { type: "guard" } // a golden ward around the hero
  | { type: "heal" } // green sparks rise around the hero
  | { type: "foeDown" } // the foe bursts into sparks and sinks
  | { type: "heroDown" };

/** The arena floor: worn stone flags in a rough oval, a low back wall of blocks, scorch marks. */
function arenaFloor() {
  const W = 9 * VPU, D = Math.round(5.6 * VPU), H = Math.round(1.6 * VPU);
  const g = new VoxelBuilder(W, H, D);
  const cx = W / 2, cz = D / 2;
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const inside = Math.pow((x - cx) / (W / 2), 2) + Math.pow((z - cz) / (D / 2), 2) <= 1;
    if (!inside) continue;
    const seam = x % 10 === 0 || (z + (Math.floor(x / 10) % 2) * 5) % 10 === 0;
    const k = ((Math.floor(x / 10) * 7 + Math.floor(z / 10) * 13) % 5);
    const ring = Math.pow((x - cx) / (W / 2), 2) + Math.pow((z - cz) / (D / 2), 2) > 0.82;
    g.set(x, 0, z, seam ? 0xa89c8a : ring ? [0xb3a690, 0xa59882][k % 2] : [0xd8cfc0, 0xcabfae, 0xe0d9cf, 0xc9c0b3, 0xd2c7b4][k]);
    if (!seam && (x * 31 + z * 17) % 97 === 0) g.set(x, 0, z, 0x8f8574); // scorch
  }
  // low back wall of blocks behind the fighters
  for (let x = 6; x < W - 6; x++) {
    const z0 = Math.round(cz - (D / 2) * Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / (W / 2), 2)))) + 1;
    const h = 6 + ((Math.floor(x / 8) * 5) % 4);
    for (let y = 1; y < h; y++) for (let z = z0; z < z0 + 3; z++) g.set(x, y, z, (x % 8 === 0 || y % 4 === 0) ? 0x9c9385 : y > h - 2 ? 0xe0d9cf : 0xc9c0b3);
  }
  return g;
}

export class BattleStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private handles: SpriteStackHandle[] = [];
  private hero: StandeeActor | null = null;
  private foe: THREE.Group | null = null;
  private foeKey = "";
  private foeMat: THREE.MeshBasicMaterial | null = null;
  private loader = new THREE.TextureLoader();
  private tweens: Tween[] = [];
  private flash: THREE.PointLight;
  private bits: { pts: THREE.Points; vel: Float32Array; life: number } | null = null;
  private ward: THREE.Mesh;
  private raf = 0;
  private clock = new THREE.Clock();
  private half = { hw: 4, hh: 3 };

  constructor(private el: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.domElement.style.cssText = "width:100%;height:100%;display:block;image-rendering:pixelated";
    el.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xfff6e8, 0xb89a7a, 1.6));
    this.scene.add(new THREE.AmbientLight(0xfff4e6, 0.45));
    const sun = new THREE.DirectionalLight(0xfff0d6, 1.9);
    sun.position.set(4, 10, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
    this.scene.add(sun);
    this.flash = new THREE.PointLight(0xffffff, 0, 5, 1.5);
    this.scene.add(this.flash);

    // the stage: floor, the Realm Gate behind, two braziers, banners
    this.place(arenaFloor(), 0, 0, 0);
    this.place(P.portalGate(), 0, 0.1, -2.35);
    for (const x of [-3.6, 3.6]) { this.place(P.barrel(), x, 0.07, -1.6); this.place(P.candle(), x, 0.98, -1.6); }
    this.place(P.banner(), -3.05, 0.6, -2.3);
    this.place(P.banner(0x7d9c6c, 0x5f7d52), 3.05, 0.6, -2.3);
    for (const x of [-3.6, 3.6]) { const l = new THREE.PointLight(0xffa64d, 3, 4, 1.6); l.position.set(x, 1.4, -1.4); this.scene.add(l); }

    const wardGeo = new THREE.TorusGeometry(0.75, 0.04, 6, 40);
    this.ward = new THREE.Mesh(wardGeo, new THREE.MeshBasicMaterial({ color: 0xf2d27a, transparent: true, opacity: 0 }));
    this.ward.rotation.x = -Math.PI / 2;
    this.ward.position.copy(HERO_AT).add(new THREE.Vector3(0, 0.1, 0));
    this.scene.add(this.ward);

    window.addEventListener("resize", this.resize);
    this.resize();
    this.loop();
    (window as unknown as { __battle?: BattleStage }).__battle = this; // for checks in background tabs
  }

  private place(grid: VoxelBuilder, x: number, y: number, z: number) {
    const { stdBuf, emiBuf, worldHeight } = meshVoxelGrid(grid);
    const h = createSpriteStackHandleFromBuffers(stdBuf, emiBuf, worldHeight);
    h.group.scale.setScalar(P.MODEL_SCALE);
    h.group.position.set(x, y, z);
    h.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    h.setEmissiveStrength(1.2);
    this.scene.add(h.group);
    this.handles.push(h);
    return h;
  }

  /** Show the player's own standee (their mirror colours). */
  setHero(canvas: HTMLCanvasElement | null) {
    if (this.hero) { this.scene.remove(this.hero.mesh); this.hero.dispose(); this.hero = null; }
    if (!canvas) return;
    this.hero = new StandeeActor(canvas, 2.1);
    this.hero.mesh.position.copy(HERO_AT);
    this.hero.mesh.rotation.y = YAW; // face the camera like a cut-out on the stage
    this.scene.add(this.hero.mesh);
  }

  /** Bring in a foe: its pixel cut-out rises from the floor on a soft shadow. */
  setFoe(kind: string) {
    if (kind === this.foeKey && this.foe) return;
    this.foeKey = kind;
    if (this.foe) { this.disposeFoe(this.foe); this.foe = null; }
    const holder = new THREE.Group();
    holder.position.copy(FOE_AT);
    holder.scale.setScalar(0.01);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ color: 0x3a2618, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1.3, 0.55, 1); shadow.position.y = 0.02;
    holder.add(shadow);
    this.scene.add(holder);
    this.foe = holder;
    const show = (tex: THREE.Texture) => {
      if (this.foe !== holder) { tex.dispose(); return; }
      tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      const img = tex.image as { width: number; height: number };
      const H = kind === "dragon" ? 3.4 : kind === "slime" || kind === "mandrake" ? 2.3 : 2.8;
      const W = (H * img.width) / img.height;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
      card.position.y = H / 2 - 0.05;
      card.rotation.y = YAW; // face the camera, like the hero
      holder.add(card);
      this.foeMat = mat;
    };
    this.loader.load(`/monsters/${kind}.png`, show, undefined, () => this.loader.load("/monsters/shade.png", show));
    this.tween(0.45, (k) => { const s = 0.01 + 0.99 * (1 - Math.pow(1 - k, 3)); holder.scale.setScalar(s); });
  }

  private disposeFoe(g: THREE.Group) {
    this.scene.remove(g);
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.dispose(); } });
    this.foeMat = null;
  }

  /** Animate one thing that happened in the fight. */
  play(e: StageEvent) {
    const hero = this.hero?.mesh, foe = this.foe;
    if (e.type === "heroStrike" && hero) {
      this.lunge(hero, HERO_AT, -2.85, () => this.hit(foe, e.crit ? 0xffd36b : 0xffffff, e.crit ? 1.6 : 1));
      if (this.hero) { this.hero.running = true; setTimeout(() => this.hero && (this.hero.running = false), 420); }
    }
    if (e.type === "foeStrike" && foe) this.lunge(foe, FOE_AT, 2.5, () => this.hit(hero ?? null, 0xff5a4a, 1, true));
    if (e.type === "guard") this.tween(0.9, (k) => { (this.ward.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.9; this.ward.scale.setScalar(0.8 + k * 0.5); });
    if (e.type === "heal") this.sparks(HERO_AT, 0x9cc46a, 1);
    if (e.type === "foeDown" && foe) {
      this.sparks(FOE_AT, 0xd9a43a, 2);
      this.tween(0.6, (k) => { foe.scale.setScalar(Math.max(0.01, 1 - k)); foe.position.y = FOE_AT.y - k * 0.4; });
    }
    if (e.type === "heroDown" && hero) this.tween(0.6, (k) => { hero.rotation.z = k * 1.3; hero.position.y = HERO_AT.y - k * 0.1; });
  }

  /** Where a fighter's head is on screen (for damage numbers). */
  screenOf(who: "hero" | "foe"): { x: number; y: number } {
    const p = (who === "hero" ? HERO_AT : FOE_AT).clone().add(new THREE.Vector3(0, who === "hero" ? 2.2 : 2.7, 0));
    p.project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height };
  }

  private lunge(obj: THREE.Object3D, home: THREE.Vector3, dx: number, onHit: () => void) {
    let hitDone = false;
    this.tween(0.42, (k) => {
      const out = k < 0.45 ? k / 0.45 : 1 - (k - 0.45) / 0.55;
      obj.position.x = home.x + dx * Math.sin((out * Math.PI) / 2);
      obj.position.y = home.y + Math.sin(out * Math.PI) * 0.18;
      if (!hitDone && k >= 0.45) { hitDone = true; onHit(); }
    }, () => obj.position.copy(home));
  }

  private hit(target: THREE.Object3D | null, color: number, power: number, isHero = false) {
    if (!target) return;
    const home = isHero ? HERO_AT : FOE_AT;
    this.flash.color.setHex(color);
    this.flash.position.copy(home).add(new THREE.Vector3(0, 1.1, 0.8));
    const heroMat = isHero && this.hero ? ((this.hero.mesh.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial) : null;
    const foeMat = !isHero ? this.foeMat : null; // the foe blinks white-hot (gold on a crit)
    const tint = new THREE.Color(color === 0xffffff ? 0xfff0d0 : color);
    this.tween(0.32, (k) => {
      this.flash.intensity = (1 - k) * 14 * power;
      target.position.x = home.x + Math.sin(k * 40) * 0.08 * (1 - k) * power;
      if (!isHero) target.scale.set(1 + (1 - k) * 0.12 * power, 1 - (1 - k) * 0.1 * power, 1 + (1 - k) * 0.12 * power);
      if (heroMat) heroMat.color.setRGB(1, 1 - (1 - k) * 0.6, 1 - (1 - k) * 0.6);
      if (foeMat) foeMat.color.setRGB(1, 1, 1).lerp(tint, k < 0.5 ? 1 : 0).multiplyScalar(k < 0.5 ? 1.8 : 1);
    }, () => { target.position.x = home.x; if (!isHero) target.scale.setScalar(1); if (heroMat) heroMat.color.setRGB(1, 1, 1); if (foeMat) foeMat.color.setRGB(1, 1, 1); this.flash.intensity = 0; });
    if (!isHero) this.sparks(home, color === 0xffffff ? 0xffe2a0 : color, 0.6);
  }

  private sparks(at: THREE.Vector3, color: number, amount: number) {
    if (this.bits) { this.scene.remove(this.bits.pts); this.bits.pts.geometry.dispose(); (this.bits.pts.material as THREE.Material).dispose(); }
    const n = Math.round(60 * amount);
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([at.x + (Math.random() - 0.5) * 0.6, at.y + 0.4 + Math.random() * 1.4, at.z + (Math.random() - 0.5) * 0.6], i * 3);
      vel.set([(Math.random() - 0.5) * 2.4, 1 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.09, transparent: true, opacity: 1, depthWrite: false }));
    this.scene.add(pts);
    this.bits = { pts, vel, life: 0 };
  }

  private tween(dur: number, step: (k: number) => void, done?: () => void) {
    this.tweens.push({ t0: this.clock.elapsedTime, dur, step, done });
  }

  /** Advance animations by hand (used by tests in background tabs, where frames do not run). */
  tick(dt: number) {
    const t = this.clock.elapsedTime;
    this.tweens = this.tweens.filter((tw) => {
      const k = Math.min(1, (t - tw.t0) / tw.dur);
      tw.step(k);
      if (k >= 1) { tw.done?.(); return false; }
      return true;
    });
    this.hero?.update(t);
    if (this.foe && this.tweens.length === 0) this.foe.position.y = FOE_AT.y + Math.sin(t * 2.4) * 0.03; // the foe breathes
    if (this.bits) {
      const p = this.bits.pts.geometry.attributes.position as THREE.BufferAttribute;
      this.bits.life += dt;
      for (let i = 0; i < p.count; i++) {
        this.bits.vel[i * 3 + 1] -= 4.5 * dt;
        p.setXYZ(i, p.getX(i) + this.bits.vel[i * 3] * dt, Math.max(0.08, p.getY(i) + this.bits.vel[i * 3 + 1] * dt), p.getZ(i) + this.bits.vel[i * 3 + 2] * dt);
      }
      p.needsUpdate = true;
      (this.bits.pts.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - this.bits.life / 1.1);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.tick(Math.min(0.05, this.clock.getDelta()));
  };

  private resize = () => {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    // fit the whole stage (about 9 x 4.6 units on screen) with a little air; tall screens zoom to the fighters
    let hh = 2.55, hw = hh * aspect;
    if (hw < 4.7) { hw = 4.7; hh = hw / aspect; }
    if (aspect < 0.9) { hw = 3.3; hh = hw / aspect; }
    this.half = { hw, hh };
    const off = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
    const target = new THREE.Vector3(0, 1.05, 0);
    this.camera.position.copy(target).addScaledVector(off, 30);
    this.camera.lookAt(target);
    this.camera.left = -hw; this.camera.right = hw; this.camera.top = hh; this.camera.bottom = -hh;
    this.camera.updateProjectionMatrix();
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.handles.forEach((h) => h.dispose?.());
    this.hero?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
