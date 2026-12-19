// Hậu xử lý GLB từ app/tools/step-to-glb.mjs cho web/: gộp lưới theo chi tiết cấp 1, tách chậu/lá, giản lược, nén meshopt.
// npm i @gltf-transform/core@4.1.1 @gltf-transform/functions@4.1.1 @gltf-transform/extensions@4.1.1 meshoptimizer
// node --max-old-space-size=6144 glb-postprocess.mjs raw.glb ../models/greenhouse.glb 0.5 0.001
import fs from 'node:fs';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, join, simplify, dedup, prune, meshopt, flatten } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
const [inp, out, ratio='0.5', err='0.0015'] = process.argv.slice(2);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(inp);
const scene = doc.getRoot().listScenes()[0];
const top = scene.listChildren()[0].listChildren()[0];
const fix = (s) => s.replace('C?m_quat_heater','Cum_quat_heater').replace(/^n\?p$/,'nap').replace('c?c d?ng','coc dong');
let k = 0; const used = new Map();
for (const c of top.listChildren()) {
  let nm = fix(c.getName()); if (nm.startsWith('hexagon')) nm = nm.includes('M4') ? 'oc_M4' : 'oc_M3';
  const cnt = (used.get(nm) || 0) + 1; used.set(nm, cnt); if (cnt > 1) nm = nm + '_' + cnt;
  c.setName(nm);
  if (nm.startsWith('B10')) {
    const pot = doc.createNode('chau'), leaf = doc.createNode('la');
    for (const n of c.listChildren()) { const b = getBounds(n); (b.max[0]-b.min[0] > 0.07 ? pot : leaf).addChild(n); }
    c.addChild(pot); c.addChild(leaf);
    for (const g of [pot, leaf]) for (const n of g.listChildren()) n.setName('m');
  } else for (const n of c.listChildren()) n.setName(nm + '__m');
}
await doc.transform(weld({ tolerance: 0.0001 }), join({ keepNamed: false }), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: +err }), dedup(), prune());
// name joined nodes after their parent; drop empty
let tris = 0;
scene.traverse((n) => { const m = n.getMesh(); if (m) { const p = n.getParentNode(); n.setName((p?.getName() || 'x') + '__mesh'); m.setName(p?.getName()); for (const pr of m.listPrimitives()) tris += pr.getIndices().getCount() / 3; } });
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
const names = []; top.listChildren().forEach((c) => names.push(c.getName() + ' ' + c.listChildren().map(x=>x.getName()).join(',')));
fs.writeFileSync(out + '.parts.txt', names.join('\n'));
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB', tris, 'tris');
