// ============================================================
// COLLISION — static AABB world + capsule/circle resolution
// ============================================================
import * as THREE from 'three';

export class CollisionWorld {
  constructor() {
    this.boxes = [];      // { box: Box3 }
    this._tmp = new THREE.Vector3();
  }

  addBox3(box) {
    this.boxes.push({ box });
    return box;
  }

  // adiciona collider a partir de um mesh (usa bounding box em mundo)
  addMesh(mesh) {
    mesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(mesh);
    this.boxes.push({ box });
    return box;
  }

  removeBox(box) {
    const i = this.boxes.findIndex(b => b.box === box);
    if (i >= 0) this.boxes.splice(i, 1);
  }

  // resolves horizontal position of a cylinder (feet at pos) against boxes
  resolve(feet, radius, height) {
    // ignora caixas cujo topo está na altura de degrau que o corpo consegue
    // subir (mesmo limite do groundY grounded=0.5) — sem isso a escada vira
    // parede: o degrau 2–3 à frente tem topo ~0.29 acima dos pés e o resolve
    // o tratava como muro, travando o jogador na base da escada
    const y0 = feet.y + 0.5;
    const y1 = feet.y + height - 0.1;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const { box } of this.boxes) {
        if (box.max.y <= y0 || box.min.y >= y1) continue;
        // closest point of the circle on the XZ plane
        const cx = Math.max(box.min.x, Math.min(feet.x, box.max.x));
        const cz = Math.max(box.min.z, Math.min(feet.z, box.max.z));
        const dx = feet.x - cx, dz = feet.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          const push = (radius - d) / d;
          feet.x += dx * push;
          feet.z += dz * push;
        } else {
          // center inside box: push out along the least-penetration axis
          const pxl = feet.x - box.min.x, pxr = box.max.x - feet.x;
          const pzl = feet.z - box.min.z, pzr = box.max.z - feet.z;
          const m = Math.min(pxl, pxr, pzl, pzr);
          if (m === pxl) feet.x = box.min.x - radius;
          else if (m === pxr) feet.x = box.max.x + radius;
          else if (m === pzl) feet.z = box.min.z - radius;
          else feet.z = box.max.z + radius;
        }
        moved = true;
      }
      if (!moved) break;
    }
    return feet;
  }

  // ground height at (x,z) considering reachable tops
  groundY(x, z, feetY, maxUp = 0.001) {
    let best = -Infinity;
    for (const { box } of this.boxes) {
      if (x < box.min.x - 0.05 || x > box.max.x + 0.05) continue;
      if (z < box.min.z - 0.05 || z > box.max.z + 0.05) continue;
      const top = box.max.y;
      if (top <= feetY + maxUp && top > best) best = top;
    }
    return best;
  }

  // top of "step" obstacles (climbable) in the movement direction
  stepTop(x, z, feetY, maxStep) {
    let best = -Infinity;
    for (const { box } of this.boxes) {
      if (x < box.min.x || x > box.max.x) continue;
      if (z < box.min.z || z > box.max.z) continue;
      const top = box.max.y;
      if (top > feetY + 0.02 && top <= feetY + maxStep && top > best) best = top;
    }
    return best;
  }

  // is the point inside any solid box? (useful for safe spawns)
  pointInside(p) {
    for (const { box } of this.boxes) {
      if (p.x > box.min.x && p.x < box.max.x &&
          p.z > box.min.z && p.z < box.max.z &&
          p.y > box.min.y && p.y < box.max.y) return true;
    }
    return false;
  }
}

// ---------- raycast against world solids ----------
export class WorldRays {
  constructor() {
    this.ray = new THREE.Raycaster();
    this.ray.near = 0.05;
    this.targets = [];   // solid meshes (walls, structures)
    this._dir = new THREE.Vector3();
  }

  setTargets(list) { this.targets = list; }

  // returns distance to first obstacle (or Infinity)
  blockDistance(origin, dir, far) {
    this.ray.set(origin, dir);
    this.ray.far = far;
    const hits = this.ray.intersectObjects(this.targets, false);
    return hits.length ? hits[0].distance : Infinity;
  }

  hasLOS(a, b) {
    this._dir.subVectors(b, a);
    const dist = this._dir.length();
    if (dist < 0.001) return true;
    this._dir.divideScalar(dist);
    return this.blockDistance(a, this._dir, dist - 0.15) === Infinity;
  }
}
