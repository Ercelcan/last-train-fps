// ============================================================
// ENGINE — renderer, scene, camera, night sky, lights, post-processing
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { skyGradient } from './textures.js';
import { CollisionWorld, WorldRays } from './collision.js';
import { Effects } from './effects.js';

export class Engine {
  constructor(container) {
    this.container = container;
    this.quality = 1;

    // renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // cena
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0d16, 0.0135);

    // camera
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 400);
    this.camera.position.set(0, 1.7, 20);
    // a câmera precisa estar na cena para que luzes filhas (lanterna) sejam renderizadas
    this.scene.add(this.camera);

    // ambiente (reflexos suaves)
    const skyTex = skyGradient();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.envRT = pmrem.fromEquirectangular(skyTex);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();

    // sky: gradient sphere + stars + moon
    this._buildSky();

    // luzes base
    this.hemi = new THREE.HemisphereLight(0x2a3550, 0x1a1410, 0.68);
    this.scene.add(this.hemi);

    this.moon = new THREE.DirectionalLight(0x8fa8d8, 0.85);
    this.moon.position.set(-45, 60, -30);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    const sc = this.moon.shadow.camera;
    sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55;
    sc.near = 5; sc.far = 160;
    this.moon.shadow.bias = -0.0006;
    this.moon.shadow.normalBias = 0.02;
    this.scene.add(this.moon);
    this.scene.add(this.moon.target);

    // sistemas
    this.world = new CollisionWorld();
    this.rays = new WorldRays();
    this.effects = new Effects(this.scene, this.world);

    // post-processing
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.65, 0.82
    );
    this.composer.addPass(this.bloom);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    window.addEventListener('resize', () => this.resize());

    // loop
    this._clock = new THREE.Clock();
    this._updaters = [];
    this._running = false;
  }

  _buildSky() {
    // gradiente noturno
    const geo = new THREE.SphereGeometry(300, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x03050c) },
        mid: { value: new THREE.Color(0x0d1526) },
        horizon: { value: new THREE.Color(0x2c2a3e) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main(){
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon;
        varying vec3 vPos;
        void main(){
          float h = normalize(vPos).y;
          vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.22, h));
          col = mix(col, top, smoothstep(0.2, 0.7, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.skyDome = new THREE.Mesh(geo, mat);
    this.scene.add(this.skyDome);

    // estrelas
    const N = 900;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * Math.PI * 0.48 + 0.05;
      const r = 280;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({
      color: 0xcfd8ff, size: 0.9, sizeAttenuation: true, fog: false,
      transparent: true, opacity: 0.8, depthWrite: false,
    }));
    this.scene.add(this.stars);

    // lua (sprite)
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, 'rgba(235,240,255,1)');
    g.addColorStop(0.28, 'rgba(220,228,250,0.9)');
    g.addColorStop(0.4, 'rgba(160,180,230,0.25)');
    g.addColorStop(1, 'rgba(120,140,200,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const moonTex = new THREE.CanvasTexture(c);
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, fog: false, depthWrite: false, transparent: true,
    }));
    this.moonSprite.position.set(-170, 190, -130);
    this.moonSprite.scale.setScalar(34);
    this.scene.add(this.moonSprite);
  }

  setQuality(q) {
    this.quality = q;
    const dpr = [0.75, 1.0, 1.5][q] * Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(Math.min(dpr, q === 0 ? 1 : 2));
    this.renderer.shadowMap.enabled = q >= 1;
    this.moon.castShadow = q >= 1;
    this.bloom.enabled = q >= 1;
    this.bloom.strength = q >= 2 ? 0.5 : 0.38;
    this.effects.setQuality(q);
    this.scene.traverse((o) => { if (o.isMesh) o.material.needsUpdate = false; });
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  addUpdater(fn) { this._updaters.push(fn); }

  start() {
    if (this._running) return;
    this._running = true;
    this._clock.start();
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(this._clock.getDelta(), 0.05);
      for (const u of this._updaters) u(dt);
      this.effects.update(dt, this.camera);
      this.skyDome.position.copy(this.camera.position);
      this.stars.position.copy(this.camera.position);
      this.composer.render();
      if (this.onPostRender) this.onPostRender();
    };
    loop();
  }

  renderOnce() { this.composer.render(); }
}
