// Cây cà chua thủ tục (procedural tomato plant): thân, lá kép, chùm hoa vàng, quả xanh -> đỏ.
// update(days, health) đặt lại kích thước / màu theo tuổi cây (ngày phát triển) và sức khỏe.
import * as THREE from 'three';

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function leafletGeometry() {
  // lá chét hình bầu dục, mép răng cưa nhẹ, cong xuống ở đầu
  const sh = new THREE.Shape(); const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = Math.PI * t;
    const w = Math.sin(a) * (0.42 + 0.08 * Math.cos(9 * a)) * (1 - 0.25 * t);
    const p = [w, t];
    i === 0 ? sh.moveTo(...p) : sh.lineTo(...p);
  }
  for (let i = n; i >= 0; i--) { const t = i / n, a = Math.PI * t; sh.lineTo(-Math.sin(a) * (0.42 + 0.08 * Math.cos(9 * a + 1)) * (1 - 0.25 * t), t); }
  const g = new THREE.ShapeGeometry(sh, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, -0.25 * y * y - 0.12 * x * x); }
  g.rotateX(-Math.PI / 2); // nằm trên mặt phẳng XZ, mũi lá hướng -Z
  g.computeVertexNormals();
  return g;
}
function starGeometry() {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.35 : 1, a = (i / 10) * Math.PI * 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(r, 0); }
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g;
}

const GEO = {};
function geo() {
  if (GEO.leaf) return GEO;
  GEO.leaf = leafletGeometry();
  GEO.star = starGeometry();
  GEO.stem = new THREE.CylinderGeometry(0.7, 1, 1, 6, 1).translate(0, 0.5, 0);
  GEO.fruit = new THREE.SphereGeometry(1, 14, 10).scale(1, 0.86, 1);
  GEO.calyx = starGeometry().scale(0.6, 1, 0.6);
  GEO.coty = new THREE.SphereGeometry(1, 8, 4).scale(1, 0.15, 0.35);
  return GEO;
}

