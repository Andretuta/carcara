// Mata: árvores instanciadas com cartões de folha. O nível de detalhe é sorteado a cada amostra, então a troca vira transição suave.
import { THREE, u, textura, semente, limita, mist, suave, passeMat } from './nucleo.js';
import { remenda, G_SOMBRA } from './sombra.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), BASE = 'assets/mata/';
const DIST = [80, 210, 560, 1500];           // alcance de cada nível (m); depois disso, copa inteira como casca
const NF = { A: [[24000, 1], [8500, 1.5], [3000, 2.3], [900, 3.7]], B: [[46000, 1], [14000, 1.6], [4000, 2.6], [1000, 4.4]] };

const GIRO = `in vec4 iA,iB; in float aAo; out float vAo; flat out float vSem; uniform float uT; uniform vec4 uSopro;
vec3 giro(vec3 p){ return vec3(iB.x*p.x+iB.y*p.z,p.y,-iB.y*p.x+iB.x*p.z); }
vec3 lugar(vec3 p,float mv){ vec3 w=giro(p*vec3(1.,iB.z,1.))*iA.w+iA.xyz; float f=iB.w*40.+dot(p,vec3(3.1,1.7,2.3)); w+=vec3(sin(uT*1.7+f),.4*sin(uT*2.6+f*1.3),cos(uT*1.4+f*.8))*.07*mv;
  vec3 e=w-uSopro.xyz; float k=uSopro.w*exp(-dot(e.xz,e.xz)/520.)*mv; return w+(normalize(vec3(e.x,-6.,e.z))*(.9+.6*sin(uT*19.+f*5.))+vec3(sin(uT*31.+f*9.),0.,cos(uT*27.+f*7.))*.3)*k; }`;
const TOM = `vec3 tomArv(float s){ float a=fract(s*7.31),b=fract(s*13.7),c=fract(s*29.3); vec3 t=mix(vec3(.62,.92,.62),vec3(1.25,1.1,.62),a*a)*mix(.55,1.15,b); return mix(t,vec3(.62,.8,.72),step(.86,c)*.7); }`;

