import * as T from "three";
import { createCharacter } from "./character.js";
import { createMap } from "./map.js";
import { BALANCE, ITEMS } from "../data/config.js";
export class World {
  constructor(container, character, map) {
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    container.append(this.renderer.domElement);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(map.palette.sky);
    this.scene.fog = new T.Fog(map.palette.sky, 25, 105);
    this.camera = new T.PerspectiveCamera(53, 1, 0.1, 150);
    this.camera.position.set(0, 6.2, 14.5);
    this.camera.lookAt(0, 1, -12);
    this.scene.add(new T.HemisphereLight(0xffffff, 0x8d977a, 2.4));
    const sun = new T.DirectionalLight(0xfff0d7, 2);
    sun.position.set(-8, 15, 8);
    this.scene.add(sun);
    this.character = createCharacter(character);
    // Read-only diagnostics for model loading and animation acceptance tests.
    Object.defineProperty(this.renderer.domElement, "meloCharacter", {
      get: () => ({
        status: this.character.status,
        animationTime: this.character.root.userData.animationTime || 0,
        metrics: this.character.metrics,
      }),
    });
    this.scene.add(this.character.root);
    this.map = createMap(map);
    this.scene.add(this.map.root);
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
        ctx.fillStyle = kind === "coin" ? "#e7bf50" : ITEMS[kind].color;
        ctx.beginPath();
        ctx.arc(64, 64, 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#294e46";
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
    this.resize();
  }
  label(n) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#faf8eb";
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 308, 30);
    ctx.fill();
    ctx.strokeStyle = "#789782";
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = "#2e514b";
    ctx.font = "bold 170px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(n, 128, 146);
    ctx.font = "22px system-ui";
    ctx.fillStyle = "#789782";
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
  update(game, dt) {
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
    if (active) this.distance += dt * game.speed * 12;
    this.map.update(this.distance);
    this.character.root.position.x = (game.x ?? 1) * 2.3 - 2.3;
    this.character.animate(game.elapsed || 0, active, dt, game.speed || 1);
    this.gates.position.z = -24 * (1 - (game.progress || 0));
    const p = game.pickup;
    Object.values(this.pickupIcons).forEach((icon) => (icon.visible = false));
    this.pickup.visible = !!p && !p.taken;
    if (p) {
      this.pickup.position.set(
        (p.lane - 1) * 2.3,
        0.8,
        -24 * (BALANCE.pickupProgress - (game.progress || 0)),
      );
      this.pickup.material.color.set(
        p.kind === "coin"
          ? 0xe7bf50
          : p.kind === "shield"
            ? 0x8dafce
            : p.kind === "slow"
              ? 0xd3c18a
              : 0xe6a662,
      );
      this.pickup.rotation.y += dt * 2;
      const icon = this.pickupIcons[p.kind];
      if (icon && !p.taken) {
        icon.visible = true;
        icon.position.copy(this.pickup.position);
        icon.position.y = 1.6;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }
}
