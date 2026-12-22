// Amazônia ao amanhecer: dossel visto de cima, rio espelhado entre as margens, névoa atravessada pelo sol e garças.
import { THREE, curva, suave, mist, semente, tremor, limita, pulso, textura, u, passeMat } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { G_SOMBRA, remenda } from '../sombra.js';
import { G_ATM, G_LUZSOL } from '../ceu.js';
import { Mata } from '../mata.js';
import { ALT } from '../arvores.js';

// ---------- relevo e rio
const hs = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const rv = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mist(mist(hs(i, j), hs(i + 1, j), f), mist(hs(i, j + 1), hs(i + 1, j + 1), f), g); };
const fbm = (x, z, n = 4) => { let s = 0, a = .5, m = 0; for (let i = 0; i < n; i++) { s += a * rv(x, z); m += a; a *= .5; x = x * 2.03 + 17.1; z = z * 2.03 + 9.2; } return s / m; };
export const rio = (z) => 105 * Math.sin(z / 540 + .2) + 48 * Math.sin(z / 236 + 1.3) + 9 * Math.sin(z / 71), larg = (z) => 46 + 12 * Math.sin(z / 303 + 2) + 5 * Math.sin(z / 88);
const drio = (z) => (rio(z + 1) - rio(z - 1)) / 2;
export const margem = (x, z) => { const d = drio(z); return Math.abs(x - rio(z)) / Math.sqrt(1 + d * d) - larg(z) + (fbm(x / 26, z / 26, 2) - .5) * 9; };   // distância à água (m), negativa dentro do rio
export const chao = (x, z, d = margem(x, z)) => d < 0 ? Math.max(-7, d * .3) : 2.6 * suave(0, mist(3, 13, rv(z / 75, x > rio(z) ? 3.5 : 9.5)), d) + (fbm(x / 60, z / 60, 3) - .3) * 4 * suave(4, 60, d) + (fbm(x / 1450 + 4.2, z / 1450 + 1.7, 5) - .28) * 210 * suave(60, 2300, d) + 26 * fbm(x / 330, z / 330, 3) * suave(20, 500, d);