export class TomatoPlant extends THREE.Group {
  constructor(seed = 1, scale = 1) {
    super();
    this.name = 'tomato';
    const g = geo(), R = rnd(seed * 7919 + 13);
    this.k = 0.0105 * scale;                     // chiều dài một đốt thân khi trưởng thành (m)
    this.mat = {
      stem: new THREE.MeshStandardMaterial({ color: 0x4f8a33, roughness: 0.8 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x2f6f2c, roughness: 0.75, side: THREE.DoubleSide }),
      leafOld: new THREE.MeshStandardMaterial({ color: 0x3d7a2c, roughness: 0.7, side: THREE.DoubleSide }),
      flower: new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0x5a4000, roughness: 0.5, side: THREE.DoubleSide }),
      calyx: new THREE.MeshStandardMaterial({ color: 0x3b7a2a, side: THREE.DoubleSide }),
    };
    this.nodes = [];
    const N = 10;
    for (let i = 0; i < N; i++) {
      const stem = new THREE.Mesh(g.stem, this.mat.stem); this.add(stem);
      const node = { stem, born: i * 2.4, yaw: i * 2.4 + R() * 0.5, lean: (R() - 0.5) * 0.25, leaf: null, truss: null };
      // lá kép: cuống + 5-7 lá chét
      const leaf = new THREE.Group(); this.add(leaf);
      const petiole = new THREE.Mesh(g.stem, this.mat.stem); leaf.add(petiole);
      const leaflets = [];
      const nl = 5 + (R() < 0.5 ? 2 : 0);
      for (let j = 0; j < nl; j++) {
        const m = new THREE.Mesh(g.leaf, i < 3 ? this.mat.leafOld : this.mat.leaf);
        const t = j === nl - 1 ? 1 : 0.3 + 0.6 * Math.floor(j / 2) / Math.max(1, Math.floor((nl - 1) / 2));
        const side = j === nl - 1 ? 0 : j % 2 ? 1 : -1;
        leaflets.push({ m, t, side, s: (j === nl - 1 ? 1.0 : 0.75 + 0.2 * R()) });
        leaf.add(m);
      }
      node.leaf = { g: leaf, petiole, leaflets, len: (2.6 + R() * 0.6) * this.k * 1.4 };
      // chùm hoa / quả ở các đốt 4, 6, 8
      if (i >= 4 && i % 2 === 0) {
        const tr = new THREE.Group(); this.add(tr);
        const ped = new THREE.Mesh(g.stem, this.mat.stem); tr.add(ped);
        const items = [];
        const nf = 3 + Math.floor(R() * 3);
        for (let f = 0; f < nf; f++) {
          const fl = new THREE.Mesh(g.star, this.mat.flower);
          const fr = new THREE.Mesh(g.fruit, new THREE.MeshStandardMaterial({ color: 0x5aa02c, roughness: 0.35, metalness: 0.0 }));
          const cx = new THREE.Mesh(g.calyx, this.mat.calyx);
          tr.add(fl, fr, cx);
          items.push({ fl, fr, cx, off: f * 0.5 + R() * 0.6, a: (f / nf) * Math.PI * 1.6 - 0.8, d: 0.35 + 0.65 * (f / nf), size: 0.85 + R() * 0.3 });
        }
        node.truss = { g: tr, ped, items, born: 9 + (i - 4) * 1.6 };
      }
      this.nodes.push(node);
    }
    // lá mầm (cotyledons)
    this.coty = [new THREE.Mesh(g.coty, this.mat.leaf), new THREE.Mesh(g.coty, this.mat.leaf)];
    this.add(...this.coty);
    this.ripe = 0; this.fruits = 0;
    this.update(10, { yellow: 0, droop: 0 });
  }

  update(days, health = { yellow: 0, droop: 0 }) {
    const k = this.k, droop = health.droop || 0, yellow = health.yellow || 0;
    const green = new THREE.Color(0x2c6a2a), yel = new THREE.Color(0xc8b43a), brown = new THREE.Color(0x8a7a3a);
    this.mat.leaf.color.copy(green).lerp(yel, yellow * 0.85).lerp(brown, droop * 0.25);
    this.mat.leafOld.color.copy(green).lerp(yel, Math.min(1, yellow + 0.25 + droop * 0.3));
    // trục thân: tích lũy chiều cao, ngả nhẹ theo lean, rũ khi khô
    const p = new THREE.Vector3(0, 0, 0);
    let ripe = 0, fruits = 0, flowers = 0;
    const stemR = 0.0011 + 0.0011 * sm(0, 30, days);
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      const grow = sm(n.born, n.born + 4, days);
      const len = k * grow * (i === 0 ? 1.6 : 1);
      const vis = grow > 0.01;
      n.stem.visible = vis;
      const dir = new THREE.Vector3(Math.sin(n.yaw) * n.lean, 1, Math.cos(n.yaw) * n.lean).normalize();
      if (droop > 0.4 && i > 6) dir.x += (droop - 0.4) * 0.8;
      dir.normalize();
      n.stem.position.copy(p);
      n.stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const r = stemR * (1 - i / this.nodes.length * 0.55);
      n.stem.scale.set(r, Math.max(len, 1e-5), r);
      p.addScaledVector(dir, len);
      // lá
      const L = n.leaf, lg = sm(n.born + 0.5, n.born + 6, days);
      L.g.visible = lg > 0.02;
      if (L.g.visible) {
        L.g.position.copy(p);
        const tilt = 0.75 - 0.35 * (i / 10) - droop * 1.25 - yellow * 0.2;   // góc nâng lá (rad)
        L.g.rotation.set(0, n.yaw, 0);
        L.g.rotateX(tilt);
        const ll = L.len * lg;
        L.petiole.scale.set(r * 0.45, ll, r * 0.45);
        L.petiole.rotation.set(-Math.PI / 2, 0, 0);   // cuống dọc -Z cục bộ
        for (const f of L.leaflets) {
          const s = 0.013 * f.s * lg * (1 - droop * 0.15) * (1.15 - i * 0.02);
          f.m.scale.set(s, s, s * 1.5);
          f.m.position.set(0, 0, -ll * f.t);
          f.m.rotation.set(-droop * 0.9 * f.t, f.side * 1.05 + (f.side ? 0 : 0), 0);
          if (f.side) f.m.rotateY(f.side * 0.1);
        }
      }
      // chùm hoa/quả
      const T = n.truss;
      if (T) {
        const tg = sm(T.born, T.born + 2, days);
        T.g.visible = tg > 0.02 && vis;
        if (T.g.visible) {
          T.g.position.copy(p);
          T.g.rotation.set(0, n.yaw + Math.PI, 0);
          T.g.rotateX(-0.9 - droop * 0.3);
          const pl = 0.022 * tg;
          T.ped.scale.set(0.0007, pl, 0.0007); T.ped.rotation.set(0, 0, 0);
          for (const it of T.items) {
            const tb = T.born + it.off;
            const bloom = sm(tb, tb + 1.5, days) * (1 - sm(tb + 4, tb + 5, days));
            const fruitG = sm(tb + 4, tb + 11, days);
            const rip = sm(tb + 12, tb + 18, days);
            const pos = new THREE.Vector3(Math.sin(it.a) * 0.008 * it.d, pl * (0.45 + 0.55 * it.d), Math.cos(it.a) * 0.004);
            it.fl.visible = bloom > 0.02;
            it.fl.position.copy(pos); it.fl.scale.setScalar(0.0042 * bloom);
            it.fl.rotation.set(0.9, 0, 0);
            it.fr.visible = fruitG > 0.02;
            const fr = 0.006 * it.size * (0.15 + 0.85 * fruitG) * (1 - droop * 0.1);
            it.fr.position.copy(pos).add(new THREE.Vector3(0, -fr * 0.9, 0));
            it.fr.scale.setScalar(fr);
            // xanh -> cam -> đỏ
            const c = it.fr.material.color;
            c.setHex(0x5aa02c);
            if (rip > 0) c.lerp(new THREE.Color(0xf08a24), Math.min(1, rip * 2)).lerp(new THREE.Color(0xd8231b), Math.max(0, rip * 2 - 1));
            it.cx.visible = it.fr.visible;
            it.cx.position.copy(it.fr.position).add(new THREE.Vector3(0, fr * 0.85, 0)); it.cx.scale.setScalar(fr * 0.9);
            if (it.fr.visible) fruits++;
            if (rip > 0.75) ripe++;
            if (it.fl.visible) flowers++;
          }
        }
      }
    }
    this.height = p.y;
    const cg = 1 - sm(8, 14, days);
    this.coty.forEach((c, j) => { c.visible = cg > 0.02 && days > 0.2; c.position.set(0, Math.min(0.012, k * 1.2), 0); c.rotation.set(0, j * Math.PI, 0); c.scale.setScalar(0.007 * Math.max(0.3, cg)); c.translateX(0.006); });
    this.ripe = ripe; this.fruits = fruits; this.flowers = flowers;
    this.stage = days < 6 ? 'Cây con (seedling)' : days < 10 ? 'Sinh trưởng (vegetative)' : flowers && !fruits ? 'Ra hoa (flowering)' : ripe ? 'Quả chín (ripening)' : fruits ? 'Đậu quả (fruit set)' : 'Sinh trưởng (vegetative)';
  }
}