// geometria com cartões: f = lista de [centro, u, v, uv0, uv1, ao], n primeiros, aumentados k vezes
function cartoes(f, campos, n, k, c, dobra, raio) {
  n = Math.min(n, f.length / campos); const P = new Float32Array(n * 12), N = new Float32Array(n * 12), T = new Float32Array(n * 8), A = new Float32Array(n * 4), I = new Uint32Array(n * 6), a = V(0, 0, 0), b = V(0, 0, 0), nm = V(0, 0, 0), e = V(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const o = i * campos; a.set(f[o + 3], f[o + 4], f[o + 5]); b.set(f[o + 6], f[o + 7], f[o + 8]); let x = f[o], y = f[o + 1], z = f[o + 2], u0 = f[o + 9], v0 = 1 - f[o + 10], u1 = f[o + 11], v1 = 1 - f[o + 12];
    if (dobra) { const lb = dobra; b.normalize().multiplyScalar(-lb); a.addScaledVector(b, -a.dot(b) / (lb * lb)).normalize().multiplyScalar(lb); x += b.x * .7; y += b.y * .7; z += b.z * .7; u0 = v0 = 0; u1 = v1 = 1; }
    a.multiplyScalar(k); b.multiplyScalar(k); nm.crossVectors(a, b).normalize(); e.set((x - c[0]) / raio, (y - c[1]) / raio + .35, (z - c[2]) / raio); const r = e.length(); e.normalize(); if (nm.dot(e) < 0) nm.negate(); nm.multiplyScalar(.28).addScaledVector(e, .9).normalize();
    for (let j = 0; j < 4; j++) { const s = j & 1 ? 1 : -1, t = j & 2 ? 1 : -1, q = i * 4 + j; P[q * 3] = x + a.x * s + b.x * t; P[q * 3 + 1] = y + a.y * s + b.y * t; P[q * 3 + 2] = z + a.z * s + b.z * t; N[q * 3] = nm.x; N[q * 3 + 1] = nm.y; N[q * 3 + 2] = nm.z; T[q * 2] = s > 0 ? u1 : u0; T[q * 2 + 1] = t > 0 ? v1 : v0; A[q] = f[o + 13] * (.62 + .5 * ((i * .61803398875) % 1)); }
    I.set([0, 1, 2, 2, 1, 3].map((j) => i * 4 + j), i * 6);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('aAo', new THREE.BufferAttribute(A, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// copa distante: esfera deformada pelo contorno medido da árvore
function casca(J, h) {
  const [A, E] = J.casca, nx = 11, ny = 6, P = [], N = [], T = [], O = [], I = []; const H = (a, e) => { a = ((a % A) + A) % A; e = limita(e, 0, E - 1); const i = Math.floor(a), j = Math.min(E - 2, Math.floor(e)), f = a - i, g = e - j, q = (y, x) => h[y * A + x % A]; return mist(mist(q(j, i), q(j, i + 1), f), mist(q(j + 1, i), q(j + 1, i + 1), f), g); };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const ph = mist(-.7, PI / 2, j / ny), th = i / nx * 2 * PI - PI, r = H((th / (2 * PI) + .5) * A - .5, (ph / PI + .5) * E - .5) * .97, d = [Math.cos(th) * Math.cos(ph), Math.sin(ph), Math.sin(th) * Math.cos(ph)]; P.push(J.centro[0] + d[0] * r, J.centro[1] + d[1] * r, J.centro[2] + d[2] * r); N.push(d[0], d[1] + .3, d[2]); T.push(i / nx * 5, j / ny * 2.4); O.push(mist(.3, 1, suave(-.5, .8, ph))); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aAo', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); return g;
}
// palmeira: tronco e folhas arqueadas com folíolos
function palmeira(nf, nl, sem = 3) {
  const R = semente(sem), P = [], N = [], T = [], O = [], I = [], H = 15, quad = (a, b, c, d, n, uv, o) => { const i = P.length / 3; for (const q of [a, b, c, d]) P.push(q.x, q.y, q.z); for (let k = 0; k < 4; k++) { N.push(n.x, n.y, n.z); T.push(uv, .5); O.push(o); } I.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
  const lt = nl > 6 ? 9 : 5; for (let j = 0; j < (nl > 6 ? 12 : 2); j++) for (let i = 0; i < lt; i++) { const M = nl > 6 ? 12 : 2, q = (a, y) => { const r = mist(.2, .12, y / H), t = a / lt * 2 * PI; return V(Math.cos(t) * r + .25 * Math.sin(y / H * 2.5), y, Math.sin(t) * r); }, y0 = H * j / M, y1 = H * (j + 1) / M, n = V(Math.cos((i + .5) / lt * 2 * PI), .1, Math.sin((i + .5) / lt * 2 * PI)); quad(q(i, y0), q(i + 1, y0), q(i, y1), q(i + 1, y1), n, .75, .6); }
  const topo = V(.25 * Math.sin(2.5), H, 0);
  for (let f = 0; f < nf; f++) { const az = f * 2.39996 + R() * .3, sob = mist(1.25, -.35, Math.pow(f / nf, .8)) + (R() - .5) * .2, L = mist(3.6, 4.6, R()), dir = V(Math.cos(az), 0, Math.sin(az)), lado = V(-dir.z, 0, dir.x);
    const pt = (s) => topo.clone().addScaledVector(dir, L * s * Math.cos(sob * .7) * (1 - .12 * s)).add(V(0, L * (Math.sin(sob) * s - 1.0 * s * s * (.9 + .25 * Math.cos(sob))), 0));
    for (let i = 0; i < nl; i++) { const s = mist(.12, .98, (i + .5) / nl), p = pt(s), tg = pt(s + .02).sub(pt(s - .02)).normalize(), cl = L * .26 * Math.sin(Math.min(1, s * 1.25 + .15) * PI * .82 + .25), w = L * .42 / nl * (nl > 6 ? 1 : 2);
      for (const d of [-1, 1]) { const o = lado.clone().multiplyScalar(d).addScaledVector(tg, .55).add(V(0, -.38 - .25 * R(), 0)).normalize(), a = p.clone().addScaledVector(tg, -w / 2), b = p.clone().addScaledVector(tg, w / 2), q = p.clone().addScaledVector(o, cl), n = tg.clone().cross(o).multiplyScalar(d > 0 ? -1 : 1).normalize(); if (n.y < 0) n.negate(); n.add(V(0, .5, 0)).normalize(); quad(a, b, q.clone().addScaledVector(tg, -w * .12), q.clone().addScaledVector(tg, w * .12), n, .25, mist(.55, 1, s)); } }
    if (nl > 6) for (let i = 0; i < 10; i++) { const a = pt(i / 10), b = pt((i + 1) / 10), l = lado.clone().multiplyScalar(.035 * (1 - i / 11)); quad(a.clone().sub(l), a.clone().add(l), b.clone().sub(l), b.clone().add(l), V(0, 1, 0), .75, .8); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aAo', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); return g;
}

export class Mata {
  // arv: Float32Array com 8 números por árvore: x, y, z, escala, giro, esticaY, semente, espécie (0 A, 1 B, 2 palmeira)
  static async cria(nuc, so, arv, { max = [90, 700, 5200, 26000, 160000] } = {}) {
    const m = new Mata(); m.nuc = nuc; m.arv = arv; m.n = arv.length / 8; m.obj = new THREE.Group(); m.somb = new THREE.Scene(); m.uT = u(0); m.uSopro = u(new THREE.Vector4(0, -1e4, 0, 0)); m.uSolE = u(V(1, 1, 1)); m.uSolV = u(V(0, 1, 0)); m.niv = [[], [], []]; m.uFlor = u(1);
    const T = (a, o) => textura(BASE + a, nuc, o), M = (d, a, o) => textura(`assets/modelos/${d}/textures/${a}_4k.jpg`, nuc, o);
    const [cA, nA, cB, nB, trA, trB, trBn] = await Promise.all([T('folhaA.webp', { srgb: true, repete: true }), T('folhaA_n.jpg'), T('folhaB.webp', { srgb: true }), T('folhaB_n.jpg'), M('island_tree_02', 'island_tree_02_diff', { srgb: true }), M('jacaranda_tree', 'jacaranda_tree_trunk_diff', { srgb: true }), M('jacaranda_tree', 'jacaranda_tree_trunk_nor_gl')]);
    const px = new THREE.DataTexture(new Uint8Array([88, 118, 44, 255, 112, 104, 92, 255]), 2, 1); px.colorSpace = THREE.SRGBColorSpace; px.needsUpdate = true; const pn = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); pn.needsUpdate = true;
    const U = { uT: m.uT, uSopro: m.uSopro };
    const folha = (map, nor, k, corte = 1) => { const uni = { ...U, tNF: u(nor), uSolE: m.uSolE, uSolV: m.uSolV, uFlor: m.uFlor };
      return remenda(new THREE.MeshStandardMaterial({ map, roughness: .62, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .9 }), so, { chave: 'fl' + k, uniforms: uni, vtxCab: GIRO + '\nin float aMv;', vtx: `transformed=lugar(position,${k === 'C' ? 'smoothstep(12.,20.,position.y)' : '1.'}); vAo=aAo; vSem=iB.w; vNormal=normalize(mat3(viewMatrix)*giro(normal));`,
        cab: `in float vAo; flat in float vSem; uniform sampler2D tNF; uniform vec3 uSolE,uSolV; uniform float uFlor; ${TOM}`,
        cor: `${corte ? `if(diffuseColor.a<.18+.6*fract(sIgn(gl_FragCoord.xy)+uSJ.x)) discard; diffuseColor.a=1.;` : ''} ${k === 'casca' ? 'diffuseColor.rgb=mix(vec3(.008,.014,.004),diffuseColor.rgb,smoothstep(.1,.7,diffuseColor.a)); diffuseColor.a=1.;' : ''}
          { float fl=step(.9875,fract(vSem*91.7))*uFlor; vec3 cf=fract(vSem*57.3)<.62?vec3(.86,.52,.015):vec3(.62,.17,.36); float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb*tomArv(vSem),cf*(.35+l*4.),fl); }`,
        norm: `normal=normalize(vNormal); { vec2 nn=texture(tNF,vMapUv).xy*2.-1.; vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv); float dt=s0.x*s1.y-s0.y*s1.x; vec3 a=q0*s1.y-q1*s0.y,b=-q0*s1.x+q1*s0.x; if(abs(dt)>1e-16){ a=normalize(a)*sign(dt); b=normalize(b)*sign(dt); normal=normalize(normal+(a*nn.x+b*nn.y)*1.1); } }`,
        ao: 'reflectedLight.indirectDiffuse*=vAo; reflectedLight.indirectSpecular*=vAo*vAo*.45; reflectedLight.directSpecular*=vAo*.4; reflectedLight.directDiffuse*=mix(.45,1.,vAo);',
        depois: 'outgoingLight+=diffuseColor.rgb*vec3(1.25,1.1,.35)*uSolE*gSomb*pow(max(dot(-normal,uSolV)*.6+.4,0.),2.)*.17*vAo;' }); };
    const sombra = (map, corte = 1, k = '1.') => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...U, map: u(map) }, vertexShader: GIRO + `\nout vec2 vT; void main(){ vT=uv; vAo=aAo; vSem=iB.w; gl_Position=projectionMatrix*viewMatrix*vec4(lugar(position,${k}),1.); }`, fragmentShader: `uniform sampler2D map; in vec2 vT; out vec4 o; void main(){ ${corte ? 'if(texture(map,vT).a<.4) discard;' : ''} o=vec4(1); }` });
    const pau = (map, nor, k) => remenda(new THREE.MeshStandardMaterial({ map, roughness: .9 }), so, { chave: 'pau' + k, uniforms: { ...U }, vtxCab: GIRO, vtx: 'transformed=lugar(position,0.); vAo=aAo; vSem=iB.w; vNormal=normalize(mat3(viewMatrix)*giro(normal));', cab: 'in float vAo; flat in float vSem;', cor: 'diffuseColor.rgb*=mix(vec3(.75,.68,.55),vec3(1.05),fract(vSem*31.));', ao: 'reflectedLight.indirectDiffuse*=.45;' });
    const poe = (esp, l, gs, cap) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); const N = { a, b, n: 0, cap, g: gs.map((x) => x[0]) }; for (const [g, mat, ms] of gs) { g.setAttribute('iA', a); g.setAttribute('iB', b); const q = new THREE.Mesh(g, mat); q.frustumCulled = false; m.obj.add(q); if (ms) { const s = new THREE.Mesh(g, ms); s.frustumCulled = false; m.somb.add(s); } } m.niv[esp][l] = N; };
    const mf = [folha(cA, nA, 'A'), folha(cB, nB, 'B')], ms = [sombra(cA), sombra(cB)], mC = folha(cA, nA, 'casca', 0), sC = sombra(cA, 0);
    for (const [e, nome] of [[0, 'copaA'], [1, 'copaB']]) {
      const J = await (await fetch(BASE + nome + '.json')).json(), B = await (await fetch(BASE + nome + '.bin')).arrayBuffer(), F = new Float32Array(B, 0, J.folhas * J.campos), h = new Float32Array(B, J.oCasca, J.casca[0] * J.casca[1]), raio = h.reduce((a, b) => a + b) / h.length; m['info' + e] = { J, raio };
      const lista = NF[nome[4]]; const mad = J.partes.map((p) => { const g = new THREE.InstancedBufferGeometry(), v = new Float32Array(B, p.oV, p.nV * 8); for (let i = 7; i < v.length; i += 8) v[i] = 1 - v[i]; const ib = new THREE.InterleavedBuffer(v, 8); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6)); g.setAttribute('aAo', new THREE.BufferAttribute(new Float32Array(p.nV).fill(1), 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(B, p.oI, p.nI), 1)); return g; });
      const pm = pau(e ? trB : trA, null, e), ps = sombra(null, 0, '0.');
      lista.forEach(([n, k], l) => { const g = [[cartoes(F, J.campos, n, k, J.centro, e ? 0 : .082, raio), mf[e], ms[e]]]; if (l === 0) g.push([mad[0], pm, ps], [mad[1], pm, ps]); if (l === 1) g.push([mad[2], pm, ps]); poe(e, l, g, max[l]); });
      poe(e, 4, [[casca(J, h), mC, sC]], max[4]);
    }
    const mP = folha(px, pn, 'C', 0), sP = sombra(px, 0); [[22, 34], [18, 18], [13, 6], [9, 3]].forEach(([a, b], l) => poe(2, l, [[palmeira(a, b), mP, sP]], max[l])); m.niv[2][4] = m.niv[2][3];
    return m;
  }
  // escolhe árvores e níveis. planos: frustum ou null; reg: { c, r } limita a um círculo (sombra); am: semente do sorteio
  escolhe(cam, planos, am = 0, reg = null, grosso = 1) {
    const A = this.arv, c = cam.position, N = this.niv; for (const e of N) for (const l of e) l.n = 0; const ph = (am * .61803398875) % 1;
    for (let i = 0, o = 0; i < this.n; i++, o += 8) {
      const x = A[o], y = A[o + 1], z = A[o + 2], s = A[o + 3], e = A[o + 7], h = e === 2 ? 20 * s : (e ? 19 * s : 3.4 * s), R = h * .85;
      if (planos) { let f = 0; for (let k = 0; k < 5; k++) { const p = planos[k]; if (p.normal.x * x + p.normal.y * (y + h * .5) + p.normal.z * z + p.constant < -R) { f = 1; break; } } if (f) continue; }
      if (reg) { const dx = x - reg.c.x, dz = z - reg.c.z; if (dx * dx + dz * dz > reg.r * reg.r) continue; }
      const dx = x - c.x, dy = y + h * .6 - c.y, dz = z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * grosso * (.86 + .28 * ((A[o + 6] * 77.7 + ph) % 1)); let l = d < DIST[0] ? 0 : d < DIST[1] ? 1 : d < DIST[2] ? 2 : d < DIST[3] ? 3 : 4; if (e === 2 && d > 2600) continue;
      const q = N[e][l]; if (q.n >= q.cap) continue; const k = q.n++ * 4, a = q.a.array, b = q.b.array; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = s; b[k] = Math.cos(A[o + 4]); b[k + 1] = Math.sin(A[o + 4]); b[k + 2] = A[o + 5]; b[k + 3] = A[o + 6];
    }
    const visto = new Set(); for (const e of N) for (const q of e) { if (visto.has(q)) continue; visto.add(q); q.a.clearUpdateRanges(); q.a.addUpdateRange(0, q.n * 4); q.b.clearUpdateRanges(); q.b.addUpdateRange(0, q.n * 4); q.a.needsUpdate = q.b.needsUpdate = true; for (const g of q.g) g.instanceCount = q.n; }
  }
  frustum(cam) { cam.updateMatrixWorld(true); const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), THREE.WebGLCoordinateSystem, true); return f.planes; }
  tempo(t) { this.uT.value = t; }
}