// espécies (índices de ID em arvores.js): 0 dossel, 1 altas, 2 palmeiras, 3 emergente, 4 embaúba, 5 árvore seca, 6 arbusto, 7 capim, 8 tronco caído, 9 raízes, 10 cortina de cipó
function planta() {
  const R = semente(11), a = [], poe = (x, y, z, s, e, est = 1, gi = R() * 6.2832) => a.push(x, y, z, s, gi, est * mist(.88, 1.14, R()), R(), e);
  const voo = (x, z) => z > -600 && z < 460 && Math.abs(x - (194 + z * .24)) < 52;   // corredor do plano rente às copas: sem emergentes nem árvore seca
  const faixa = (x0, x1, z0, z1, p, longe) => { for (let z = z0; z < z1; z += p) for (let x = x0; x < x1; x += p) {
    const X = x + (R() - .5) * p * .9, Z = z + (R() - .5) * p * .9; if (longe && Math.abs(X - rio(Z)) < 900 && Z > -5200) continue; if (!longe && Math.abs(X - rio(Z)) >= 900) continue;
    const d = margem(X, Z); if (d < 6) continue; const y = chao(X, Z, d) - .3, r = R(), m = fbm(X / 210 + 9, Z / 210, 2), cl = fbm(X / 88 + 31, Z / 88 + 5, 2), alt = mist(.82, 1.14, suave(.3, .7, fbm(X / 330 + 2, Z / 330 + 8, 2))) * mist(.86, 1, suave(8, 60, d)) * (longe ? 1.16 : 1);
    if (cl > .735 && d > 24) { // clareira: pioneiras, moitas, um tronco caído
      if (r < .34) poe(X, y, Z, mist(.65, 1.15, R()), 4); else if (r < .80) { poe(X, y, Z, mist(1, 2.1, R()), 6); if (!longe) poe(X + 4 * R(), y, Z + 4 * R(), mist(1, 2, R()), 7); } else if (r < .86) poe(X, y, Z, mist(.7, 1.1, R()), voo(X, Z) ? 6 : 5); else if (r < .92) poe(X, y + .3, Z, mist(1, 1.6, R()), 8); else poe(X, y, Z, mist(3, 5, R()), 0); continue; }
    if (r > .9915 && d > 14 && !voo(X, Z)) poe(X, y, Z, mist(.82, 1.14, R()), 3);
    else if (r > .985 && !voo(X, Z)) poe(X, y, Z, mist(.8, 1.15, R()), 5);
    else if (r < .035 + .12 * suave(60, 8, d) + .1 * suave(.62, .75, m)) poe(X, y, Z, mist(.95, 1.45, R()), 2);
    else if (r < .06 + .05 * suave(.66, .73, cl) + .06 * suave(30, 8, d)) poe(X, y, Z, mist(.9, 1.3, R()), 4);
    else if (r < .42) poe(X, y - .6, Z, mist(.92, 1.42, R()) * alt, 1, 1.06);
    else poe(X, y - .6, Z, mist(5.6, 9, R()) * alt, 0, 1.05); } };
  faixa(-1300, 1300, -5200, 700, 9.4, false); faixa(-6500, 6500, -11500, 700, 15, true);
  // beira do rio: capim e raízes na água, moitas pendentes, cipós na borda da copa, árvores novas e sub-bosque fechado atrás
  for (let z = -4600; z < 640; z += 1.5) for (const s of [-1, 1]) {
    const h = Math.sqrt(1 + drio(z) ** 2), ux = -s / h, uz = s * drio(z) / h, em = (q) => [rio(z) - ux * (larg(z) + q) * 1, z - uz * q], pe = (q, k, e, dy = 0, est = 1, gi) => { const [X, Z] = em(q), d = margem(X, Z); poe(X, chao(X, Z, d) + dy, Z, k, e, est, gi); return d; }, ag = Math.atan2(-uz, ux), fr = Math.atan2(ux, uz), ab = rv(z / 34, s * 3 + 20), g = rv(z / 19 + 40, s * 5 + 7);
    if (g > .52 && R() < .8) pe(mist(-1.6, 1.6, R()), mist(.8, 1.5, R()), 7, -.05); if (g < .46 && R() < .34) pe(mist(.6, 2.2, R()), mist(.8, 1.25, R()), 9, -.35, 1, ag + (R() - .5) * .5);
    if (R() < .85) pe(mist(.8, 4.5, R()), mist(.8, 1.7, R()) * mist(.75, 1.25, ab), 6, -.35); if (R() < .6) pe(mist(3, 9, R()), mist(1.2, 2.4, R()), 6, -.2);
    if (R() < .30) pe(mist(4, 11, R()), mist(1.9, 3.6, R()), 0, -.4); if (R() < .10) pe(mist(4, 12, R()), mist(.55, 1.0, R()), R() < .5 ? 4 : 2, -.2);
    if (ab > .45 && R() < .30) { const [X, Z] = em(mist(4.5, 8, R())); poe(X, chao(X, Z) + mist(.5, 6, R()), Z, mist(.9, 1.7, R()), 10, 1, fr + (R() - .5) * .6); }
    if (R() < .55) pe(mist(9, 26, R()), mist(1.2, 2.6, R()), 6, -.2); if (R() < .16) pe(mist(12, 30, R()), mist(2.2, 4.2, R()), 0, -.4); if (R() < .017) pe(mist(.5, 3, R()), mist(.8, 1.35, R()), 8, .55, 1, ag + (R() - .3) * 1.1);
  }
  return new Float32Array(a);
}

