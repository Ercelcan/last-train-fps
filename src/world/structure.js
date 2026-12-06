// ============================================================
// STRUCTURE — floors, walls, roofs, boundary walls, tunnel and skyline
// ============================================================
import * as THREE from 'three';

export function buildStructure(L) {
  const { M } = L;

  // ---------- general floor / asphalt ----------
  L.box(170, 0.4, 120, M.asphalt, 0, -1.39, 0, { collide: false, recv: true, name: 'asfalto' });

  // ---------- lajes (pisos) ----------
  L.slab(42.4, 20.9, 0, 0, 20.2, 1.4, M.hallFloor);          // hall
  L.slab(12.4, 10.4, 0, -27.2, 15.1, 1.4, M.wcFloor);        // anexo WC
  L.slab(12.4, 10.4, 0, 27.2, 15.1, 1.4, M.maintFloor);      // maintenance annex
  L.slab(68, 14, 0, 0, 3, 1.3, M.platFloor);                 // plataforma 1
  L.slab(68, 7, 0, 0, -13, 1.3, M.plat2Floor);               // plataforma 2
  L.slab(68, 5.5, -1.15, 0, -6.75, 0.3, M.ballast, M.concSide); // leito da via
  L.slab(5, 7, 0, -8, -21.2, 1.3, M.conc);                   // tunnel floor

  // ---------- forros ----------
  L.plane(42, 20.5, M.ceiling, 0, 5.58, 20.2, { rx: Math.PI / 2 });
  L.plane(12, 10, M.ceilingDark, -27.2, 3.58, 15.1, { rx: Math.PI / 2 });
  L.plane(12, 10, M.ceilingDark, 27.2, 3.78, 15.1, { rx: Math.PI / 2 });

  // ---------- telhados ----------
  L.slab(42.8, 21.3, 5.95, 0, 20.3, 0.35, M.concSide);       // hall
  L.slab(12.8, 10.8, 3.95, -27.2, 15.1, 0.35, M.concSide);   // WC
  L.slab(12.8, 10.8, 4.15, 27.2, 15.1, 0.35, M.concSide);    // maintenance
  // vigas do hall (teto exposto industrial)
  for (let z = 12; z <= 30; z += 3) {
    L.box(42, 0.4, 0.22, M.metalDark, 0, 5.35, z, { collide: false, cast: false });
  }
  L.box(0.3, 0.5, 20.5, M.metalDark, -10, 5.3, 20.2, { collide: false });
  L.box(0.3, 0.5, 20.5, M.metalDark, 10, 5.3, 20.2, { collide: false });

  // ---------- parede sul do hall (z≈10.2) com 3 passagens ----------
  const hw = M.wall;
  // segmentos cheios
  L.box(4, 6, 0.4, hw, -19, 3, 10.2, { los: true });
  L.box(6.5, 6, 0.4, hw, -6.75, 3, 10.2, { los: true });
  L.box(6.5, 6, 0.4, hw, 6.75, 3, 10.2, { los: true });
  L.box(4, 6, 0.4, hw, 19, 3, 10.2, { los: true });
  // vergas sobre as passagens
  L.box(7, 2.6, 0.4, hw, -13.5, 4.7, 10.2, { los: true });
  L.box(7, 2.6, 0.4, hw, 0, 4.7, 10.2, { los: true });
  L.box(7, 2.6, 0.4, hw, 13.5, 4.7, 10.2, { los: true });
  // metal framing of the passages
  for (const cx of [-13.5, 0, 13.5]) {
    L.box(0.18, 3.4, 0.5, M.metalMid, cx - 3.5, 1.7, 10.2, { collide: false });
    L.box(0.18, 3.4, 0.5, M.metalMid, cx + 3.5, 1.7, 10.2, { collide: false });
    L.box(7.2, 0.18, 0.5, M.metalMid, cx, 3.42, 10.2, { collide: false });
  }

  // ---------- paredes leste/oeste do hall (x=±21.2) ----------
  // oeste: porta z[13,17]
  L.box(0.4, 6, 3, M.wall, -21.2, 3, 11.5, { los: true });
  L.box(0.4, 6, 14, M.wall, -21.2, 3, 24, { los: true });
  L.box(0.4, 2.8, 4, M.wall, -21.2, 4.6, 15, { los: true });
  // leste: porta z[13,17]
  L.box(0.4, 6, 3, M.wall, 21.2, 3, 11.5, { los: true });
  L.box(0.4, 6, 14, M.wall, 21.2, 3, 24, { los: true });
  L.box(0.4, 2.8, 4, M.wall, 21.2, 4.6, 15, { los: true });

  // ---------- parede norte (z≈30.45) ----------
  L.box(68.5, 7.4, 0.5, M.wall, 0, 2.5, 30.45, { los: true });

  // ---------- anexos: paredes externas ----------
  // WC (oeste): x=-33.2 e z=20.2
  L.box(0.4, 3.6, 10.4, M.wallTile, -33.2, 1.8, 15.1, { los: true });
  L.box(12.8, 3.6, 0.4, M.wallTile, -27.2, 1.8, 20.2, { los: true });
  // maintenance (east): x=33.2 and z=20.2
  L.box(0.4, 3.8, 10.4, M.wall, 33.2, 1.9, 15.1, { los: true });
  L.box(12.8, 3.8, 0.4, M.wall, 27.2, 1.9, 20.2, { los: true });
  // sul dos anexos (z≈10.2) com portas
  L.box(3, 3.6, 0.4, M.wallTile, -31.5, 1.8, 10.2, { los: true });   // WC seg A
  L.box(6, 3.6, 0.4, M.wallTile, -24, 1.8, 10.2, { los: true });     // WC seg B
  L.box(3, 1, 0.4, M.wallTile, -28.5, 3.1, 10.2, { los: true });     // WC verga
  L.box(5, 3.6, 0.4, M.wall, 23.5, 1.8, 10.2, { los: true });        // MANUT seg A
  L.box(4, 3.6, 0.4, M.wall, 31, 1.8, 10.2, { los: true });          // MANUT seg B
  L.box(3, 1, 0.4, M.wall, 27.5, 3.1, 10.2, { los: true });          // MANUT verga

  // ---------- muros de limite ----------
  L.box(0.5, 6.2, 48.5, M.conc, -34.25, 1.9, 6.45, { los: true });   // oeste
  L.box(0.5, 6.2, 48.5, M.conc, 34.25, 1.9, 6.45, { los: true });    // leste
  // south z≈-17.55 with tunnel gate x[-10,-6]
  L.box(24.5, 5.7, 0.5, M.conc, -22.25, 1.65, -17.55, { los: true });
  L.box(40.5, 5.7, 0.5, M.conc, 14.25, 1.65, -17.55, { los: true });
  L.box(4.5, 1.5, 0.5, M.conc, -8, 3.75, -17.55, { los: true });
  // gate framing
  L.box(0.25, 3.2, 0.6, M.metalDark, -10.1, 1.6, -17.55, { collide: false });
  L.box(0.25, 3.2, 0.6, M.metalDark, -5.9, 1.6, -17.55, { collide: false });
  L.box(4.6, 0.25, 0.6, M.metalDark, -8, 3.15, -17.55, { collide: false });
  // red lamp over the gate
  L.box(0.5, 0.18, 0.3, M.redLamp, -8, 3.45, -17.3, { collide: false });

  // ---------- tunnel (south of the gate) ----------
  L.box(0.5, 4.6, 6.9, M.concSide, -10.25, 1.1, -21, { los: true });
  L.box(0.5, 4.6, 6.9, M.concSide, -5.75, 1.1, -21, { los: true });
  L.slab(5, 7.4, 3.55, -8, -21.2, 0.4, M.concSide);
  L.box(4.6, 4.6, 0.5, M.concSide, -8, 1.1, -24.4, { los: true }); // tunnel end

  // ---------- skyline ao fundo (cidade noturna) ----------
  buildSkyline(L);

  // ---------- yellow danger stripes at the tunnel end ----------
  L.box(4.4, 0.06, 0.5, M.hazard, -8, 0.03, -18.2, { collide: false });
}

