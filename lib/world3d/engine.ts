// The walkable world (client only): two spaces built from voxel props, pixel sprites walking on them,
// an orthographic camera looking down at a cut-away corner like drago's dens and the Merry Shipmas world.
import * as THREE from "three";
import { meshVoxelGrid } from "../voxel/VoxelMesher";
import { createSpriteStackHandleFromBuffers, type SpriteStackHandle } from "../voxel/VoxelMaterial";
import type { VoxelBuilder } from "../voxel/VoxelBuilder";
import * as P from "./props";
import { GEAR } from "../engine";
import { KIND_ART, art, type PublicHero } from "../world";
import { ICONS, SLOT_ICON, type IconName } from "../icons";

/** The sample room shown before a hero has a profile link: a few trophies so the idea reads at a glance. */
const SAMPLE_HERO: PublicHero = { name: "Hero", look: "hero_m", level: 3, title: "Squire", slain: 9, streak: 3, trophies: { golem: 3, spirit: 2, hydra: 1, kraken: 1, elemental: 2 }, gear: ["golem", "spirit"] };
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";


type Particles = { pts: THREE.Points; vel: Float32Array; life: Float32Array; spawn: (i: number, p: Float32Array) => void; drift: (i: number, p: Float32Array, v: Float32Array, dt: number, t: number) => void };
type Wanderer = { a: Actor; target: [number, number] | null; wait: number };
export type HeroKind = "hero_m" | "hero_f";

export type SpaceId = "tavern" | "square" | "home" | "cellar";
export type Hotspot = { id: string; label: string; x: number; z: number; y: number; standX: number; standZ: number; w: number; h: number; d: number; marker?: boolean };
type Box = { x0: number; z0: number; x1: number; z1: number };
type SpaceDef = { bounds: Box; blockers: Box[]; hotspots: Hotspot[]; spawn: [number, number]; view: Box; fill: number; viewTop?: number; backdrop?: { src: string; mode: 0 | 1 } };

/** A painted backdrop behind the diorama that breathes: a slow zoom and drift, plus drifting clouds (mode 0)
 *  or floating lantern glow (mode 1). Drawn in clip space, behind everything, so the camera never moves it. */
const BACKDROP_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
const BACKDROP_FS = `
uniform sampler2D map; uniform float time; uniform float screenAspect; uniform float imgAspect; uniform int mode; uniform vec3 fill;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  // cover-fit the image, then breathe: a slow zoom and a gentle drift
  vec2 uv = vUv - 0.5;
  if (screenAspect > imgAspect) uv.y *= imgAspect / screenAspect; else uv.x *= screenAspect / imgAspect;
  float zoom = 1.06 + 0.03 * sin(time * 0.21);
  uv = uv / zoom + vec2(0.012 * sin(time * 0.13), 0.008 * cos(time * 0.17)) + 0.5;
  vec3 col = texture2D(map, uv).rgb;
  if (mode == 0) {
    // drifting cloud wisps in the sky, thinning toward the ground
    float c = fbm(vec2(uv.x * 3.0 - time * 0.012, uv.y * 5.0));
    float sky = smoothstep(0.35, 0.95, vUv.y);
    col = mix(col, vec3(1.0, 0.99, 0.96), smoothstep(0.55, 0.85, c) * 0.35 * sky);
  } else {
    // lantern light that swells and fades, and slow motes
    float glow = fbm(uv * 4.0 + vec2(time * 0.03, -time * 0.02));
    col *= 0.96 + 0.08 * glow;
    float m = step(0.995, hash(floor((uv + vec2(0.0, time * 0.004)) * 220.0)));
    col += vec3(1.0, 0.9, 0.7) * m * 0.25;
  }
  // soft vignette into the page colour so the diorama sits inside the picture
  float v = smoothstep(0.95, 0.35, length(vUv - 0.5) * 1.15);
  col = mix(fill, col, 0.35 + 0.65 * v);
  gl_FragColor = vec4(col, 1.0);
}`;

export type WorldEvents = {
  onHover: (label: string | null, x: number, y: number) => void;
  onInteract: (id: string) => void;
};

const PX = 1 / 48; // world units per sheet pixel: a 96px chibi stands 2 units tall
const SFW = 128, SFH = 104; // world units per sprite pixel: hero about 1.8 units tall
const SPEED = 2.6;
const YAW = 0.66;
const PITCH = 0.62;

export type Dir5 = "F" | "FS" | "S" | "BS" | "B";
type SheetJson = { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>; meta: { size: { w: number; h: number }; frameTags: { name: string; from: number; to: number }[] } };
type LoadedSheet = { tex: THREE.Texture; rects: { x: number; y: number; w: number; h: number }[]; tags: Map<string, [number, number]>; W: number; H: number };
const sheetCache = new Map<string, Promise<LoadedSheet>>();
/** A drago-style chibi sheet (128x104 frames, Idle_/Run_ clips per facing), built by scripts/build_sprite_sheet.mjs. */
function loadSheet(name: string): Promise<LoadedSheet> {
  let p = sheetCache.get(name);
  if (!p) {
    p = Promise.all([
      fetch(`/sprites/${name}.json`).then((r) => r.json() as Promise<SheetJson>),
      new THREE.TextureLoader().loadAsync(`/sprites/${name}.png`),
    ]).then(([j, tex]) => {
      tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
      const rects = Object.values(j.frames).map((f) => f.frame);
      const tags = new Map<string, [number, number]>(j.meta.frameTags.map((t) => [t.name, [t.from, t.to]]));
      return { tex, rects, tags, W: j.meta.size.w, H: j.meta.size.h };
    });
    sheetCache.set(name, p);
  }
  return p;
}

class Actor {
  mesh: THREE.Mesh;
  private tex: THREE.Texture | null = null;
  private data: LoadedSheet | null = null;
  private seed = Math.random() * 4;
  dir: Dir5 = "F";
  flip = false;
  running = false;
  constructor(name: string, scale = PX) {
    const geo = new THREE.PlaneGeometry(SFW * scale, SFH * scale);
    geo.translate(0, (SFH * scale) / 2 - 2 * scale, 0); // the sheet's ground row sits 2px above the frame bottom
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    loadSheet(name).then((d) => {
      this.data = d;
      this.tex = d.tex.clone();
      this.tex.needsUpdate = true;
      mat.map = this.tex;
      mat.needsUpdate = true;
      this.mesh.visible = true;
    });
  }
  update(t: number) {
    const d = this.data, tex = this.tex;
    if (!d || !tex) return;
    const want = `${this.running ? "Run" : "Idle"}_${this.dir}`;
    const [a, b] = d.tags.get(want) ?? d.tags.get(`Idle_${this.dir}`) ?? d.tags.get("Idle_F") ?? [0, 0];
    const n = b - a + 1;
    const i = a + (this.running ? Math.floor(t * 10) % n : Math.floor((t + this.seed) / 1.3) % n);
    const r = d.rects[i];
    tex.repeat.set((this.flip ? -r.w : r.w) / d.W, r.h / d.H);
    tex.offset.set((r.x + (this.flip ? r.w : 0)) / d.W, 1 - (r.y + r.h) / d.H);
  }
  dispose() { this.tex?.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.geometry.dispose(); }
}

/** What the world needs from anything that walks: a sheet-driven Actor or the player's own standee. */
type Walker = { mesh: THREE.Object3D; dir: Dir5; flip: boolean; running: boolean; update(t: number): void; dispose(): void };

/**
 * The hero as the player made them in the mirror: their palette-recoloured pixel standee on a billboard, about as
 * tall as the chibi sheets. One front view, so walking is drawn in code: the legs (the bottom fifth of the figure)
 * are split down the middle and lifted in turn, with a one-pixel body bob, so the feet step on the ground instead
 * of the whole figure hopping.
 */