// altura das copas numa grade de 12 m, para o voo nunca furar uma árvore
function alturas(a) { const g = new Map(); for (let i = 0; i < a.length; i += 8) { const e = a[i + 7], h = a[i + 1] + ALT[e] * a[i + 3] * a[i + 5], k = Math.round(a[i] / 12) * 4096 + Math.round(a[i + 2] / 12); if (!(g.get(k) > h)) g.set(k, h); } return (x, z, r = 2) => { let m = 0; const I = Math.round(x / 12), J = Math.round(z / 12); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) m = Math.max(m, g.get((I + i) * 4096 + J + j) || 0); return m; }; }
// rota sobre as copas: máximo móvel suavizado + folga
function rasante(H, xz, dur, folga) { const n = 160, m = Array.from({ length: n + 1 }, (_, i) => { const [x, z] = xz(i / n * (dur + 2) - 1); return H(x, z); }), d = m.map((_, i) => Math.max(...m.slice(Math.max(0, i - 9), i + 10))), s = d.map((_, i) => { let q = 0, w = 0; for (let j = -18; j <= 18; j++) { const k = Math.exp(-j * j / 90); q += k * d[limita(i + j, 0, n)]; w += k; } return q / w + folga; }); return (t) => { const u = limita((t + 1) / (dur + 2) * n, 0, n - .001), i = Math.floor(u); return mist(s[i], s[i + 1], u - i); }; }

export const NEB = `float ruV(vec3 q){ return textureLod(uRuido,q,0.).r; }
float densNeb(vec3 p){ float y=max(p.y-uNebY.w*smoothstep(150.,3000.,length(p.xz-uCam.xz))*18.,0.); float a=ruV(vec3(p.x*.0011+uTempo*.0012,.21,p.z*.0011)), b=ruV(vec3(p.x*.0046+uTempo*.004,p.y*.004+.4,p.z*.0046)), c=textureLod(uDet,vec3(p.x*.013+uTempo*.01,p.y*.016-uTempo*.003,p.z*.013),0.).g;
  float m=smoothstep(.36,.78,a*.62+b*.5)*(.35+1.1*smoothstep(.25,.75,c)); return uNebY.x*exp(-y/uNebY.y)*(.25+1.9*m)+uNebY.z*exp(-y/160.); }`;
export const VIS = `${G_SOMBRA} uniform vec4 uNebY; float visSol(vec3 p){ vec4 q=uSM1*vec4(p,1.); vec3 a=q.xyz*.5+.5; if(uSV.y>0.&&a.x>.004&&a.y>.004&&a.x<.996&&a.y<.996&&q.z<1.) return step(textureLod(uS1,a.xy,0.).r,q.z+uSV.y); q=uSM2*vec4(p,1.); a=q.xyz*.5+.5; if(uSV.z>0.&&a.x>.004&&a.y>.004&&a.x<.996&&a.y<.996&&q.z<1.) return step(textureLod(uS2,a.xy,0.).r,q.z+uSV.z); return 1.; }`;

