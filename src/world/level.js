// ============================================================
// LEVEL — orchestrates station construction and exposes game data
// ============================================================
import * as THREE from 'three';
import * as TX from '../core/textures.js';
import { makeMaterials, signMaterial } from './materials.js';
import { buildStructure } from './structure.js';
import { buildHall } from './hall.js';
import { buildPlatforms } from './platforms.js';
import { buildTrains } from './trains.js';
import { SPAWNS, COVERS, ROUTES, SPAWN_ROUTE, PLAYER_SPAWN } from './level-data.js';

export function buildLevel(engine) {
  const scene = engine.scene;
  const group = new THREE.Group();
  group.name = 'estacao';
  scene.add(group);

  const M = makeMaterials();
  const losTargets = [];
  const barrels = [];
  const flickers = [];
  const emergency = [];
  const lights = [];
  const _texCache = {};

  // ---------- helpers de textura ----------
  function signTex(text, fg = '#ffffff', bg = '#123055', opts = {}) {
    const key = `${text}|${fg}|${bg}|${opts.w || 0}|${opts.border === false}`;
    if (_texCache[key]) return _texCache[key];
    const lines = String(text).split('\n');
    const w = opts.w || 512;
    const lineH = opts.lineH || Math.min(120, 460 / lines.length);
    const h = Math.round(lineH * lines.length + 24);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    if (opts.border !== false) {
      x.strokeStyle = opts.borderColor || '#e8e4da';
      x.lineWidth = 6;
      x.strokeRect(8, 8, w - 16, h - 16);
    }
    // tamanho da fonte auto-ajustado
    let size = lineH * 0.58;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (;;) {
      x.font = `800 ${size}px "Segoe UI", Arial`;
      let widest = 0;
      for (const ln of lines) widest = Math.max(widest, x.measureText(ln).width);
      if (widest <= w - 46 || size < 10) break;
      size *= 0.94;
    }
    if (opts.glow) { x.shadowColor = fg; x.shadowBlur = 16; }
    x.fillStyle = fg;
    lines.forEach((ln, i) => {
      x.fillText(ln, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lineH);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    _texCache[key] = t;
    return t;
  }

  // ---------- contexto L ----------
  const L = {
    scene, group, M, barrels, flickers, emergency, lights, losTargets,
    signTex,
    signMat: (tex, glow = 0.5) => signMaterial(tex, glow),
    get clockTex() { return _texCache._clock || (_texCache._clock = TX.clockFace()); },
    get mapTex() { return _texCache._map || (_texCache._map = TX.mapBoard()); },
    get departureTex() { return _texCache._dep || (_texCache._dep = TX.departureBoard()); },
    posterTex: (k) => _texCache['_post' + k] || (_texCache['_post' + k] = TX.poster(k)),

    box(w, h, d, mat, x, y, z, opts = {}) {
      const { collide = true, los = false, cast = false, recv = true,
        ry = 0, rx = 0, rz = 0, parent = null, name } = opts;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = cast;
      mesh.receiveShadow = recv;
      if (name) mesh.name = name;
      (parent || group).add(mesh);
      if (mat && mat.glass) mesh.raycast = () => { }; // balas atravessam vidro
      if (collide) engine.world.addMesh(mesh);
      if (los) losTargets.push(mesh);
      return mesh;
    },

    slab(w, d, topY, x, z, thick, matTop, matSide) {
      const side = matSide || matTop;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, thick, d),
        [side, side, matTop, side, side, side]
      );
      mesh.position.set(x, topY - thick / 2, z);
      mesh.receiveShadow = true;
      group.add(mesh);
      engine.world.addMesh(mesh);
      return mesh;
    },

    plane(w, h, mat, x, y, z, opts = {}) {
      const { rx = 0, ry = 0, rz = 0 } = opts;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      group.add(mesh);
      return mesh;
    },

    sign(tex, w, h, x, y, z, opts = {}) {
      const mat = signMaterial(tex, opts.glow !== undefined ? opts.glow : 0.55);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = opts.ry || 0;
      if (opts.parent) opts.parent.add(mesh); else group.add(mesh);
      return mesh;
    },

    colBox(cx, cy, cz, w, h, d) {
      const box = new THREE.Box3(
        new THREE.Vector3(cx - w / 2, cy - h / 2, cz - d / 2),
        new THREE.Vector3(cx + w / 2, cy + h / 2, cz + d / 2)
      );
      engine.world.addBox3(box);
      return box;
    },

    colBoxLocal(parentGroup, cx, cy, cz, w, h, d) {
      parentGroup.updateWorldMatrix(true, false);
      const v = new THREE.Vector3(cx, cy, cz).applyMatrix4(parentGroup.matrixWorld);
      return L.colBox(v.x, v.y, v.z, w, h, d);
    },

    addLight(l) { lights.push(l); return l; },

    registerFlicker(light, mat) {
      flickers.push({
        light: light || null, mat: mat || null,
        base: light ? light.intensity : 0,
        baseMat: mat ? mat.emissiveIntensity : 0,
        on: true, t: Math.random() * 2,
      });
    },

    registerEmergency(light, mat) {
      emergency.push({ light, mat, baseMat: mat.emissiveIntensity });
    },
  };

  // ---------- construction ----------
  buildStructure(L);
  buildHall(L);
  buildPlatforms(L);
  buildTrains(L);

  // tunnel red light
  const tunnelLight = new THREE.PointLight(0xff3a2a, 6, 9, 2);
  tunnelLight.position.set(-8, 2.7, -21.5);
  group.add(tunnelLight);
  L.addLight(tunnelLight);
  L.box(0.3, 0.14, 0.14, M.redLamp, -8, 3.05, -21.5, { collide: false });

  engine.rays.setTargets(losTargets);

  // ---------- API ----------
  const covers = COVERS.map(c => ({ pos: new THREE.Vector3(c.x, 0, c.z), dir: new THREE.Vector3(c.fx, 0, c.fz) }));
  const routes = ROUTES.map(r => r.map(p => new THREE.Vector3(p[0], 0, p[1])));

  let emT = 0;
  function update(dt, waveActive) {
    // luzes com defeito
    for (const f of flickers) {
      f.t -= dt;
      if (f.t <= 0) {
        f.on = Math.random() < 0.82 ? true : !f.on;
        f.t = f.on ? 0.4 + Math.random() * 3.5 : 0.03 + Math.random() * 0.14;
        const lvl = f.on ? 1 : 0.05;
        if (f.light) f.light.intensity = f.base * lvl;
        if (f.mat) f.mat.emissiveIntensity = f.baseMat * (f.on ? 1 : 0.1);
      }
    }
    // emergency (pulses during waves)
    emT += dt;
    const pulse = waveActive ? (0.55 + 0.45 * Math.sin(emT * 7.5)) : 0;
    for (const e of emergency) {
      e.light.intensity = pulse * 16;
      e.mat.emissiveIntensity = e.baseMat * (0.15 + pulse * 1.6);
    }
  }

  return {
    group, barrels, update,
    spawns: SPAWNS.map(s => ({ ...s, pos: new THREE.Vector3(s.x, s.y, s.z) })),
    spawnRoute: SPAWN_ROUTE,
    covers, routes,
    playerSpawn: PLAYER_SPAWN,
  };
}