export class StandeeActor implements Walker {
  mesh = new THREE.Group();
  private body: THREE.Mesh;
  private frames: THREE.CanvasTexture[];
  private shown = -1;
  dir: Dir5 = "F";
  flip = false;
  running = false;
  constructor(canvas: HTMLCanvasElement, height = 1.95) {
    // frames: 0 stand, 1 left foot up, 2 passing (body up a pixel), 3 right foot up
    this.frames = [0, 1, 2, 3].map((f) => {
      const tex = new THREE.CanvasTexture(stepFrame(canvas, f));
      tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
    const w = height * (canvas.width / canvas.height);
    const geo = new THREE.PlaneGeometry(w, height);
    geo.translate(0, height / 2, 0);
    this.body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.frames[0], transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.body.renderOrder = 2;
    this.mesh.add(this.body);
  }
  update(t: number) {
    // walk cycle at 8 steps a second: left up, passing, right up, passing
    const f = this.running ? [1, 2, 3, 2][Math.floor(t * 8) % 4] : 0;
    if (f !== this.shown) { (this.body.material as THREE.MeshBasicMaterial).map = this.frames[f]; (this.body.material as THREE.MeshBasicMaterial).needsUpdate = true; this.shown = f; }
    const breathe = this.running ? 0 : Math.sin(t * 2.2) * 0.008;
    this.body.scale.set(this.flip ? -1 : 1, 1 + breathe, 1);
  }
  dispose() { this.frames.forEach((x) => x.dispose()); (this.body.material as THREE.Material).dispose(); this.body.geometry.dispose(); }
}

/** One frame of a standee's walk, drawn from the still: legs split at the middle column, one lifted, body bobbing. */
function stepFrame(src: HTMLCanvasElement, f: number): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  if (f === 0) { g.drawImage(src, 0, 0); return c; }
  const y0 = Math.round(h * 0.72); // where the legs begin (trousers and boots)
  const lift = Math.max(4, Math.round(h * 0.04)); // enough to read at world scale
  const mid = Math.round(w / 2);
  const bob = f === 2 ? -1 : 1; // the body sinks a pixel on the stepping frames, rises on the passing one
  // legs first, then the body over them, so the hip seam stays covered
  if (f === 2) g.drawImage(src, 0, y0, w, h - y0, 0, y0, w, h - y0);
  else {
    const upLeft = f === 1;
    g.drawImage(src, 0, y0, mid, h - y0, 0, y0 - (upLeft ? lift : 0), mid, h - y0);
    g.drawImage(src, mid, y0, w - mid, h - y0, mid, y0 - (upLeft ? 0 : lift), w - mid, h - y0);
  }
  // the body leans a pixel toward the planted foot
  const sway = f === 1 ? 1 : f === 3 ? -1 : 0;
  g.drawImage(src, 0, 0, w, y0 + 1, sway, bob, w, y0 + 1);
  return c;
}

/** Facing among the five drawn views, from a move direction in camera space (sr: screen-right, sf: toward camera). */
function facing(sr: number, sf: number): { dir: Dir5; flip: boolean } {
  const a = Math.abs(Math.atan2(sr, sf)) * (180 / Math.PI); // 0 = toward camera, 180 = away
  const dir: Dir5 = a < 22.5 ? "F" : a < 67.5 ? "FS" : a < 112.5 ? "S" : a < 157.5 ? "BS" : "B";
  return { dir, flip: sr < 0 && dir !== "F" && dir !== "B" };
}

function shadowBlob(r: number) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x3b2a22, transparent: true, opacity: 0.22, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.075;
  return m;
}

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private root = new THREE.Group();
  private handles: SpriteStackHandle[] = [];
  private actors: Walker[] = [];
  private hero!: Walker;
  private heroCanvas: HTMLCanvasElement | null = null;
  private pet: Actor | null = null; // the hearthling of a Hearthkeeper Pass, trotting after the hero
  private petOn = false;
  private heroShadow!: THREE.Mesh;
  private npcs: { a: Actor; t: number; rate: number; poses: number[] }[] = [];
  private hits: { mesh: THREE.Mesh; spot: Hotspot }[] = [];
  private markers: THREE.Mesh[] = [];
  private guideId: string | null = null;
  private guideRing: THREE.Mesh | null = null;
  private zoomT = -1;
  private def!: SpaceDef;
  private path: [number, number][] = [];
  private pending: string | null = null;
  private fireLight: THREE.PointLight | null = null;
  private raf = 0;
  private clock = new THREE.Clock();
  private ray = new THREE.Raycaster();
  private hovered: Hotspot | null = null;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private parts: Particles[] = [];
  private wanderers: Wanderer[] = [];
  private flameGroup: THREE.Group | null = null;
  private backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  private follow = false;
  private half = { hw: 1, hh: 1 };
  private camAt = new THREE.Vector3();
  space: SpaceId = "tavern";
  heroKind: HeroKind = "hero_m";
  paused = false;

  constructor(private el: HTMLElement, private ev: WorldEvents) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    // No global tone curve: it would grey the parchment backdrop once bloom runs; lights set the exposure instead.
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.cssText = "width:100%;height:100%;display:block;image-rendering:pixelated;touch-action:none";
    el.appendChild(this.renderer.domElement);
    this.scene.add(this.root);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.5, 0.86);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.renderer.domElement.addEventListener("pointerdown", this.onDown);
    this.renderer.domElement.addEventListener("pointermove", this.onMove);
    window.addEventListener("resize", this.resize);
    this.go("tavern");
    this.loop();
    (window as unknown as { __world?: World }).__world = this;
  }

  // ---------- spaces ----------

  go(space: SpaceId, from?: string) {
    this.space = space;
    this.clear();
    this.def = space === "tavern" ? this.buildTavern() : space === "home" ? this.buildHome() : space === "cellar" ? this.buildCellar() : this.buildSquare();
    this.scene.background = new THREE.Color(this.def.fill);
    this.setBackdrop(this.def.backdrop, this.def.fill);
    this.hero = this.makeHero();
    this.pet = this.petOn ? this.addActor("chr_dragon", PX * 0.42) : null;
    this.heroShadow = shadowBlob(0.42);
    this.root.add(this.heroShadow);
    let [sx, sz] = this.def.spawn;
    if (from === "door" && space === "square") [sx, sz] = [0, -2.4];
    if (from === "door" && space === "tavern") [sx, sz] = [-0.95, 4.9]; // just inside the entryway
    if (from === "stairs" && space === "tavern") [sx, sz] = [-3.4, -1.25];
    if (from === "stairs" && space === "home") [sx, sz] = [1.9, -2.0];
    if (from === "trapdoor" && space === "tavern") [sx, sz] = [7.0, -1.5]; // up through the kitchen floor
    if (from === "trapdoor" && space === "cellar") [sx, sz] = [-2.6, -1.9]; // at the foot of the ladder
    this.hero.mesh.position.set(sx, 0.07, sz);
    this.pet?.mesh.position.set(sx - 0.7, 0.07, sz + 0.3);
    this.path = [];
    this.pending = null;
    this.resize();
    this.setGuide(this.guideId);
  }

  private setBackdrop(b: SpaceDef["backdrop"], fill: number) {
    if (!b) { if (this.backdrop) this.backdrop.visible = false; return; }
    if (!this.backdrop) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: BACKDROP_VS, fragmentShader: BACKDROP_FS, depthTest: false, depthWrite: false,
        uniforms: { map: { value: null }, time: { value: 0 }, screenAspect: { value: 1 }, imgAspect: { value: 16 / 9 }, mode: { value: 0 }, fill: { value: new THREE.Color() } },
      });
      this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      this.backdrop.frustumCulled = false;
      this.backdrop.renderOrder = -10;
      this.scene.add(this.backdrop);
    }
    const u = this.backdrop.material.uniforms;
    u.mode.value = b.mode;
    (u.fill.value as THREE.Color).set(fill);
    this.backdrop.visible = false;
    new THREE.TextureLoader().loadAsync(b.src).then((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const old = u.map.value as THREE.Texture | null;
      u.map.value = tex;
      u.imgAspect.value = tex.image.width / tex.image.height;
      old?.dispose();
      if (this.backdrop) this.backdrop.visible = true;
    });
  }

  // ---------- guide (onboarding) ----------

  /** Point at one thing: a bobbing gold gem over it and a pulsing ring on the floor where you stand to use it. */
  setGuide(id: string | null) {
    this.guideId = id;
    for (const m of this.markers) { this.root.remove(m); m.geometry.dispose(); }
    this.markers = [];
    if (this.guideRing) { this.root.remove(this.guideRing); this.guideRing.geometry.dispose(); this.guideRing = null; }
    const s = id ? this.def.hotspots.find((h) => h.id === id) : undefined;
    if (!s) return;
    const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: 0xffb020, depthTest: false }));
    mk.renderOrder = 5;
    mk.position.set(s.x, s.y + s.h + 0.55, s.z);
    mk.userData.base = mk.position.y;
    this.root.add(mk);
    this.markers.push(mk);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 32), new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.standX, 0.08, s.standZ);
    this.root.add(ring);
    this.guideRing = ring;
  }

  /** Switch between the hero and the heroine, keeping position. */
  setHero(kind: HeroKind) {
    if (kind === this.heroKind) return;
    this.heroKind = kind;
    if (!this.heroCanvas) this.swapHero();
  }

  /** Show the hero's hearthling (Hearthkeeper Pass) following them. */
  setPet(on: boolean) {
    if (on === this.petOn) return;
    this.petOn = on;
    if (on && !this.pet) { this.pet = this.addActor("chr_dragon", PX * 0.42); this.pet.mesh.position.copy(this.hero.mesh.position).add(new THREE.Vector3(-0.7, 0, 0.3)); }
    if (!on && this.pet) { this.root.remove(this.pet.mesh); this.pet.dispose(); this.actors = this.actors.filter((a) => a !== this.pet); this.pet = null; }
  }

  /** Walk as the hero made in the mirror (their recoloured standee); null goes back to the sheet sprites. */
  setHeroCanvas(canvas: HTMLCanvasElement | null) {
    this.heroCanvas = canvas;
    this.swapHero();
  }

  private makeHero(): Walker {
    if (!this.heroCanvas) return this.addActor(`chr_${this.heroKind}`);
    const a = new StandeeActor(this.heroCanvas);
    this.root.add(a.mesh);
    this.actors.push(a);
    return a;
  }

  private swapHero() {
    if (!this.hero) return;
    const pos = this.hero.mesh.position.clone();
    this.root.remove(this.hero.mesh);
    this.hero.dispose();
    this.actors = this.actors.filter((a) => a !== this.hero);
    this.hero = this.makeHero();
    this.hero.mesh.position.copy(pos);
  }

  /** Walk to a hotspot and use it, as if it had been clicked. */
  walkToSpot(id: string) {
    const s = this.def.hotspots.find((h) => h.id === id);
    if (s) this.walkTo(s.standX, s.standZ, s.id);
  }

  has(id: string) { return this.def.hotspots.some((h) => h.id === id); }

  /** Where a hotspot's top is on screen (for speech bubbles). */
  screenOf(id: string): { x: number; y: number } | null {
    const s = this.def.hotspots.find((h) => h.id === id);
    return s ? this.toScreen(s.x, s.y + s.h + 0.15, s.z) : null;
  }

  /** The first-visit camera: start wide and settle in. */
  intro() { this.zoomT = 0; }

  private clear() {
    this.handles.forEach((h) => h.dispose());
    this.actors.forEach((a) => a.dispose());
    this.handles = [];
    this.actors = [];
    this.npcs = [];
    this.hits = [];
    this.markers = [];
    this.fireLight = null;
    this.parts.forEach((p) => { p.pts.geometry.dispose(); (p.pts.material as THREE.Material).dispose(); });
    this.parts = [];
    this.wanderers = [];
    this.flameGroup = null;
    this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
  }

  private place(grid: VoxelBuilder, x: number, y: number, z: number, rotY = 0) {
    const { stdBuf, emiBuf, worldHeight } = meshVoxelGrid(grid);
    const h = createSpriteStackHandleFromBuffers(stdBuf, emiBuf, worldHeight);
    h.group.scale.setScalar(P.MODEL_SCALE);
    h.group.position.set(x, y, z);
    h.group.rotation.y = rotY;
    h.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    h.setEmissiveStrength(1.1);
    this.root.add(h.group);
    this.handles.push(h);
  }

  private addActor(name: string, scale = PX) {
    const a = new Actor(name, scale);
    this.root.add(a.mesh);
    this.actors.push(a);
    return a;
  }

  private npc(name: string, x: number, z: number, poses: number[], rate: number, scale = PX) {
    const a = this.addActor(name, scale);
    a.mesh.position.set(x, 0.07, z);
    const s = shadowBlob(0.38);
    s.position.set(x, 0.075, z);
    this.root.add(s);
    this.npcs.push({ a, t: Math.random(), rate, poses });
    return a;
  }

  private lights(sun: number, sky: number, ground: number, fireAt?: [number, number, number]) {
    this.root.add(new THREE.HemisphereLight(sky, ground, 1.5));
    this.root.add(new THREE.AmbientLight(0xfff4e6, 0.5));
    const d = new THREE.DirectionalLight(sun, 2.0);
    d.position.set(6, 10, 7);
    d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048);
    Object.assign(d.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 30 });
    d.shadow.bias = -0.0008;
    this.root.add(d);
    if (fireAt) {
      this.fireLight = new THREE.PointLight(0xffa64d, 6, 6, 1.5);
      this.fireLight.position.set(...fireAt);
      this.root.add(this.fireLight);
    }
  }

  private spot(s: Hotspot) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(s.x, s.y + s.h / 2, s.z);
    this.root.add(m);
    this.hits.push({ mesh: m, spot: s });
    if (s.marker && false) {
      const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0xffb020, depthTest: false }));
      mk.renderOrder = 5;
      mk.position.set(s.x, s.y + s.h + 0.55, s.z);
      mk.userData.base = mk.position.y;
      this.root.add(mk);
      this.markers.push(mk);
    }
  }

  private buildTavern(): SpaceDef {
    const W = 10, D = 8;
    this.place(P.plinth(W + 0.3, D + 0.3, 0.6, "wood"), 0, -0.6, 0);
    this.place(P.tavernShell(W, D, 4, false), 0, 0, 0);
    // the entryway juts out of the front edge at the lower left, the way out at its far end
    const EX = -1.1, EZ0 = D / 2, ED = 1.8;
    this.place(P.plinth(2.2, ED + 0.15, 0.6, "wood"), EX - 0.05, -0.6, EZ0 + ED / 2);
    this.place(P.entryway(2.0, ED, 3), EX, 0, EZ0 + ED / 2);
    this.place(P.rug(3.4, 2.6), -0.6, 0.0625, 0.9);
    this.place(P.fireplace(), -2.4, 0.0625, -3.4);
    this.place(P.questBoard(), 0.2, 1.3, -3.78);
    this.place(P.shelf(2.2), 1.75, 0.0625, -3.62);
    this.place(P.counter(2.8), 1.75, 0.0625, -2.3);
    this.place(P.table(), -2.6, 0.0625, 1.4);
    this.place(P.table(), 1.2, 0.0625, 1.9);
    for (const [x, z] of [[-3.4, 1.4], [-1.8, 1.4], [-2.6, 2.3], [0.4, 1.9], [2.0, 1.9], [1.2, 2.8]]) this.place(P.stool(), x, 0.0625, z);
    this.place(P.barrel(), 4.3, 0.0625, 0.3);
    this.place(P.barrel(), 4.3, 0.0625, 1.1);
    this.place(P.barrel(), 3.6, 0.0625, 0.6);
    this.place(P.hearthApron(2.6, 0.9), -2.4, 0.0625, -2.45);
    this.place(P.staircase(0.8, 3.0, 2.6), -4.45, 0.0625, -2.4);
    this.place(P.banner(), -0.9, 1.9, -3.86);
    this.place(P.banner(0x7d9c6c, 0x5f7d52), 2.95, 2.3, -3.86);
    this.place(P.shieldDecor(), -4.86, 2.1, 1.0, Math.PI / 2);
    this.place(P.herbs(), -4.86, 2.7, -2.4, Math.PI / 2);
    for (const z of [-1.0, 2.5]) this.place(P.sconce(), -4.84, 1.7, z, Math.PI / 2);
    for (const x of [-4.75, 4.3]) this.place(P.sconce(), x, 1.7, -3.84);
    this.place(P.crates(), 4.3, 0.0625, 2.45); // out of the way of the kitchen arch
    this.place(P.painting(), -3.85, 2.25, -3.86);
    // the entryway: mat, coat stand, boots and sticks, daylight spilling in at the door
    this.place(P.doormat(), EX + 0.15, 0.0625, EZ0 + ED - 0.55);
    this.place(P.coatRack(), EX - 0.65, 0.0625, EZ0 + 0.45);
    this.place(P.bootRack(), EX - 0.68, 0.0625, EZ0 + 1.05, Math.PI / 2);
    this.doorGlow(EX + 0.15, EZ0 + ED - 0.9);
    // the kitchen, joined on the right through a timber arch (no wall in the camera's way); Marta bakes here
    const KX = 7.1;
    this.place(P.plinth(4.5, 5.25, 0.6, "wood"), KX, -0.6, -1.5);
    this.place(P.kitchenShell(4.2, 5, 3.4), KX, 0, -1.5);
    this.place(P.archway(1.6, 2.7), 4.95, 0.0625, -2.25);
    this.place(P.fireplace(), 7.3, 0.0625, -3.45);
    this.flames(7.3, 0.13, -3.4);
    this.emberFx(7.3, 0.5, -3.3);
    this.place(P.shelf(1.6), 5.85, 0.0625, -3.62);
    this.place(P.counter(2.2), 7.45, 0.0625, -0.6);
    this.place(P.candle(), 7.0, 0.96, -0.6);
    this.place(P.barrel(), 8.75, 0.0625, -2.65);
    this.place(P.barrel(), 8.75, 0.0625, -1.9);
    this.place(P.crates(), 8.6, 0.0625, 0.45);
    this.place(P.herbs(), 8.5, 2.6, -3.86);
    this.place(P.plant(), 5.6, 0.0625, 0.55);
    this.place(P.trapdoor(), 7.55, 0.0625, -1.95); // down to the cellar
    this.dustFx(5.2, 9.0, -3.6, 0.8);
    // where the old back door was: a quiet corner
    this.place(P.barrel(), 4.35, 0.0625, -3.3);
    this.place(P.plant(), 3.55, 0.0625, -3.45);
    this.place(P.painting(), -4.86, 2.2, 3.0, Math.PI / 2);
    this.flames(-2.4, 0.13, -3.35);
    this.lightShaft(-4.85, -1.6);
    this.lightShaft(-4.85, 1.45);
    this.place(P.bench(1.8), -4.45, 0.0625, 1.4, Math.PI / 2);
    for (const [x, z] of [[-2.4, 1.2], [1.05, 1.75]]) this.place(P.candle(), x, 0.86, z);
    this.place(P.plant(), -4.45, 0.0625, 3.4);
    this.place(P.plant(), 4.45, 0.0625, 3.4);
    this.lights(0xfff0d6, 0xfff6e8, 0xc99a6b, [-2.4, 0.9, -2.7]);
    this.npc("chr_keeper", -0.15, -2.35, [0, 2], 1.1);
    this.npc("chr_merchant", -3.75, -0.05, [0, 2], 0.8);
    this.npc("chr_dragon", -2.4, -2.45, [0, 1], 0.55, PX * 0.75);
    this.npc("chr_clerk", -3.35, 2.05, [0, 0, 0, 2], 0.5);
    this.npc("chr_baker", 6.25, -2.35, [0, 0, 2], 0.6);
    this.emberFx(-2.4, 0.5, -3.3);
    this.dustFx(-4.5, 4.5, -3.5, 3.5);
    const hs: Hotspot[] = [
      { id: "keeper", label: "The Keeper", x: -0.15, z: -2.35, y: 0, standX: -0.15, standZ: -1.3, w: 1.0, h: 2.2, d: 0.8, marker: true },
      { id: "board", label: "Quest board", x: 0.2, z: -3.75, y: 1.3, standX: 0.2, standZ: -2.9, w: 1.9, h: 1.5, d: 0.5 },
      { id: "merchant", label: "Merchant", x: -3.75, z: -0.05, y: 0, standX: -2.85, standZ: 0.2, w: 1.2, h: 1.8, d: 1.0 },
      { id: "stairs", label: "Upstairs: your room", x: -4.45, z: -2.4, y: 0, standX: -3.45, standZ: -1.15, w: 1.0, h: 2.6, d: 3.0 },
      { id: "dragon", label: "Ember, the little dragon", x: -2.4, z: -2.45, y: 0, standX: -1.5, standZ: -1.75, w: 1.2, h: 1.0, d: 0.7 },
      { id: "trapdoor", label: "Trapdoor: down to the cellar", x: 7.55, z: -1.95, y: 0, standX: 7.0, standZ: -1.55, w: 0.95, h: 0.35, d: 0.95 },
      { id: "baker", label: "Marta the baker", x: 6.25, z: -2.35, y: 0, standX: 6.25, standZ: -1.45, w: 0.9, h: 2.0, d: 0.8 },
      { id: "hearth", label: "The hearth", x: -2.4, z: -3.35, y: 0.6, standX: -2.4, standZ: -1.7, w: 2.3, h: 2.6, d: 0.8 },
      { id: "table", label: "Practice table", x: 1.2, z: 1.9, y: 0, standX: 1.2, standZ: 1.05, w: 1.3, h: 1.0, d: 1.3 },
      { id: "patron", label: "Pell the clerk", x: -3.35, z: 2.05, y: 0, standX: -2.6, standZ: 3.0, w: 0.9, h: 1.9, d: 0.8 },
      { id: "door", label: "Out to Hearthmoor", x: EX + 0.15, z: EZ0 + ED - 0.1, y: 0, standX: EX + 0.15, standZ: EZ0 + ED - 0.6, w: 1.3, h: 2.6, d: 0.4 },
    ];
    hs.forEach((s) => this.spot(s));
    return {
      bounds: { x0: -4.6, z0: -3.2, x1: 9.0, z1: EZ0 + ED - 0.35 },
      blockers: [
        // the front edge is open air except where the entryway leads out
        { x0: -5, z0: 3.75, x1: EX - 0.7, z1: 7 }, { x0: EX + 0.85, z0: 3.75, x1: 5, z1: 7 },
        { x0: EX - 1.0, z0: EZ0, x1: EX - 0.45, z1: EZ0 + 1.4 }, // coat stand and boots
        { x0: 3.9, z0: -3.9, x1: 4.8, z1: -2.9 }, // barrel in the old door corner
        { x0: -3.6, z0: -4, x1: -1.2, z1: -2.85 }, { x0: 0.3, z0: -2.8, x1: 3.2, z1: -1.8 }, { x0: 0.6, z0: -4, x1: 2.9, z1: -2.8 },
        { x0: -3.3, z0: 0.7, x1: -1.9, z1: 2.1 }, { x0: 0.5, z0: 1.2, x1: 1.9, z1: 2.6 }, { x0: 3.2, z0: -0.2, x1: 4.8, z1: 1.6 },
        { x0: -4.3, z0: -0.45, x1: -3.2, z1: 0.35 }, { x0: -4.95, z0: -3.95, x1: -3.95, z1: -0.85 }, { x0: -4.8, z0: 3.0, x1: -4.0, z1: 3.9 }, { x0: 4.0, z0: 3.0, x1: 4.8, z1: 3.9 },
        { x0: 3.7, z0: 1.95, x1: 4.85, z1: 2.95 }, { x0: -4.8, z0: 0.4, x1: -4.1, z1: 2.4 }, { x0: -3.8, z0: 1.7, x1: -2.9, z1: 2.5 },
        // the kitchen: arch posts either side of the doorway, its furniture, and the open edge in front of it
        { x0: 4.6, z0: -4, x1: 5.3, z1: -2.95 }, { x0: 4.6, z0: -1.55, x1: 5.3, z1: 1.0 }, { x0: 4.6, z0: 1.0, x1: 10, z1: 4 },
        { x0: 6.2, z0: -4, x1: 8.3, z1: -2.85 }, { x0: 5.0, z0: -4, x1: 6.7, z1: -3.25 }, { x0: 6.25, z0: -1.0, x1: 8.65, z1: -0.2 },
        { x0: 8.2, z0: -3.05, x1: 9.4, z1: -1.45 }, { x0: 8.0, z0: -0.05, x1: 9.4, z1: 1.1 }, { x0: 5.2, z0: 0.2, x1: 5.95, z1: 0.95 },
      ],
      hotspots: hs,
      spawn: [-0.4, 2.4],
      view: { x0: -5.2, z0: -4.2, x1: 9.6, z1: EZ0 + ED + 0.3 },
      fill: 0xf4ecd8,
      backdrop: { src: "/art/bg-square.jpg", mode: 0 }, // the world outside the cut-away room
    };
  }

  // ---------- the cellar, down the trapdoor in the kitchen ----------

  private buildCellar(): SpaceDef {
    this.place(P.plinth(8.3, 6.3, 0.6, "wood"), 0, -0.6, 0);
    this.place(P.cellarShell(8, 6, 3.2), 0, 0, 0);
    this.place(P.ladder(3.1), -2.6, 0.0625, -2.9);
    this.place(P.jarShelf(2.4), 0.6, 0.0625, -2.72);
    this.place(P.shelf(1.8), 2.9, 0.0625, -2.72);
    this.place(P.bigCask(), -3.3, 0.0625, 0.0);
    this.place(P.barrel(), -3.55, 0.0625, -2.5);
    this.place(P.barrel(), -3.55, 0.0625, 2.35);
    this.place(P.barrel(), -2.85, 0.0625, 2.55);
    this.place(P.dummy(), 2.3, 0.0625, 1.0);
    this.place(P.sacks(), 3.3, 0.0625, 2.4);
    this.place(P.crates(), 3.4, 0.0625, -1.3);
    this.place(P.sconce(), -1.3, 1.7, -2.84);
    this.place(P.sconce(), -3.84, 1.7, -1.7, Math.PI / 2);
    this.place(P.sconce(), -3.84, 1.7, 1.7, Math.PI / 2);
    this.place(P.candle(), -3.3, 1.42, 0.5);
    this.place(P.strawMat(2.4, 1.8), 1.6, 0.0625, 1.2);
    this.place(P.herbs(), -0.4, 2.5, -2.86);
    this.place(P.herbs(), -3.86, 2.5, 0.0, Math.PI / 2);
    this.place(P.cobweb(), -3.55, 2.5, -2.9);
    this.place(P.cobweb(), 3.3, 2.5, -2.9);
    this.lights(0xffe8c8, 0xfff2e0, 0xb89a7a, [-2.6, 1.1, 0.9]);
    this.dustFx(-3.8, 3.8, -2.8, 2.8);
    this.emberFx(-3.3, 1.2, 0.75);
    const hs: Hotspot[] = [
      { id: "ladder", label: "Up the ladder to the kitchen", x: -2.6, z: -2.85, y: 0, standX: -2.6, standZ: -1.95, w: 0.9, h: 3.0, d: 0.5, marker: true },
      { id: "jars", label: "Monster jars", x: 0.6, z: -2.72, y: 0, standX: 0.6, standZ: -1.75, w: 2.4, h: 2.2, d: 0.6 },
      { id: "cask", label: "The Hearthlight cask", x: -3.3, z: 0, y: 0, standX: -2.15, standZ: 0.4, w: 1.2, h: 1.4, d: 1.6 },
      { id: "dummy", label: "Sparring dummy: the Ember Trials", x: 2.3, z: 1.0, y: 0, standX: 1.55, standZ: 1.85, w: 0.9, h: 1.9, d: 0.6 },
    ];
    hs.forEach((s) => this.spot(s));
    return {
      bounds: { x0: -3.6, z0: -2.3, x1: 3.6, z1: 2.7 },
      blockers: [
        { x0: -3.05, z0: -3.2, x1: -2.15, z1: -2.55 }, { x0: -0.7, z0: -3.2, x1: 1.9, z1: -2.3 }, { x0: 1.9, z0: -3.2, x1: 3.9, z1: -2.3 },
        { x0: -4, z0: -0.85, x1: -2.6, z1: 0.85 }, { x0: -4, z0: -3.1, x1: -3.05, z1: -2.0 }, { x0: -4, z0: 1.9, x1: -2.4, z1: 3.1 },
        { x0: 1.85, z0: 0.65, x1: 2.75, z1: 1.35 }, { x0: 2.7, z0: 1.95, x1: 3.95, z1: 3.0 }, { x0: 2.85, z0: -1.85, x1: 3.95, z1: -0.75 },
      ],
      hotspots: hs,
      spawn: [-2.6, -1.9],
      view: { x0: -4.6, z0: -3.6, x1: 4.4, z1: 3.4 },
      viewTop: 3.2,
      fill: 0xf1e9d8,
      backdrop: { src: "/art/bg-square.jpg", mode: 0 },
    };
  }

  // ---------- the hero's own room, upstairs ----------

  profile: PublicHero | null = null;
  setProfile(p: PublicHero | null) { this.profile = p; }

  private buildHome(): SpaceDef {
    const hero = this.profile ?? SAMPLE_HERO;
    this.place(P.plinth(7.3, 6.3, 0.6, "wood"), 0, -0.6, 0);
    this.place(P.tavernShell(7, 6, 3.6), 0, 0, 0);
    this.place(P.rug(2.6, 2.0), 0.3, 0.0625, 0.3);
    this.place(P.bed(), -2.6, 0.0625, -1.9);
    this.place(P.chest(), -2.2, 0.0625, -0.5);
    this.place(P.desk(), -3.15, 0.0625, 0.6, Math.PI / 2);
    this.place(P.stool(), -2.45, 0.0625, 0.6);
    this.place(P.wardrobe(), -3.15, 0.0625, 2.2, Math.PI / 2);
    this.place(P.gearStand(), 0.4, 0.0625, -2.6);
    this.place(P.plant(), 3.0, 0.0625, 2.5);
    this.place(P.banner(), 2.9, 1.6, -2.86);
    this.place(P.sconce(), -0.3, 1.7, -2.84);
    this.place(P.candle(), -3.05, 0.86, 0.2);
    this.lights(0xfff0d6, 0xfff6e8, 0xc99a6b);
    this.lightShaft(-3.35, -1.45);
    this.lightShaft(-3.35, 0.85);
    this.dustFx(-3.2, 3.2, -2.8, 2.8);
    // trophies: one framed portrait per kind of monster defeated, hung over the bed
    const kinds = Object.entries(hero.trophies).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k);
    kinds.forEach((k, i) => this.frame(art(KIND_ART[k] ?? "monster-shade"), -3.0 + (i % 6) * 0.6, 2.95 - Math.floor(i / 6) * 0.68, -2.86));
    // worn gear shows on the stand
    const icons: [number, number][] = [[0, 1.75], [0, 1.25], [-0.42, 1.32], [0.42, 1.32], [0, 0.85]];
    hero.gear.slice(0, 5).forEach((id, i) => { const g = GEAR[id]; if (g) this.icon(SLOT_ICON[g.slot], 0.4 + icons[i][0], icons[i][1], -2.45); });
    const hs: Hotspot[] = [
      { id: "trophies", label: `Trophies (${kinds.length})`, x: -1.5, z: -2.85, y: 1.8, standX: -1.2, standZ: -0.3, w: 3.8, h: 1.6, d: 0.3 },
      { id: "gear", label: "Your gear", x: 0.4, z: -2.6, y: 0, standX: 0.4, standZ: -1.6, w: 1.0, h: 2.0, d: 0.6 },
      { id: "wardrobe", label: "Wardrobe & mirror", x: -3.15, z: 2.2, y: 0, standX: -2.2, standZ: 2.2, w: 0.7, h: 2.3, d: 1.2 },
      { id: "desk", label: "Your journal", x: -3.15, z: 0.6, y: 0, standX: -2.1, standZ: 1.1, w: 0.8, h: 1.1, d: 1.5 },
      { id: "bed", label: "Your bed", x: -2.6, z: -1.9, y: 0, standX: -1.6, standZ: -1.9, w: 1.4, h: 1.0, d: 2.2 },
      { id: "downstairs", label: "Downstairs to the tavern", x: 1.9, z: -2.85, y: 0, standX: 1.9, standZ: -2.1, w: 1.2, h: 2.4, d: 0.4 },
    ];
    hs.forEach((h) => this.spot(h));
    return {
      bounds: { x0: -3.2, z0: -2.3, x1: 3.2, z1: 2.7 },
      blockers: [
        { x0: -3.4, z0: -3.0, x1: -1.85, z1: -0.75 }, { x0: -2.75, z0: -0.85, x1: -1.65, z1: -0.2 }, { x0: -3.5, z0: -0.15, x1: -2.65, z1: 1.35 },
        { x0: -3.5, z0: 1.6, x1: -2.8, z1: 2.8 }, { x0: -0.05, z0: -3.0, x1: 0.85, z1: -2.2 }, { x0: 2.7, z0: 2.2, x1: 3.4, z1: 2.9 },
      ],
      hotspots: hs,
      spawn: [0.3, 0.6],
      view: { x0: -3.7, z0: -3.2, x1: 3.7, z1: 3.2 },
      viewTop: 3.4,
      fill: 0xf3ecd9,
      backdrop: { src: "/art/bg-square.jpg", mode: 0 },
    };
  }

  /** A framed picture on a wall (front at +z). */
  private frame(src: string, x: number, y: number, z: number) {
    const border = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.6), new THREE.MeshBasicMaterial({ color: 0xc99630 }));
    border.position.set(x, y, z);
    this.root.add(border);
    const tex = new THREE.TextureLoader().load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.5), new THREE.MeshBasicMaterial({ map: tex }));
    pic.position.set(x, y, z + 0.01);
    this.root.add(pic);
  }

  /** A drawn gear icon on a little parchment tag, stood up facing the camera (gear on the stand). */
  private icon(name: IconName, x: number, y: number, z: number) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff7e6"; ctx.strokeStyle = "#3b2f2a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(4, 4, 56, 56, 10); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(12, 12); ctx.scale(40 / 24, 40 / 24);
    ctx.strokeStyle = "#a8730c"; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.stroke(new Path2D(ICONS[name])); ctx.restore();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1 }));
    m.position.set(x, y, z);
    m.rotation.y = YAW;
    m.renderOrder = 3;
    this.root.add(m);
  }

  private buildSquare(): SpaceDef {
    const W = 14, D = 12;
    this.place(P.plinth(W + 0.2, D + 0.2, 1.1, "earth"), 0, -1.1, 0);
    this.place(P.groundPatch(W, D), 0, 0, 0);
    this.place(P.tavernExterior(), 0, 0.0625, -5.0);
    this.smokeFx(2.0, 4.75, -5.75);
    this.place(P.cottage(2.6, 1.8), -4.9, 0.0625, -4.6);
    this.place(P.cottage(2.2, 1.8, 0xf6efe0, 0x8e6fb0), 4.9, 0.0625, -4.5);
    this.place(P.well(), 0, 0.0625, 0.6);
    this.place(P.portalGate(), 4.6, 0.0625, 1.6, -Math.PI / 2);
    this.place(P.noticeBoard(), -4.4, 0.0625, 1.2, Math.PI / 2);
    for (const [x, z] of [[-6.2, -1.8], [6.3, -1.5], [-6.0, 4.6], [6.1, 4.8], [-2.8, 5.2]]) this.place(P.tree(), x, 0.0625, z);
    for (const [x, z] of [[-1.6, -3.4], [1.6, -3.4], [-2.6, 3.4], [2.6, 3.4]]) this.place(P.lampPost(), x, 0.0625, z);
    this.place(P.fence(4), 1.2, 0.0625, 5.6);
    this.place(P.flowerBed(1.6, 0.8), -2.2, 0.0625, -3.0);
    this.place(P.flowerBed(1.6, 0.8), 2.2, 0.0625, -3.0);
    this.place(P.flowerBed(1.2, 1.2), -5.4, 0.0625, 2.9);
    for (const [x, z] of [[-6.1, 0.6], [6.2, 3.2], [3.8, 5.0], [-1.0, 5.3], [5.4, -2.9]]) this.place(P.bush(), x, 0.0625, z);
    this.place(P.cart(), -2.9, 0.0625, 3.6, 0.4);
    this.place(P.bunting(5.2), 0, 0.0625, -2.3);
    this.place(P.bench(1.6), 2.6, 0.0625, -0.6, Math.PI / 2);
    this.place(P.fence(3), -4.8, 0.0625, 5.6);
    this.lights(0xfff3dc, 0xdff0ff, 0x9cc46a);
    this.npc("chr_farmer", -2.0, 3.0, [0], 1);
    this.npc("chr_grandpa", 2.0, 0.5, [0], 1);
    this.npc("chr_florist", -2.6, -2.2, [0], 1);
    this.fireflyFx(-6.5, 6.5, -3, 5.5);
    this.portalFx(4.6, 1.6);
    const hs: Hotspot[] = [
      { id: "tavern", label: "The Sleeping Dragon", x: 0, z: -3.6, y: 0, standX: 0, standZ: -2.8, w: 1.6, h: 2.0, d: 0.8 },
      { id: "gate", label: "The Realm Gate", x: 4.6, z: 1.6, y: 0, standX: 3.5, standZ: 1.6, w: 0.6, h: 3.0, d: 2.3, marker: true },
      { id: "farmer", label: "Tom the farmer", x: -2.0, z: 3.0, y: 0, standX: -1.25, standZ: 2.7, w: 0.9, h: 2.0, d: 0.8 },
      { id: "grandpa", label: "Old Bram", x: 2.0, z: 0.5, y: 0, standX: 1.3, standZ: 0.9, w: 0.9, h: 2.0, d: 0.8 },
      { id: "florist", label: "Lise", x: -2.6, z: -2.2, y: 0, standX: -1.85, standZ: -1.9, w: 0.9, h: 2.0, d: 0.8 },
      { id: "posters", label: "Wanted posters", x: -4.4, z: 1.2, y: 0.6, standX: -3.4, standZ: 1.2, w: 0.6, h: 1.4, d: 1.7 },
      { id: "well", label: "Mirror well", x: 0, z: 0.6, y: 0, standX: 0, standZ: 1.8, w: 1.3, h: 1.6, d: 1.3 },
    ];
    hs.forEach((s) => this.spot(s));
    return {
      bounds: { x0: -6.4, z0: -3.0, x1: 6.4, z1: 5.3 },
      blockers: [
        { x0: -0.75, z0: -0.15, x1: 0.75, z1: 1.35 }, { x0: 4.2, z0: 0.4, x1: 5.0, z1: 2.8 }, { x0: -4.8, z0: 0.3, x1: -4.0, z1: 2.1 },
        { x0: -6.6, z0: -3.6, x1: -3.2, z1: -3.2 }, { x0: 3.4, z0: -3.6, x1: 6.6, z1: -3.2 },
        { x0: -6.6, z0: -2.3, x1: -5.8, z1: -1.3 }, { x0: 5.9, z0: -2.0, x1: 6.7, z1: -1.0 }, { x0: -3.2, z0: 4.8, x1: -2.4, z1: 5.6 },
        { x0: -3.1, z0: -3.5, x1: -1.3, z1: -2.5 }, { x0: 1.3, z0: -3.5, x1: 3.1, z1: -2.5 }, { x0: -6.1, z0: 2.2, x1: -4.7, z1: 3.6 },
        { x0: -3.9, z0: 2.9, x1: -1.9, z1: 4.3 }, { x0: 2.3, z0: -1.5, x1: 2.9, z1: 0.3 },
        { x0: -2.3, z0: 2.75, x1: -1.7, z1: 3.25 }, { x0: 1.7, z0: 0.25, x1: 2.3, z1: 0.75 }, { x0: -2.9, z0: -2.45, x1: -2.3, z1: -1.95 },
      ],
      hotspots: hs,
      spawn: [0, -2.6],
      view: { x0: -7, z0: -6, x1: 7, z1: 6 },
      viewTop: 5.0,
      fill: 0xf3ecd9,
      backdrop: { src: "/art/bg-square.jpg", mode: 0 },
    };
  }

  // ---------- input ----------

  private pick(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    return this.ray;
  }

  private onMove = (e: PointerEvent) => {
    if (this.paused) return;
    const ray = this.pick(e);
    const hit = ray.intersectObjects(this.hits.map((h) => h.mesh), false)[0];
    const spot = hit ? this.hits.find((h) => h.mesh === hit.object)!.spot : null;
    if (spot !== this.hovered) {
      this.hovered = spot;
      this.renderer.domElement.style.cursor = spot ? "pointer" : "default";
    }
    if (spot) {
      const p = this.toScreen(spot.x, spot.y + spot.h + 0.2, spot.z);
      this.ev.onHover(spot.label, p.x, p.y);
    } else this.ev.onHover(null, 0, 0);
  };

  private onDown = (e: PointerEvent) => {
    if (this.paused) return;
    const ray = this.pick(e);
    const hit = ray.intersectObjects(this.hits.map((h) => h.mesh), false)[0];
    if (hit) {
      const spot = this.hits.find((h) => h.mesh === hit.object)!.spot;
      this.walkTo(spot.standX, spot.standZ, spot.id);
      return;
    }
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.07);
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, p)) this.walkTo(p.x, p.z, null);
  };

  /** Walk to a point (A* on a 0.25-unit grid around blockers); `then` fires an interaction on arrival. */
  walkTo(x: number, z: number, then: string | null) {
    const b = this.def.bounds;
    const S = 0.25;
    const cols = Math.ceil((b.x1 - b.x0) / S), rows = Math.ceil((b.z1 - b.z0) / S);
    const free = (c: number, r: number) => {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
      const px = b.x0 + (c + 0.5) * S, pz = b.z0 + (r + 0.5) * S;
      return !this.def.blockers.some((k) => px > k.x0 - 0.2 && px < k.x1 + 0.2 && pz > k.z0 - 0.2 && pz < k.z1 + 0.2);
    };
    const cell = (px: number, pz: number): [number, number] => [Math.max(0, Math.min(cols - 1, Math.floor((px - b.x0) / S))), Math.max(0, Math.min(rows - 1, Math.floor((pz - b.z0) / S)))];
    const nearestFree = ([c, r]: [number, number]): [number, number] => {
      if (free(c, r)) return [c, r];
      for (let rad = 1; rad < 12; rad++) for (let dc = -rad; dc <= rad; dc++) for (let dr = -rad; dr <= rad; dr++) if (free(c + dc, r + dr)) return [c + dc, r + dr];
      return [c, r];
    };
    const hp = this.hero.mesh.position;
    const start = nearestFree(cell(hp.x, hp.z)), goal = nearestFree(cell(x, z));
    const key = (c: number, r: number) => r * cols + c;
    const open = new Map<number, [number, number, number]>(); // key -> c, r, f
    const g = new Map<number, number>([[key(...start), 0]]);
    const came = new Map<number, number>();
    const hfn = (c: number, r: number) => Math.hypot(c - goal[0], r - goal[1]);
    open.set(key(...start), [start[0], start[1], hfn(...start)]);
    let found = false;
    let guard = 0;
    while (open.size && guard++ < 8000) {
      let bestK = -1, best: [number, number, number] | null = null;
      for (const [k, v] of open) if (!best || v[2] < best[2]) { best = v; bestK = k; }
      open.delete(bestK);
      const [c, r] = best!;
      if (c === goal[0] && r === goal[1]) { found = true; break; }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nc = c + dc, nr = r + dr;
        if (!free(nc, nr) || (dc && dr && (!free(c + dc, r) || !free(c, r + dr)))) continue;
        const ng = g.get(bestK)! + Math.hypot(dc, dr);
        const nk = key(nc, nr);
        if (ng < (g.get(nk) ?? Infinity)) { g.set(nk, ng); came.set(nk, bestK); open.set(nk, [nc, nr, ng + hfn(nc, nr)]); }
      }
    }
    const pts: [number, number][] = [];
    if (found) {
      let k = key(...goal);
      while (k !== key(...start)) { const c = k % cols, r = Math.floor(k / cols); pts.unshift([b.x0 + (c + 0.5) * S, b.z0 + (r + 0.5) * S]); k = came.get(k)!; }
    }
    // smooth: keep only turning points
    this.path = pts.filter((p, i) => i === pts.length - 1 || i % 2 === 1);
    if (found && then) this.path.push([x, z].map((v, i) => (i ? Math.max(b.z0, Math.min(b.z1, v)) : Math.max(b.x0, Math.min(b.x1, v)))) as [number, number]);
    this.pending = then;
    if (!this.path.length && then) { this.pending = null; this.ev.onInteract(then); }
  }

  // ---------- loop ----------

  private toScreen(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height };
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.stepHero(dt, t);
    for (const n of this.npcs) n.a.update(t);
    for (const m of this.markers) { m.position.y = m.userData.base + Math.sin(t * 3) * 0.08; m.rotation.y = t * 2; }
    if (this.guideRing) { const k = 1 + Math.sin(t * 4) * 0.12; this.guideRing.scale.set(k, k, k); (this.guideRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 4) * 0.3; }
    if (this.zoomT >= 0) {
      this.zoomT = Math.min(1, this.zoomT + dt / 2.2);
      const e = 1 - Math.pow(1 - this.zoomT, 3);
      this.camera.zoom = 0.55 + 0.45 * e;
      this.camera.updateProjectionMatrix();
      if (this.zoomT >= 1) this.zoomT = -1;
    }
    for (const ps of this.parts) this.stepParticles(ps, dt, t);
    for (const w of this.wanderers) this.stepWanderer(w, dt, t);
    if (this.flameGroup) {
      const k = Math.floor(t * 9) % 3;
      this.flameGroup.children.forEach((c, i) => { c.visible = i === k; });
      this.flameGroup.scale.y = 1 + Math.sin(t * 13) * 0.12;
    }
    if (this.fireLight) this.fireLight.intensity = 5.5 + Math.sin(t * 9) * 0.6 + Math.sin(t * 23) * 0.4;
    // billboards face the camera around Y
    for (const a of this.actors) a.mesh.rotation.y = YAW;
    if (this.follow) this.aim();
    if (this.backdrop) {
      const u = this.backdrop.material.uniforms;
      u.time.value = t;
      const sz = this.renderer.getSize(new THREE.Vector2());
      u.screenAspect.value = sz.x / Math.max(1, sz.y);
    }
    this.composer.render();
  };

  /** The hearthling keeps about a stride behind the hero, hopping when it has to catch up. */
  private stepPet(dt: number, t: number) {
    const pet = this.pet;
    if (!pet) return;
    const h = this.hero.mesh.position, q = pet.mesh.position;
    const dx = h.x - 0.55 - q.x, dz = h.z + 0.35 - q.z, d = Math.hypot(dx, dz);
    pet.running = d > 0.25;
    if (pet.running) {
      const step = Math.min(d, SPEED * 1.05 * dt);
      q.x += (dx / d) * step; q.z += (dz / d) * step;
      const sr = dx * Math.cos(YAW) - dz * Math.sin(YAW), sf = dx * Math.sin(YAW) + dz * Math.cos(YAW);
      Object.assign(pet, facing(sr, sf));
    }
    pet.update(t);
  }

  private stepHero(dt: number, t: number) {
    this.stepPet(dt, t);
    const p = this.hero.mesh.position;
    const next = this.path[0];
    if (!next) {
      this.hero.running = false;
      this.hero.update(t);
      this.heroShadow.position.set(p.x, 0.075, p.z);
      return;
    }
    const dx = next[0] - p.x, dz = next[1] - p.z;
    const dist = Math.hypot(dx, dz);
    const step = SPEED * dt;
    if (dist <= step) {
      p.x = next[0]; p.z = next[1];
      this.path.shift();
      if (!this.path.length && this.pending) { const id = this.pending; this.pending = null; this.ev.onInteract(id); }
    } else { p.x += (dx / dist) * step; p.z += (dz / dist) * step; }
    // facing, in camera space: right = (cos YAW, 0, -sin YAW), toward camera = (sin YAW, 0, cos YAW)
    const sr = dx * Math.cos(YAW) - dz * Math.sin(YAW);
    const sf = dx * Math.sin(YAW) + dz * Math.cos(YAW);
    Object.assign(this.hero, facing(sr, sf));
    this.hero.running = true;
    this.hero.update(t);
    this.heroShadow.position.set(p.x, 0.075, p.z);
  }

  private resize = () => {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    const off = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
    const v = this.def.view;
    const cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2;
    const target = new THREE.Vector3(cx, 0.9, cz);
    this.camera.position.copy(target).addScaledVector(off, 30);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    // fit the view box corners (floor and wall tops) in screen space
    const inv = this.camera.matrixWorldInverse;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const x of [v.x0, v.x1]) for (const z of [v.z0, v.z1]) for (const y of [0, this.def.viewTop ?? 3.6]) {
      const q = new THREE.Vector3(x, y, z).applyMatrix4(inv);
      minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
    }
    const bw = maxX - minX, bh = maxY - minY;
    const aspect = w / h;
    let hw = bw / 2, hh = bh / 2;
    if (hw / hh > aspect) hh = hw / aspect; else hw = hh * aspect;
    const m = 1.02;
    const ccx = (minX + maxX) / 2, ccy = (minY + maxY) / 2;
    // Narrow screens: zoom in and let the camera follow the hero instead of shrinking the whole room.
    // The camera follows the hero, closer than the whole room (more on narrow screens).
    this.follow = true;
    if (this.follow) {
      if (aspect < 0.9) {
        // Portrait phones: frame by height so the room fills the screen top to bottom (the camera follows the hero
        // sideways), instead of fitting the full width and leaving the room small in a sea of sky.
        const hh2 = Math.max((bh / 2) * 0.56, (bw / 2) / 2.6 / aspect);
        this.half = { hw: hh2 * aspect, hh: hh2 };
      } else {
        const fit = Math.max(bw / 2, (bh / 2) * aspect); // half-width that would fit the whole space
        this.half = { hw: fit / 1.25, hh: fit / 1.25 / aspect };
      }
      const hp = this.hero?.mesh.position;
      if (hp) this.camAt.set(hp.x, 0.9, hp.z);
      this.aim(true);
      return;
    }
    this.camera.left = ccx - hw * m; this.camera.right = ccx + hw * m;
    this.camera.top = ccy + hh * m; this.camera.bottom = ccy - hh * m;
    this.camera.updateProjectionMatrix();
  };

  // ---------- life: particles and wandering villagers ----------

  private particles(n: number, color: number, size: number, spawn: Particles["spawn"], drift: Particles["drift"], opacity = 0.9) {
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const life = new Float32Array(n);
    for (let i = 0; i < n; i++) { spawn(i, pos); life[i] = Math.random(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 3;
    this.root.add(pts);
    this.parts.push({ pts, vel, life, spawn, drift });
  }

  private stepParticles(ps: Particles, dt: number, t: number) {
    const pos = ps.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < ps.life.length; i++) {
      ps.life[i] -= dt * 0.35;
      if (ps.life[i] <= 0) { ps.spawn(i, arr); ps.life[i] = 1; }
      ps.drift(i, arr, ps.vel, dt, t);
    }
    pos.needsUpdate = true;
  }

  private emberFx(x: number, y: number, z: number) {
    this.particles(26, 0xffb347, 3, (i, p) => { p[i * 3] = x + (Math.random() - 0.5) * 0.9; p[i * 3 + 1] = y; p[i * 3 + 2] = z + Math.random() * 0.3; },
      (i, p, _v, dt, t) => { p[i * 3 + 1] += dt * 0.55; p[i * 3] += Math.sin(t * 3 + i) * dt * 0.15; if (p[i * 3 + 1] > 2.6) p[i * 3 + 1] = 99; });
  }

  private dustFx(x0: number, x1: number, z0: number, z1: number) {
    this.particles(60, 0xfff4d6, 2, (i, p) => { p[i * 3] = x0 + Math.random() * (x1 - x0); p[i * 3 + 1] = 0.4 + Math.random() * 2.8; p[i * 3 + 2] = z0 + Math.random() * (z1 - z0); },
      (i, p, _v, dt, t) => { p[i * 3] += Math.sin(t * 0.4 + i) * dt * 0.06; p[i * 3 + 1] += Math.cos(t * 0.3 + i * 1.7) * dt * 0.04; }, 0.7);
  }

  private fireflyFx(x0: number, x1: number, z0: number, z1: number) {
    this.particles(30, 0xfff19a, 3, (i, p) => { p[i * 3] = x0 + Math.random() * (x1 - x0); p[i * 3 + 1] = 0.3 + Math.random() * 1.6; p[i * 3 + 2] = z0 + Math.random() * (z1 - z0); },
      (i, p, _v, dt, t) => { p[i * 3] += Math.sin(t * 0.9 + i * 2.1) * dt * 0.25; p[i * 3 + 1] += Math.sin(t * 1.3 + i) * dt * 0.12; p[i * 3 + 2] += Math.cos(t * 0.7 + i) * dt * 0.25; });
  }

  private portalFx(x: number, z: number) {
    this.particles(40, 0xc9a2ff, 3, (i, p) => { const a = Math.random() * 6.28; p[i * 3] = x - 0.1; p[i * 3 + 1] = 0.3 + Math.random() * 2.4; p[i * 3 + 2] = z + Math.cos(a) * 0.8; },
      (i, p, _v, dt, t) => { p[i * 3] -= dt * 0.25; p[i * 3 + 1] += Math.sin(t * 2 + i) * dt * 0.2; });
  }

  /** Flickering flames: a few flame meshes swapped and stretched each frame. */
  private flames(x: number, y: number, z: number) {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const { stdBuf, emiBuf, worldHeight } = meshVoxelGrid(P.flameCore());
      const h = createSpriteStackHandleFromBuffers(stdBuf, emiBuf, worldHeight);
      h.group.scale.setScalar(P.MODEL_SCALE);
      h.setEmissiveStrength(1.6);
      h.group.visible = k === 0;
      g.add(h.group);
      this.handles.push(h);
    }
    g.position.set(x, y, z);
    g.userData.flame = true;
    this.root.add(g);
    this.flameGroup = g;
  }

  /** Morning light pooling on the floor inside the front door. */
  private doorGlow(x: number, z: number) {
    const cv = document.createElement("canvas");
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext("2d")!;
    const gr = ctx.createRadialGradient(32, 10, 2, 32, 24, 36);
    gr.addColorStop(0, "rgba(255,240,200,0.9)");
    gr.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.08, z + 0.5);
    this.root.add(m);
  }

  private smokeFx(x: number, y: number, z: number) {
    this.particles(18, 0xf4f1ea, 7, (i, p) => { p[i * 3] = x + (Math.random() - 0.5) * 0.2; p[i * 3 + 1] = y + Math.random() * 0.3; p[i * 3 + 2] = z; },
      (i, p, _v, dt, t) => { p[i * 3 + 1] += dt * 0.35; p[i * 3] += dt * 0.12 + Math.sin(t + i) * dt * 0.05; if (p[i * 3 + 1] > y + 2.2) p[i * 3 + 1] = 99; }, 0.55);
  }

  /** Daylight falling through a window: a soft additive beam toward the floor. */
  private lightShaft(x: number, z: number) {
    const cv = document.createElement("canvas");
    cv.width = 4; cv.height = 64;
    const ctx = cv.getContext("2d")!;
    const gr = ctx.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, "rgba(255,247,220,0.75)");
    gr.addColorStop(1, "rgba(255,247,220,0)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 64);
    const tex = new THREE.CanvasTexture(cv);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    // from the window (high on the left wall) slanting down into the room
    m.position.set(x + 1.25, 1.55, z + 0.25);
    m.rotation.set(0, Math.PI / 2, 0);
    m.rotateX(-0.62);
    m.renderOrder = 4;
    this.root.add(m);
  }

  private wander(name: string, x: number, z: number) {
    const a = this.addActor(name);
    a.mesh.position.set(x, 0.07, z);
    this.wanderers.push({ a, target: null, wait: Math.random() * 3 });
  }

  private stepWanderer(w: Wanderer, dt: number, t: number) {
    const p = w.a.mesh.position;
    if (!w.target) {
      w.wait -= dt;
      w.a.running = false; w.a.update(t);
      if (w.wait > 0) return;
      const b = this.def.bounds;
      for (let k = 0; k < 10; k++) {
        const tx = Math.max(b.x0, Math.min(b.x1, p.x + (Math.random() - 0.5) * 4)), tz = Math.max(b.z0, Math.min(b.z1, p.z + (Math.random() - 0.5) * 4));
        const blocked = (px: number, pz: number) => this.def.blockers.some((q) => px > q.x0 - 0.3 && px < q.x1 + 0.3 && pz > q.z0 - 0.3 && pz < q.z1 + 0.3);
        let clear = !blocked(tx, tz);
        for (let s = 1; s < 10 && clear; s++) clear = !blocked(p.x + ((tx - p.x) * s) / 10, p.z + ((tz - p.z) * s) / 10);
        if (clear) { w.target = [tx, tz]; break; }
      }
      w.wait = 2 + Math.random() * 4;
      return;
    }
    const dx = w.target[0] - p.x, dz = w.target[1] - p.z, d = Math.hypot(dx, dz), st = 1.1 * dt;
    if (d < st) { p.x = w.target[0]; p.z = w.target[1]; w.target = null; return; }
    p.x += (dx / d) * st; p.z += (dz / d) * st;
    const sr = dx * Math.cos(YAW) - dz * Math.sin(YAW), sf = dx * Math.sin(YAW) + dz * Math.cos(YAW);
    Object.assign(w.a, facing(sr, sf));
    w.a.running = true;
    w.a.update(t);
  }

  /** Follow mode: keep the hero near the middle of the screen. */
  private aim(snap = false) {
    const hp = this.hero.mesh.position;
    // keep the frame inside the space: follow the hero, but stop short of the edges
    const v = this.def.view, mx = (v.x1 - v.x0) * 0.22, mz = (v.z1 - v.z0) * 0.22;
    const want = new THREE.Vector3(Math.max(v.x0 + mx, Math.min(v.x1 - mx, hp.x)), 0.9, Math.max(v.z0 + mz, Math.min(v.z1 - mz, hp.z)));
    if (snap) this.camAt.copy(want); else this.camAt.lerp(want, 0.08);
    const off = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
    this.camera.position.copy(this.camAt).addScaledVector(off, 30);
    this.camera.lookAt(this.camAt);
    this.camera.left = -this.half.hw; this.camera.right = this.half.hw;
    // portrait: the HUD covers the top, so the hero sits a little below centre and the room fills the lower screen
    const sh = this.half.hw < this.half.hh ? this.half.hh * 0.14 : 0;
    this.camera.top = this.half.hh + sh; this.camera.bottom = -this.half.hh + sh;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
