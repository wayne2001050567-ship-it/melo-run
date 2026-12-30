import { Backline } from "./instrument.js";
import { FeverTrail } from "./fever.js";
import * as T from "three";
import { createCharacter } from "./character.js";
import { createMap } from "./map.js";
import { themePalette } from "../ui/theme.js";
import { woodDisplayTexture } from "./lobby-wood.js";
import { fitLobbyCamera } from "./lobby-camera.js";
import { RenderQuality } from "./render-quality.js";
import { BALANCE, ITEMS } from "../data/config.js";
export class World {
  constructor(container, character, map) {
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.quality = new RenderQuality({
      deviceRatio: devicePixelRatio,
      mobile: matchMedia("(pointer: coarse)").matches,
    });
    this.renderer.setPixelRatio(this.quality.ratio);
    container.append(this.renderer.domElement);
    this.theme=themePalette();
    this.scene = new T.Scene();
    this.gear = new Backline();
    this.trail = new FeverTrail();
    this.scene.add(this.gear.root, this.trail);
    this.scene.background = new T.Color(map.palette.sky);
    this.scene.fog = new T.Fog(map.palette.sky, 25, 105);
    this.camera = new T.PerspectiveCamera(53, 1, 0.1, 150);
    this.camera.position.set(0, 6.2, 14.5);
    this.camera.lookAt(0, 1, -12);
    this.ambient = new T.HemisphereLight(0xffffff, 0x8d977a, 2.4);
    this.scene.add(this.ambient);
    const sun = new T.DirectionalLight(0xfff0d7, 2);
    sun.position.set(-8, 15, 8);
    this.scene.add(sun);
    this.sun = sun;
    this.characterDefinition = character;
    this.character = createCharacter(character);
    this.characterCache = new Map([[character.id, this.character]]);
    this.lobbyFrames = 0;
    this.presentation = "run";
    this.lobbyEnvironment = {
      sky: 0x30241e,
      ground: 0x50382c,
      hemi: 1.9,
      sun: 2.6,
      sunColor: 0xffd59b,
      fogNear: 25,
      fogFar: 105,
      night: false,
    };
    this.lobbyCamera = new T.PerspectiveCamera(38, 1, 0.1, 30);
    this.lobbyCamera.position.set(0, 1.35, 3.75);
    this.lobbyCamera.lookAt(0, 0.95, 0);
    this.lobbyPlatform = new T.Mesh(
      new T.CylinderGeometry(0.88, 0.92, 0.09, 48),
      new T.MeshLambertMaterial({ color: 0xb38457, map:woodDisplayTexture() }),
    );
    this.lobbyPlatform.position.y = -0.05;
    this.scene.add(this.lobbyPlatform);
    // Read-only diagnostics for model loading and animation acceptance tests.
    Object.defineProperty(this.renderer.domElement, "meloCharacter", {
      get: () => ({
        status: this.character.status,
        animationTime: this.character.root.userData.animationTime || 0,
        metrics: this.character.metrics,
        presentation: this.presentation,
        activeAnimation: this.character.activeAnimation,
        rotationY: this.character.root.userData.visualRotation,
        renderScale: this.character.root.scale.x,
        lobbyFrame: this.lobbyFrame || null,
        lobbyFrames: this.lobbyFrames,
        cachedCharacters: this.characterCache.size,
      }),
    });
    this.scene.add(this.character.root);
    this.mapDefinition = map;
    this.map = null;
    Object.defineProperty(this.renderer.domElement, "meloScene", {
      get: () => ({
        map: this.mapDefinition.id,
        status: this.map?.status || "unloaded",
        metrics: this.map?.metrics || null,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        pixelRatio: this.quality.ratio,
        night: !!this.activeEnvironment?.night,
      }),
    });
    this.gates = new T.Group();
    this.scene.add(this.gates);
    this.disposables = [];
    this.lastQuestion = null;
    this.distance = 0;
    this.pickup = new T.Mesh(
      new T.IcosahedronGeometry(0.38, 0),
      new T.MeshLambertMaterial({ color: 0xe8bd55 }),
    );
    this.scene.add(this.pickup);
    this.pickupIcons = Object.fromEntries(
      ["coin", ...Object.keys(ITEMS)].map((kind) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = kind === "coin" ? this.theme.accent : ITEMS[kind].color;
        ctx.beginPath();
        ctx.arc(64, 64, 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.theme.background;
        ctx.font = "bold 76px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(kind === "coin" ? "●" : ITEMS[kind].symbol, 64, 68);
        const icon = new T.Sprite(
          new T.SpriteMaterial({ map: new T.CanvasTexture(canvas) }),
        );
        icon.scale.set(0.8, 0.8, 1);
        this.scene.add(icon);
        return [kind, icon];
      }),
    );
    this.resize = () => {
      this.camera.aspect = innerWidth / innerHeight;
      // Keep both outer lanes and the whole runner visible on tall phones.
      this.camera.position.z = Math.max(13.5, 6.7 / this.camera.aspect);
      this.camera.lookAt(0, 1, -12);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    };
    window.addEventListener("resize", this.resize);
    window.visualViewport?.addEventListener("resize", this.resize);
    this.resize();
  }
  prepareRun(){
    this.distance=0;
    if(!this.map){this.map=createMap(this.mapDefinition);this.scene.add(this.map.root);}
    return this.map.ready||Promise.resolve();
  }
  setLobbyViewport(element) {
    this.lobbyElement = element;
    this.lobbyFitKey = null;
    if (!element) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0,0,innerWidth,innerHeight);
      this.renderer.setClearColor(this.theme.background);
      this.renderer.clear();
    }
  }
  selectCharacter(def) {
    if (this.characterDefinition.id === def.id) return this.character.ready;
    this.scene.remove(this.character.root);
    this.characterDefinition = def;
    this.character = this.characterCache.get(def.id);
    if (this.character?.status === "fallback") {
      this.character.dispose?.();this.characterCache.delete(def.id);this.character = null;
    }
    if (!this.character) {
      this.character = createCharacter(def);
      this.characterCache.set(def.id, this.character);
    }
    // Keep a bounded two-character cache; only one root enters the scene.
    if (this.characterCache.size > 2) {
      const oldest = [...this.characterCache.keys()].find(id=>id!==def.id);
      this.characterCache.get(oldest).dispose?.();this.characterCache.delete(oldest);
    }
    this.lobbyFitKey = null;
    this.scene.add(this.character.root);
    return this.character.ready;
  }
  renderLobby(dt) {
    this.character.root.scale.setScalar(1);
    this.character.root.position.set(0, 0, 0);
    this.character.animate(0, false, dt, 1);
    this.trail.visible = false;
    this.gear.pose(this.character, this.characterDefinition.id, true);
    if(this.map)this.map.root.visible = false;
    this.gates.visible = false;
    this.pickup.visible = false;
    Object.values(this.pickupIcons).forEach((icon) => (icon.visible = false));
    this.lobbyPlatform.visible = true;
    this.scene.background.set(this.theme.background);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, innerWidth, innerHeight);
    this.renderer.clear();
    const rect = this.lobbyElement?.getBoundingClientRect();
    if (
      !rect ||
      rect.width <= 0 ||
      rect.height <= 0 ||
      rect.bottom < 0 ||
      rect.top > innerHeight
    )
      return;
    const fitKey = `${this.character.root.uuid}:${this.character.status}:${rect.width}:${rect.height}`;
    if (this.lobbyFitKey !== fitKey) {
      const bounds = (this.character.lobbyBounds || new T.Box3().setFromObject(this.character.root,true)).clone();
      bounds.expandByPoint(new T.Vector3(-.92,-.1,-.92));
      bounds.expandByPoint(new T.Vector3(.92,0,.92));
      this.lobbyFrame = fitLobbyCamera(this.lobbyCamera,bounds,rect.width/rect.height);
      this.lobbyFitKey = fitKey;
    }
    this.lobbyFrames++;
    this.renderer.setViewport(
      rect.left,
      innerHeight - rect.bottom,
      rect.width,
      rect.height,
    );
    this.renderer.setScissor(
      Math.max(0, rect.left),
      Math.max(0, innerHeight - rect.bottom),
      Math.min(rect.width, innerWidth),
      Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0),
    );
    this.renderer.setScissorTest(true);
    this.renderer.render(this.scene, this.lobbyCamera);
    this.renderer.setScissorTest(false);
  }
  label(n) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext("2d");
    ctx.fillStyle = this.theme.text;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 308, 30);
    ctx.fill();
    ctx.strokeStyle = this.theme.accent;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = this.theme.background;
    ctx.font = "bold 170px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = String(n);
    if (ctx.measureText(text).width > 212) {
      ctx.font = "bold " + Math.floor(170 * 212 / ctx.measureText(text).width) + "px system-ui";
    }
    ctx.fillText(text, 128, 146, 212);
    ctx.font = "22px system-ui";
    ctx.fillStyle = this.theme.decor;
    ctx.fillText("MELO", 128, 270);
    const texture = new T.CanvasTexture(c);
    this.disposables.push(texture);
    const material = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(1.85, 2.35), material);
    this.disposables.push(material, mesh.geometry);
    return mesh;
  }
  applyEnvironment(lobby) {
    const env = lobby
      ? this.lobbyEnvironment
      : this.map?.environment || this.mapDefinition.environment;
    if (!env) return;
    if (this.lastEnvironment === env) return;
    this.lastEnvironment = env;
    this.activeEnvironment = env;
    this.scene.background.set(env.sky);
    this.scene.fog.color.set(env.sky);
    this.scene.fog.near = env.fogNear;
    this.scene.fog.far = env.fogFar;
    this.ambient.groundColor.set(env.ground);
    this.ambient.intensity = env.hemi;
    this.sun.color.set(env.sunColor);
    this.sun.intensity = env.sun;
    const night = !lobby && env.night;
    if (this.nightHUD !== night) {
      this.nightHUD = night;
      document.querySelector("#app")?.classList.toggle("night-game", night);
    }
  }
  update(game, dt) {
    this.applyEnvironment(game.state === "idle" || game.state === "home");
    const lobby = game.state === "idle" || game.state === "home";
    this.presentation = lobby ? "lobby" : "run";
    this.character.setPresentation?.(this.presentation);
    if (lobby) {
      this.renderLobby(dt);
      return;
    }
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, innerWidth, innerHeight);
    this.character.root.scale.setScalar(this.characterDefinition.runScale || 1);
    if(!this.map)return;
    this.map.root.visible = true;
    this.gates.visible = game.state!=="countdown" && !game.question?.bpm;
    this.lobbyPlatform.visible = false;
    if (game.question !== this.lastQuestion) {
      this.gates.clear();
      this.disposables.forEach((x) => x.dispose());
      this.disposables = [];
      if (game.question)
        game.question.options.forEach((n, i) => {
          const gate = this.label(n);
          gate.position.set((i - 1) * 2.3, 1.5, 0);
          this.gates.add(gate);
        });
      this.lastQuestion = game.question;
    }
    const active = game.state === "running";
    if (game.state !== "countdown") this.distance = game.distance || 0;
    this.map.update(this.distance, this.camera, this.characterDefinition.id);
    this.character.root.position.x = game.state==='countdown'?0:(game.x ?? 1) * 2.3 - 2.3;
    this.character.animate(game.elapsed || 0, active, dt, game.speed || 1);
    this.gear.pose(this.character, this.characterDefinition.id, false);
    this.trail.update(game, this.character.root, this.sun, this.activeEnvironment.sun);
    this.gates.position.z = -24 * (1 - (game.progress || 0));
    const p = game.pickup;
    Object.values(this.pickupIcons).forEach((icon) => (icon.visible = false));
    this.pickup.visible = game.state!=='countdown'&&!!p && !p.taken;
    if (p) {
      this.pickup.position.set(
        (p.lane - 1) * 2.3,
        0.8,
        -24 * (BALANCE.pickupProgress - (game.progress || 0)),
      );
      this.pickup.material.color.set(
        p.kind === "coin"
          ? 0xd5a34d
          : p.kind === "slow"
              ? 0xd3c18a
              : 0xe6a662,
      );
      this.pickup.rotation.y += dt * 2;
      const icon = this.pickupIcons[p.kind];
      if (icon && !p.taken && game.state!=='countdown') {
        icon.visible = true;
        icon.position.copy(this.pickup.position);
        icon.position.y = 1.6;
      }
    }
    this.renderer.render(this.scene, this.camera);
    if (this.quality.observe(dt, active))
      this.renderer.setPixelRatio(this.quality.ratio);
  }
}
