// ============================================================
// LAST TRAIN — main boot
// ============================================================
import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Input } from './core/input.js';
import { AudioSys } from './core/audio.js';
import { buildLevel } from './world/level.js';
import { Player } from './player/player.js';
import { WeaponSystem } from './player/weapons.js';
import { Game } from './game/game.js';
import { createEnemyModel } from './enemies/enemy.js';

const $ = (id) => document.getElementById(id);

function setLoad(pct, msg) {
  $('load-fill').style.width = pct + '%';
  if (msg) $('load-msg').textContent = msg;
}
function frame() {
  return new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
}

async function boot() {
  try {
    setLoad(8, 'Turning on the floodlights...');
    await frame();

    const engine = new Engine($('app'));

    setLoad(22, 'Building Central Station...');
    await frame();
    const level = buildLevel(engine);

    setLoad(58, 'Preparing the arsenal...');
    await frame();
    const input = new Input(engine.renderer.domElement);
    const audio = new AudioSys();
    const player = new Player(engine, input, audio, engine.effects);
    const weapons = new WeaponSystem(engine, input, audio, engine.effects, player);

    setLoad(80, 'Activating the defense protocol...');
    await frame();
    const game = new Game(engine, input, audio, player, weapons, level);

    engine.addUpdater((dt) => game.update(dt));

    setLoad(92, 'Compiling shaders...');
    await frame();

    // ---- warmup: avoids hitches on first shot / first wave ----
    // (shader programs compile on each material's first render;
    //  dynamic lights must be in the scene from the start to avoid recompiles)
    const P = new THREE.Vector3(0, -300, 0);
    engine.effects.tracer(P, new THREE.Vector3(0, -299.4, 0), 0xffffff);
    engine.effects.impact(P, new THREE.Vector3(0, 1, 0), 'world');
    engine.effects.impact(P, new THREE.Vector3(0, 1, 0), 'metal');
    engine.effects.ejectShell(P, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), -300);
    engine.effects.muzzleFlash(P, new THREE.Vector3(0, 0, 1), 0xffd9a0);
    engine.effects.bloodBurst(P, new THREE.Vector3(0, 0, 1));
    const warmModels = ['grunt', 'rusher', 'heavy'].map(t => {
      const m = createEnemyModel(t);
      m.root.position.copy(P);
      engine.scene.add(m.root);
      return m;
    });
    const warmLaser = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position',
        new THREE.BufferAttribute(new Float32Array(6), 3)),
      new THREE.LineBasicMaterial({ color: 0xff3322 }));
    warmLaser.frustumCulled = false;
    engine.scene.add(warmLaser);
    // compileAsync spreads compilation across frames (avoids blocking the main
    // thread behind the loading bar); synchronous fallback if unsupported
    try {
      if (engine.renderer.compileAsync) {
        await engine.renderer.compileAsync(engine.scene, engine.camera);
        await engine.renderer.compileAsync(weapons.viewScene, weapons.viewCamera);
      } else {
        engine.renderer.compile(engine.scene, engine.camera);
        engine.renderer.compile(weapons.viewScene, weapons.viewCamera);
      }
    } catch (e) { /* continue without precompilation */ }
    for (const m of warmModels) engine.scene.remove(m.root);
    engine.scene.remove(warmLaser);
    engine.renderOnce();
    engine.start();

    setLoad(100, 'Ready');
    await frame();
    $('loading').classList.add('done');
    setTimeout(() => { const l = $('loading'); if (l) l.remove(); }, 700);
    game._screen('menu-main');

    // debug access
    window.__ULTIMO = { engine, game, level, player, weapons, input, audio };
  } catch (err) {
    console.error(err);
    setLoad(100, 'ERRO: ' + (err && err.message ? err.message : err));
    $('load-msg').style.color = '#ff5f52';
  }
}

boot();