const F_AGUA = `precision highp float; in vec3 vP; out vec4 o; uniform sampler2D tRef; uniform samplerCube uAmb; uniform mat4 uMR; uniform vec3 uCam,uSolV,uSolE,uNebC,uNavP; uniform float uT,uNavK,uNavV; uniform highp sampler3D uDet; ${G_SOMBRA}
vec2 gr(vec2 p,float e,vec2 v){ vec2 q=p*e+v*uT; float h=.01; float a=textureLod(uDet,vec3(q,.13+uT*.011),0.).a; return vec2(textureLod(uDet,vec3(q+vec2(h,0),.13+uT*.011),0.).a-a,textureLod(uDet,vec3(q+vec2(0,h),.13+uT*.011),0.).a-a)/h; }
void main(){ vec3 V=uCam-vP; float d=length(V); V/=d; float f=1./(1.+d*d*2e-5);
  vec2 s=gr(vP.xz,.012,vec2(.006,.01))*.012+gr(vP.xz,.05,vec2(-.02,.03))*.016+gr(vP.xz.yx,.19,vec2(.05,.03))*.013*f;
  // sulco e ondas do jato sob a nave
  vec2 e=vP.xz-uNavP.xz; float at=e.y, l=abs(e.x-0.), w=5.+max(at,0.)*.16; float k=uNavK*exp(-max(at,0.)/90.)*smoothstep(-9.,3.,at); s+=k*(gr(vP.xz,.35,vec2(.3,.9))*.06+vec2(sign(e.x)*sin((l-uT*9.)*2.1)*.12*exp(-pow((l-w)/5.,2.)),0.))*(exp(-pow(l/(w*1.6),2.))+exp(-pow((l-w)/4.,2.)));
  vec3 n=normalize(vec3(-s.x,1.,-s.y)); float c=max(dot(n,V),.02), F=.02+.98*pow(1.-c,5.);
  vec4 q=uMR*vec4(vP,1.); vec2 uv=q.xy/q.w+n.xz*vec2(.9,1.6)*(.35+.65*smoothstep(0.,60.,d))*.55; vec4 R=vec4(0); for(int i=0;i<3;i++) R+=texture(tRef,clamp(uv+vec2(0.,float(i-1)*.0016),.001,.999))/3.;
  vec3 r=reflect(-V,n); r.y=abs(r.y); vec3 ceu=textureLod(uAmb,vec3(-r.x,r.y,r.z),.5).rgb; vec3 refl=R.rgb+ceu*(1.-clamp(R.a,0.,1.));
  float sb=sombraSol(vP); vec3 H=normalize(V+uSolV); float a2=pow(.045+.05*k,4.), nh=dot(n,H), D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)); vec3 br=uSolE*sb*D*.02/(4.*max(c*.5,.05))*max(dot(n,uSolV),0.);
  vec3 fundo=vec3(.010,.0075,.0035)*(uSolE*.25*sb+ceu)+k*.05*(uSolE*.2*sb+ceu*.5); o=vec4(mix(fundo,refl,F)+min(br,vec3(60.)),0.); }`;