function buildSkyline(L) {
  // textura de janelas acesas
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#05070c'; x.fillRect(0, 0, 128, 256);
  for (let gy = 0; gy < 32; gy++) for (let gx = 0; gx < 16; gx++) {
    if (Math.random() < 0.24) {
      const warm = Math.random() < 0.75;
      x.fillStyle = warm ? `rgba(255,${170 + Math.random() * 60 | 0},90,${0.5 + Math.random() * 0.5})`
                         : `rgba(120,190,255,${0.4 + Math.random() * 0.4})`;
      x.fillRect(gx * 8 + 2, gy * 8 + 2, 4, 5);
    }
  }
  const wt = new THREE.CanvasTexture(c);
  wt.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: wt, emissiveMap: wt, emissive: 0xffffff, emissiveIntensity: 0.9,
    color: 0x1a2030, roughness: 1, fog: true,
  });
  const rand = (a, b) => a + Math.random() * (b - a);
  // rows to the south (visible through gate/tunnel) and on the flanks
  for (let i = 0; i < 14; i++) {
    const w = rand(6, 16), h = rand(8, 30), d = rand(6, 14);
    const px = rand(-70, 70), pz = rand(-58, -38);
    L.box(w, h, d, mat, px, h / 2 - 1.2, pz, { collide: false, los: false });
  }
  for (let i = 0; i < 6; i++) {
    const w = rand(6, 14), h = rand(6, 22), d = rand(6, 14);
    const side = i % 2 ? 1 : -1;
    L.box(w, h, d, mat, side * rand(48, 72), h / 2 - 1.2, rand(-30, 24), { collide: false });
  }
}
