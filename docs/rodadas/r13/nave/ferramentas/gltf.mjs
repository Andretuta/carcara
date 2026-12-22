import fs from 'fs'; import path from 'path';
for (const d of ['island_tree_02','jacaranda_tree','pachira_aquatica_01','fern_02','boulder_01']) {
  const dir='E:/nave/projeto/assets/modelos/'+d, f=fs.readdirSync(dir).find(x=>x.endsWith('.gltf')); if(!f){ console.log(d,'sem gltf',fs.readdirSync(dir).join(' ')); continue; }
  const g=JSON.parse(fs.readFileSync(path.join(dir,f)));
  console.log('==',d,'nós',g.nodes.length,'malhas',g.meshes.length,'texturas',g.images?.map(i=>i.uri).join(' '));
  for(const m of g.meshes){ for(const p of m.primitives){ const I=g.accessors[p.indices], P=g.accessors[p.attributes.POSITION]; console.log('  ',m.name,'tris',(I.count/3)|0,'verts',P.count,'mat',g.materials[p.material]?.name,g.materials[p.material]?.alphaMode||'','min',P.min.map(v=>v.toFixed(2)).join(','),'max',P.max.map(v=>v.toFixed(2)).join(',')); } }
  console.log('  nós:',g.nodes.slice(0,8).map(n=>(n.name||'')+(n.translation?' t'+n.translation.map(v=>v.toFixed(1)):'')+(n.scale?' s'+n.scale.map(v=>v.toFixed(2)):'')).join(' | '));
}