const LUZ = { sol: dirSol(9.5, -21), E: V(20, 18.6, 16.6), mie: 2.2, nv: [[1.6, 4.2, .34, 1], [2, 0, 5, 1.1], [.9, 0, 0, 1]] };
export const PLANOS = {
  dossel: {   // rente às copas, câmera atrás e acima; o rio aparece à frente
    ...LUZ, ob: 1 / 90, imagem: { expo: .7, contraste: 1.24, satur: 1.18, bloom: .06 }, neb: [.0042, 17, .00012, 1], dur: 8, pot: .9, farol: 0,
    prep: (P, H) => { P.x = curva([[0, 250], [3, 200], [6, 120], [8, 66]]); P.z = (t) => 330 - 92 * t; P.y = rasante(H, (t) => [P.x(t), P.z(t)], 8, 9); P.rl = curva([[0, .05], [2.2, .3], [4.4, .42], [6.6, -.1], [8, -.32]]); },
    nave: (t, P) => V(P.x(t), P.y(t), P.z(t)), rol: (t, P) => P.rl(t),
    cam: (t, n, P) => { const k = suave(0, 8, t); return { p: V(P.x(t - .4) + mist(17, -13, k), P.y(t - .3) + mist(15, 8, k), n.p.z + mist(46, 37, k)), a: n.p.clone().add(V(mist(-10, 2, k), mist(-3, 1, k), -40)), fov: mist(50, 46, k) }; },
  },
  rio: {   // dentro da cabine, a poucos metros da água
    ...LUZ, cabine: true, refl: 1, ob: 1 / 90, imagem: { expo: .8, contraste: 1.22, satur: 1.18, bloom: .06 }, neb: [.0030, 13, .0001, 1], dur: 8,
    pos: (t) => { const z = -330 - 78 * t; return V(rio(z) * .82 + rio(z - 50) * .18, 9.5 - 2.6 * suave(0, 3, t) + .4 * Math.sin(t * 1.1), z); }, rol: (t) => { const z = -330 - 78 * t; return limita(-(rio(z + 34) - 2 * rio(z) + rio(z - 34)) * .062, -.62, .62); },
    olha: (t) => [limita((rio(-330 - 78 * t - 150) - rio(-330 - 78 * t)) * -.0011, -.2, .2), -.10, 0], fov: 62, trem: .5, est: (t, k) => ({ pot: .78, lugar: 'Amazônia', rota: { lon: -58, lat: -6, graus: 17, nlon: -60.4, nlat: -2.9 } }),
  },
  espelho: {   // ao lado do motor, com o rio espelhado passando atrás
    ...LUZ, refl: 1, ob: 1 / 100, imagem: { expo: .74, contraste: 1.24, satur: 1.18, bloom: .06 }, neb: [.0032, 14, .0001, 1], dur: 8, pot: 1,
    nave: (t) => { const z = -980 - 74 * t; return V(rio(z) * .8 + rio(z - 60) * .2, 7.4 + .4 * Math.sin(t * .9), z); }, rol: (t) => { const z = -980 - 74 * t; return limita(-(rio(z + 34) - 2 * rio(z) + rio(z - 34)) * .05, -.5, .5); },
    cam: (t, n) => { const k = suave(0, 8, t), l = V(-n.d.z, 0, n.d.x).normalize(); return { p: n.p.clone().addScaledVector(n.d, mist(-31, -20, k)).addScaledVector(l, mist(-9, -21, k)).add(V(0, mist(3.2, 1.4, k), 0)), a: n.p.clone().addScaledVector(n.d, mist(9, -3, k)).add(V(0, .4, 0)), fov: mist(42, 38, k) }; },
  },
};
export async function cria(f) {
  const nuc = f.nuc; f.so ??= new (await import('../sombra.js')).Sombras(nuc);
  const b = await base(f, { comp: { nuvens: true, passosNuv: 200, neblina: NEB, sombraSol: VIS, passosNeb: 26, uniforms: { ...f.so.uni, uNebY: u(new THREE.Vector4(.004, 18, .0001, 1)) } }, cubo: 512, far: 60000 }), { camera, cena, q, nave } = b;
  const arv = planta(), H = alturas(arv), mata = await Mata.cria(nuc, f.so, arv, { vento: { U10: 5, dir: Math.PI } }); await b.prepCabine(); cena.add(mata.obj); q.uAO.value.set(0, 1); q.uChao.value.set(.018, .03, .01); q.uNeb.value.set(0, 1, 9000, .72); q.uNebCor.value.set(.97, .98, 1);
  // terreno
  const T = (d, k, s) => textura(`assets/tex/${d}/${k}.jpg`, nuc, { srgb: s }), [mC, mN, bC, bN, aC] = await Promise.all([T('forest_ground_04', 'diffuse', true), T('forest_ground_04', 'nor_gl'), T('brown_mud_rocks_01', 'diffuse', true), T('brown_mud_rocks_01', 'nor_gl'), T('aerial_beach_01', 'diffuse', true)]);
  const mt = remenda(new THREE.MeshStandardMaterial({ roughness: .95 }), f.so, { chave: 'solo', uniforms: { mC: u(mC), mN: u(mN), bC: u(bC), bN: u(bN), aC: u(aC) }, vtxCab: 'in float aM; out float vM;', vtx: 'vM=aM;', cab: 'in float vM; uniform sampler2D mC,mN,bC,bN,aC;',
    cor: 'float kB=smoothstep(9.,2.,vM); vec2 uvS=vPW.xz*.22; diffuseColor.rgb=mix(texture(mC,uvS).rgb*.6,mix(texture(bC,uvS*.8).rgb*.8,texture(aC,uvS*.3).rgb,smoothstep(.45,.7,texture(aC,vPW.xz*.004).g)*.6),kB)*mix(.35,1.,smoothstep(-.2,1.2,vPW.y));',
    norm: '{ vec3 n1=mix(texture(mN,vPW.xz*.22).xyz,texture(bN,vPW.xz*.176).xyz,smoothstep(9.,2.,vM))*2.-1.; vec3 w=normalize((vec4(normal,0.)*viewMatrix).xyz+vec3(n1.x,0.,-n1.y)*.8); normal=normalize(mat3(viewMatrix)*w); }', rug: 'roughnessFactor=mix(.95,.35,smoothstep(1.,.1,vPW.y));', ao: 'reflectedLight.indirectDiffuse*=mix(.3,.9,smoothstep(14.,2.,vM));' });
  { const nx = 700, nz = 1100, P = new Float32Array((nx + 1) * (nz + 1) * 3), M = new Float32Array((nx + 1) * (nz + 1)), I = new Uint32Array(nx * nz * 6); for (let j = 0, k = 0; j <= nz; j++) { const s = j / nz, Z = 700 - (s < .75 ? s / .75 * 4600 : 4600 + (s - .75) * 4 * 7600); for (let i = 0; i <= nx; i++, k++) { const a = i / nx * 2 - 1, X = rio(limita(Z, -6000, 700)) + (Math.abs(a) < .6 ? a / .6 * 170 : Math.sign(a) * (170 + ((Math.abs(a) - .6) / .4) ** 2 * 6800)), d = margem(X, Z); P[k * 3] = X; P[k * 3 + 1] = chao(X, Z, d); P[k * 3 + 2] = Z; M[k] = d; } } for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; I[k++] = a; I[k++] = a + 1; I[k++] = c; I[k++] = a + 1; I[k++] = c + 1; I[k++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aM', new THREE.BufferAttribute(M, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); mt.side = THREE.DoubleSide; b.solo = new THREE.Mesh(g, mt); b.solo.frustumCulled = false; b.solo.renderOrder = 6; cena.add(b.solo); }
  // rio com reflexo desenhado de verdade (câmera espelhada)
  const rf = nuc.rt(2048, 1152, { depthBuffer: true }), cR = new THREE.PerspectiveCamera(), uA = { ...f.so.uni, tRef: u(rf.texture), uAmb: u(b.amb.cubo.texture), uMR: u(new THREE.Matrix4()), uCam: u(V(0, 0, 0)), uSolV: u(b.sol), uSolE: u(b.solE), uNebC: u(V(0, 0, 0)), uNavP: u(V(0, 0, 0)), uNavK: u(0), uNavV: u(60), uT: u(0), uDet: u(f.ceu.detalhe) };
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(9000, 13000, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -5600), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uA, vertexShader: 'out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: F_AGUA })); agua.frustumCulled = false; agua.renderOrder = 7; cena.add(agua); b.agua = agua;
  const plano = [new THREE.Plane(V(0, 1, 0), -.02)], M05 = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, 1, 0, 0, 0, 0, 1);
  b.reflexo = () => { // posição e orientação espelhadas em y=0
    const e = camera.matrixWorld.elements; cR.projectionMatrix.copy(camera.projectionMatrix); cR.projectionMatrixInverse.copy(camera.projectionMatrixInverse); cR.near = camera.near; cR.far = camera.far;
    const fr = V(-e[8], e[9], -e[10]), up = V(e[4], -e[5], e[6]).negate(); const p = V(e[12], -e[13], e[14]); cR.matrixAutoUpdate = false; const Z = fr.clone().negate(), X = V(e[0], -e[1], e[2]).negate(), Y = Z.clone().cross(X).normalize(); cR.matrix.makeBasis(X, Y, Z).setPosition(p); cR.matrixWorld.copy(cR.matrix); cR.matrixWorldInverse.copy(cR.matrix).invert(); cR.matrixWorldAutoUpdate = false;
    uA.uMR.value.copy(M05).multiply(cR.projectionMatrix).multiply(cR.matrixWorldInverse);
    const r = nuc.r; agua.visible = false; const cg = f.cab?.grupo, cv = cg?.visible; if (cg) cg.visible = false; r.clippingPlanes = plano; mata.uCorte.value = -.02; r.setRenderTarget(rf); r.setClearColor(0, 0); r.clear(true, true, false); r.render(cena, cR); r.clippingPlanes = []; mata.uCorte.value = -1e5; agua.visible = true; if (cg) cg.visible = cv;
  };
  b.PLANOS = PLANOS; b.plano = 'dossel'; b.mata = mata; const cs = new THREE.PerspectiveCamera();
  const poeNave = (t) => { const P = b.P, p = P.nave(t, P), d = P.nave(t + .04, P).sub(p).normalize(); nave.grupo.position.copy(p); aponta(nave.grupo, V(d.x, d.y + (P.arf || .02), d.z).normalize(), P.rol ? P.rol(t, P) : 0); nave.grupo.updateMatrixWorld(true); return { p, d }; };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; if (P.prep && !P.ok) { P.ok = true; P.prep(P, H); } b.poeSol(P.sol, P.E, P.mie, 60); mata.uSolE.value.copy(b.solE); mata.uSolV.value.copy(b.sol); mata.tempo(t + 40);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]); q.uNebY.value.fromArray(P.neb); b.ambiente(V(0, 40, 0), b.plano, .3); uA.uAmb.value = b.amb.cubo.texture;
    let n; if (P.cabine) { const k = b.poeCabine(t, 0, P); n = b.n = { p: k.p, d: k.d }; b.sombraCabine(); b.telasCabine(t, P); } else { b.verNave(); n = b.n = poeNave(t); b.sombraNave(16); }
    q.uAO.value.set(P.cabine ? 1 : 0, P.cabine ? .1 : 1); const foco = n.p.clone().addScaledVector(n.d, 60);
    cs.position.copy(n.p); mata.uSopro.value.w = 0; mata.escolhe(cs, null, 0, { c: foco, r: 520 }, 1.6); f.so.faz(1, mata.somb, V(foco.x, 20, foco.z), b.sol, 210, 2600, { simples: false, vies: .00016 });
    mata.escolhe(cs, null, 0, { c: foco, r: 5200 }, 2.4); f.so.faz(2, mata.somb, V(foco.x, 30, foco.z - 900), b.sol, 1500, 9000, { simples: false, vies: .00024 });
  };
  b.atualiza = (t, i) => {
    const P = b.P; if (P.cabine) { const k = b.poeCabine(t, i, P); b.n = { p: k.p, d: k.d }; return; }
    const n = b.n = poeNave(t); nave.estado({ t, empuxo: P.pot, farol: P.farol || 0 }); b.jatos.estado({ t, pot: P.pot, abertura: .55, pres: 1 });
    const c = P.cam(t, n, P); camera.position.copy(c.p); camera.up.set(0, 1, 0); camera.lookAt(c.a); camera.fov = c.fov; camera.rotateZ((c.rola || 0) + tremor(t * .8, 1) * .006); camera.rotateX(tremor(t, 2) * .003); camera.updateMatrixWorld();
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => {
    pre(t, i, N, n); b.solVe = 0; b.vis = 1; mata.tempo(t + 40); const alt = b.n.p.y, a = limita(1 - (alt - 34) / 30); mata.uSopro.value.set(b.n.p.x, alt, b.n.p.z, a * 1.5); mata.uSoproV.value.set(b.n.d.x, b.n.d.y, b.n.d.z, 85);
    uA.uT.value = t; uA.uCam.value.setFromMatrixPosition(camera.matrixWorld); uA.uNavP.value.copy(b.n.p); uA.uNavK.value = limita(1 - (alt - 7) / 22);
    mata.escolhe(camera, mata.frustum(camera), i); if (i % (b.P.refl || 4) === 0) b.reflexo(); if (b.P.cabine) { b.solVe = 1; b.ligaCabine(); b.bri.limpa(); b.bri.pronto(n, camera); } else b.luzesNave();
  };
  return b;
}