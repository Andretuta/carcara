// Cabine em primeira pessoa: moldura, painel com telas vivas, visor, manetes, vidro com riscos, gotas e gelo.
import { THREE, passeMat, u, textura, limita, suave, mist, tremor } from './nucleo.js';
import { remenda } from './sombra.js';
import { param, junta, caixa, torno } from './nave.js';
import { telaMotor, telaAltura, telaRota, visor, carregaMapa } from './telas.js';

// couro liso com grão: almofadinhas de ~1,7 mm separadas por vincos, dobras maiores e poros. Ladrilho de 154 mm → cor, normal e rugosidade
function cozeCouro(nuc) {
  const rt = nuc.rt(2048, 2048, { count: 3, type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); for (const t of rt.textures) t.anisotropy = nuc.anis;
  nuc.passe(passeMat(`precision highp float; in vec2 vUv; layout(location=0) out vec4 c; layout(location=1) out vec4 n; layout(location=2) out vec4 r;
vec2 h2(vec2 p,float k){ p=mod(p,k); vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float no(vec2 p,float k){ p*=k; vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,k).x,h2(i+vec2(1,0),k).x,f.x),mix(h2(i+vec2(0,1),k).x,h2(i+vec2(1,1),k).x,f.x),f.y); }
vec3 vo(vec2 p,float k){ p*=k; vec2 i=floor(p),f=fract(p); float a=9.,b=9.,d0=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=g+h2(i+g,k)-f; float d=dot(q,q); if(d<a){ b=a; a=d; d0=h2(i+g+3.,k).y; } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b),d0); }
vec2 alt(vec2 p){ vec2 q=p+(vec2(no(p,11.),no(p+.4,11.))-.5)*.035+(vec2(no(p,37.),no(p+.3,37.))-.5)*.009; vec3 v=vo(q,84.),w=vo(q+.31,27.); float g=smoothstep(0.,.36,v.y-v.x), d=smoothstep(0.,.10,w.y-w.x); return vec2(g*(.7+.3*v.z)*(1.-.4*v.x*v.x)*.62+d*.3-(1.-smoothstep(.1,.24,vo(q+.7,150.).x))*.12+no(p,6.)*.25,g*d); }
void main(){ float e=1./2048.; vec2 a=alt(vUv), s=vec2(alt(vUv+vec2(e,0)).x-alt(vUv-vec2(e,0)).x,alt(vUv+vec2(0,e)).x-alt(vUv-vec2(0,e)).x); float uso=no(vUv+.2,5.)*.6+no(vUv,13.)*.4;
  c=vec4(vec3(.62+.38*a.y)*(.82+.3*uso),1.); n=vec4(clamp(-s*2.1+.5,0.,1.),1.,1.); r=vec4(vec3(clamp(.92-.34*a.y*(.55+.6*uso),0.,1.)),1.); }`), rt); return rt.textures;
}
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); };

// perfil retangular chanfrado ao longo de uma curva; `lado` = direção da largura
function barra(pts, w, h, lado, n = 28, c = .007) {
  const C = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal') : new THREE.LineCurve3(V(...pts[0]), V(...pts[1])), L = V(...lado), q = [[-w / 2, -h / 2 + c], [-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c]];
  const fr = Array.from({ length: n + 1 }, (_, i) => { const p = C.getPointAt(i / n), t = C.getTangentAt(i / n), N = t.clone().cross(L).normalize(), S = N.clone().cross(t).normalize(); return { p, S, N }; });
  const pt = (i, k) => { const { p, S, N } = fr[i], [a, b] = q[k % 8]; return [p.x + S.x * a + N.x * b, p.y + S.y * a + N.y * b, p.z + S.z * a + N.z * b]; };
  const l = q.map((_, k) => param(n, 1, (a, b) => pt(Math.round(a * n), k + Math.round(b)))); for (const i of [0, n]) l.push(param(1, 3, (a, b) => { const k = Math.round(b * 3); return pt(i, a < .5 ? k : 7 - k); })); return junta(l);
}
// distância até as arestas vivas do próprio triângulo (m). Interpolada, dá a distância exata até a quina em peça de qualquer inclinação
function arestas(g0) {
  const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, E = new Float32Array(P.count * 3).fill(1), M = new Map(), N = [], v = (i) => V(0, 0, 0).fromBufferAttribute(P, i), h = (p) => [p.x, p.y, p.z].map((c) => Math.round(c * 2e4)).join(), chave = (t, j) => [h(v(t * 3 + j)), h(v(t * 3 + (j + 1) % 3))].sort().join('|');
  for (let t = 0; t < P.count / 3; t++) { const a = v(t * 3); N.push(v(t * 3 + 1).sub(a).cross(v(t * 3 + 2).sub(a)).normalize()); for (let j = 0; j < 3; j++) { const k = chave(t, j); M.has(k) ? M.get(k).push(t) : M.set(k, [t]); } }
  for (let t = 0; t < N.length; t++) for (let j = 0; j < 3; j++) {
    if (M.get(chave(t, j)).some((o) => Math.abs(N[t].dot(N[o])) < .94)) { const a = v(t * 3 + j), b = v(t * 3 + (j + 1) % 3).sub(a), c = v(t * 3 + (j + 2) % 3).sub(a); [0, 0, b.clone().cross(c).length() / Math.max(b.length(), 1e-9)].forEach((d, q) => { E[(t * 3 + (j + q) % 3) * 3 + j] = d; }); }
  }
  g.setAttribute('aE', new THREE.BufferAttribute(E, 3)); return g;
}
const paraDir = (g, pos, z, x = [1, 0, 0]) => { const Z = V(...z).normalize(), X = V(...x).addScaledVector(Z, -V(...x).dot(Z)).normalize(), Y = Z.clone().cross(X); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...pos)); return g; };
const paraf = (r = .0055) => torno([[0, r * 1.25], [.0015, r * 1.25], [.0015, r], [.0042, r * .92], [.0042, r * .5], [.0028, r * .45], [.0028, .0001]], 18);

const G_CAB = `uniform float uLamp; uniform vec3 uLuzTela;
float aoCab(vec3 p,vec3 n){ n=normalize(n); float a=mix(.42,1.,smoothstep(-.36,-.17,p.y+max(n.y,0.)*.035)); return a*mix(.7,1.,smoothstep(-.9,.4,n.y)); }
vec3 lampada(vec3 p,vec3 n){ n=normalize(n); vec3 a=vec3(0.,-.36,-.42)-p; float d=dot(a,a); vec3 s=uLuzTela*max(dot(n,normalize(a))*.7+.3,0.)/(1.+d*22.); vec3 b=vec3(0.,-.27,-.70)-p; float e=dot(b,b); s+=vec3(1.,.5,.18)*uLamp*max(dot(n,normalize(b))*.7+.3,0.)/(.25+e*90.)*step(p.y,-.225); return s; }`;

export class Cabine {
  static async cria(nuc, so, nave) {
    const c = new Cabine(); c.nuc = nuc; c.so = so; c.nave = nave;
    for (const [fam, peso, arq] of [['B612', '400', 'B612-Regular'], ['B612', '700', 'B612-Bold'], ['B612 Mono', '400', 'B612Mono-Regular']]) { const f = new FontFace(fam, `url(assets/fontes/${arq}.ttf)`, { weight: peso }); await f.load(); (self.document?.fonts || self.fonts).add(f); }
    await carregaMapa(); const A = (id, k, s) => textura(`assets/acg/${id}/${id}_4K-JPG_${k}.jpg`, nuc, { srgb: s });
    const [lC, lN, lR] = cozeCouro(nuc), [tC, tN, tR, imp, risc, dedo] = await Promise.all([A('Fabric061', 'Color', true), A('Fabric061', 'NormalGL'), A('Fabric061', 'Roughness'), A('SurfaceImperfections003', 'Color'), A('Scratches004', 'Color'), A('SurfaceImperfections012', 'Color')]);
    c.tx = { lC, lN, lR, tC, tN, tR, imp, risc, dedo }; c.monta(); return c;
  }

  monta() {
    const { nuc, so, nave, tx } = this, g = this.grupo = new THREE.Group(), cena = this.cena = new THREE.Scene(); cena.add(g);
    const add = (geo, mat, pai = g) => { const m = new THREE.Mesh(mat.userData.quina ? arestas(geo) : geo, mat); m.frustumCulled = false; pai.add(m); return m; };
    const L = this.L = { uLamp: u(.5), uLuzTela: u(V(.05, .09, .12)) };
    Object.assign(nave.uni, L);
    const metal = (cor, rug, met, k) => nave.metal(cor, rug, met, { chave: 'cab' + k, cab: G_CAB, cor: 'diffuseColor.rgb*=aoCab(vPO,vNO);', emi: 'totalEmissiveRadiance+=diffuseColor.rgb*lampada(vPO,vNO);' });
    // tinta com a quina gasta: um fio de alumínio em toda aresta, que alarga e lasca onde a mão passa
    const tinta = (cor, rug, met, k) => { const m = nave.metal(cor, rug, met, { chave: 'cab' + k, vtxCab: 'in vec3 aE; out vec3 vE;', vtx: 'vE=aE;', cab: `in vec3 vE; ${G_CAB}`, cor: 'diffuseColor.rgb*=aoCab(vPO,vNO);', emi: `{ float d=min(vE.x,min(vE.y,vE.z)), f=max(length(dFdx(vPO)),length(dFdy(vPO))), uso=smoothstep(.42,.72,texture(tI,uvT*1.3+.2).r*.7+texture(tI,uvT*.31).r*.4), w=mix(.00022,.0017,uso*uso)*(.35+1.3*texture(tM,uvT/.11).a), g=clamp((w-d)/f+.5,0.,1.)*min(1.,2.*w/f);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.35*exp(-d*420.)*uso),vec3(.36,.37,.38)*aoCab(vPO,vNO),g); metalnessFactor=mix(metalnessFactor,.95,g); roughnessFactor=mix(roughnessFactor,.36,g); } totalEmissiveRadiance+=diffuseColor.rgb*lampada(vPO,vNO);` }); m.userData.quina = 1; return m; };
    // couro e tecido com projeção pelo eixo dominante
    const pano = (C, N, R, esc, cor, k, fn = .8, mais = '') => remenda(new THREE.MeshStandardMaterial({ color: cor, roughness: 1, metalness: 0, side: THREE.DoubleSide }), so, {
      chave: 'pano' + k, uniforms: { tC: u(C), tN: u(N), tR: u(R), ...L }, cab: `const float forcaN=${fn.toFixed(2)}; uniform sampler2D tC,tN,tR; uniform mat3 normalMatrix; ${G_CAB}`,
      cor: `vec3 aN=abs(vNO); vec2 uvT=((aN.x>aN.y&&aN.x>aN.z)?vPO.zy:(aN.y>aN.z?vPO.zx:vPO.xy))*${esc}; diffuseColor.rgb*=texture(tC,uvT).rgb; diffuseColor.rgb*=aoCab(vPO,vNO);`, rug: 'roughnessFactor=clamp(texture(tR,uvT).g*.9,.2,1.);',
      norm: `{ vec2 nn=(texture(tN,uvT).xy*2.-1.)*forcaN*(.25+.75*smoothstep(.02,.35,abs(dot(normalize(vViewPosition),normal)))); vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(uvT),s1=dFdy(uvT); float dt=s0.x*s1.y-s0.y*s1.x; vec3 a=q0*s1.y-q1*s0.y,b=-q0*s1.x+q1*s0.x; if(abs(dt)>1e-14){ a=normalize(a)*sign(dt); b=normalize(b)*sign(dt); normal=normalize(normal+a*nn.x+b*nn.y); } } ${mais}`,
      emi: 'totalEmissiveRadiance+=diffuseColor.rgb*lampada(vPO,vNO);' });
    // a emenda entre as duas costuras afunda e o couro franze em cada ponto
    const emenda = `if(vPO.z<-.6&&vPO.y>-.262&&abs(vNO.y)>.5){ float ds=vPO.z-(-.6525-.0375+.5*vPO.x*vPO.x), al=abs(ds); if(al<.03){ float p=cos(vPO.x*927.); float dh=1.35*ds/.0013*exp(-ds*ds/3.4e-6)-sign(ds)*(al-.0082)/.0042*(.55+.35*p)*exp(-(al-.0082)*(al-.0082)/3.5e-5); normal=normalize(normal-normalize(normalMatrix*vec3(0.,0.,1.))*dh*.62); } }`.replace('-.6525-.0375', '-.7275');
    const couro = pano(tx.lC, tx.lN, tx.lR, '6.5', '#4a4540', 'c', 1.05, emenda), tecido = pano(tx.tC, tx.tN, tx.tR, '5.', '#77746e', 't'), linha = metal('#ff7a2e', .7, 0, 'l');
    const cinza = tinta('#565b60', .5, .35, 'g'), escuro = tinta('#24272a', .55, .3, 'e'), fosco = tinta('#1a1c1f', .92, 0, 'f'), preto = metal('#0f1112', .6, .1, 'p'), aco = metal('#b9bcbf', .28, 1, 'a'), laranja = metal('#e2561b', .45, 0, 'o'), verm = metal('#c22314', .4, 0, 'v');
    // --- cobertura do painel em couro, com costura
    const lip = (x) => -.69 + .5 * x * x, topo = (x) => -.208 - .13 * x * x, W = 1.06;
    add(param(120, 60, (a, b) => {
      const x = (a - .5) * W, zl = lip(x), y0 = topo(x), r = .021; if (b < .16) { const k = b / .16; return [x, mist(y0 - .062, y0 - 2 * r, k), zl - .045 + k * .024]; }
      if (b < .42) { const k = (b - .16) / .26, t = -PI / 2 + k * PI; return [x, y0 - r + Math.sin(t) * r, zl - r + Math.cos(t) * r]; }
      const k = (b - .42) / .58; return [x, y0 + .010 * Math.sin(k * PI) - .02 * k * k, mist(zl - r, -1.04, k)]; }), couro);
    add(caixa(1.06, .1, .05, 0, -.292, -.765, .004), escuro);   // fecha a fresta entre o couro e o painel
    add(junta([caixa(1.7, .5, .02, 0, -.80, -.60, .004), caixa(1.7, .02, 1.5, 0, -1.0, .1, .004)]), escuro);   // vão dos pés e assoalho
    const pts = []; for (let i = 0; i < 150; i++) for (const d of [.034, .041]) { const x = (i / 149 - .5) * (W - .05), y = topo(x) + .0032, z = lip(x) - d, b = torno([[-.0021, .0001], [-.0016, .0008], [.0016, .0008], [.0021, .0001]], 6); b.rotateY(PI / 2 - Math.atan(x)); b.translate(x, y, z); pts.push(b); } add(junta(pts), linha);
    // --- moldura: colunas, travessa, trilhos e arcos
    const pf = []; const parafusos = (a, b, n, z, off) => { for (let i = 0; i < n; i++) { const p = V(...a).lerp(V(...b), (i + .5) / n); pf.push(paraDir(paraf(.0052), [p.x + off[0], p.y + off[1], p.z + off[2]], z)); } };
    for (const s of [-1, 1]) {
      const A0 = [s * .5, -.262, -.985], B0 = [s * .365, .35, -.655];
      add(barra([A0, B0], .056, .06, [1, 0, 0]), cinza); add(barra([[A0[0], A0[1], A0[2] + .036], [B0[0], B0[1], B0[2] + .036]], .034, .018, [1, 0, 0], 28, .004), escuro);
      parafusos(A0, B0, 11, [0, .49, .87], [s * .021, .0145, .0255]); parafusos(A0, B0, 11, [0, .49, .87], [-s * .021, .0145, .0255]);
      add(barra([A0, [s * .575, -.262, -.68], [s * .64, -.26, -.3], [s * .66, -.26, .35]], .1, .055, [1, 0, 0], 40), cinza); add(barra([[s * .505, -.228, -.93], [s * .57, -.228, -.66], [s * .632, -.226, -.3], [s * .65, -.226, .35]], .066, .018, [1, 0, 0], 40, .006), couro);
      add(barra([B0, [s * .45, .37, -.3], [s * .47, .37, .35]], .07, .05, [1, 0, 0], 30), cinza); add(barra([[s * .655, -.25, -.12], [s * .63, .1, -.14], [s * .47, .36, -.16]], .07, .05, [0, 0, 1], 30), cinza);
      add(param(40, 10, (a, b) => { const z = mist(-.95, .35, a), x = mist(.505, .62, suave(-.95, -.3, z)); return [s * (x - b * .1), -.27 - b * .3, z]; }), tecido);
      // console lateral
      add(caixa(.2, .1, .86, s * .46, -.5, -.28, .01), escuro); add(caixa(.185, .008, .82, s * .46, -.447, -.28, .003), cinza);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { if (s < 0 && i < 4) continue; const x = s * .46 + (j - 1) * .052, z = -.2 + i * .05; pts.length = 0; add(junta([paraDir(torno([[0, .009], [.004, .009], [.004, .006], [.007, .005], [.007, .0001]], 16), [x, -.443, z], [0, 1, 0]), paraDir(torno([[.004, .0028], [.02, .0036], [.024, .003], [.0255, .0001]], 12), [x, -.443, z], [0, 1, T(i * 3 + j) > .5 ? .45 : -.45])]), aco); }
    }
    add(barra([[-.37, .35, -.655], [.37, .35, -.655]], .06, .055, [0, 0, 1], 12), cinza); add(caixa(.5, .03, .4, 0, .385, -.44, .008), escuro);
    parafusos([-.33, .35, -.655], [.33, .35, -.655], 12, [0, -.3, 1], [0, -.012, .031]);
    // alça na coluna da direita
    { const s = 1, P = (k, d) => [s * mist(.5, .365, k), mist(-.262, .35, k) + d * .49, mist(-.985, -.655, k) + d * .87]; add(barra([P(.46, .03), P(.48, .066), P(.58, .076), P(.68, .066), P(.7, .03)], .02, .02, [1, 0, 0], 40, .006), laranja); }
    // --- painel inclinado: coordenadas locais (x direita, y para cima, z saindo)
    const Pn = this.painel = new THREE.Group(); Pn.matrixAutoUpdate = false; const nz = V(0, .3714, .9285), base = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, .9285, -.3714), nz).setPosition(0, -.262, -.70); const noP = (geo) => { geo.applyMatrix4(base); return geo; };
    const [cp, k] = [new OffscreenCanvas(4096, 1400), 0], q = cp.getContext('2d'), sx = (x) => (x + .51) * 4016, sy = (y) => -y * 4016 + 8; q.fillStyle = '#5c6166'; q.fillRect(0, 0, 4096, 1400);
    const ce = new OffscreenCanvas(4096, 1400), qe = ce.getContext('2d'); qe.fillStyle = '#000'; qe.fillRect(0, 0, 4096, 1400);
    const rot = (s, x, y, t = 21, al = 'center') => { for (const [c, cor] of [[q, '#e9ecec'], [qe, '#ffb26b']]) { c.font = `400 ${t}px B612`; c.textAlign = al; c.fillStyle = cor; c.fillText(s, sx(x), sy(y)); } };
    const TELAS = [[-.302, .228, .2], [0, .288, .2], [.302, .228, .2]], cyT = -.142, bz = [], bt = [], alv = [], ch = [], anel = [];
    for (const [x, w, h] of TELAS) {
      bz.push(caixa(w + .034, .017, .015, x, cyT + h / 2 + .0085, .0075, .003), caixa(w + .034, .017, .015, x, cyT - h / 2 - .0085, .0075, .003), caixa(.017, h, .015, x - w / 2 - .0085, cyT, .0075, .003), caixa(.017, h, .015, x + w / 2 + .0085, cyT, .0075, .003));
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) bt.push(caixa(.0095, .013, .006, x + s * (w / 2 + .0085), cyT + (i - 2.5) * .031, .017, .0015)); for (let i = 0; i < 7; i++) bt.push(caixa(.017, .0085, .006, x + (i - 3) * w / 7.6, cyT - h / 2 - .0085, .017, .0015));
      for (const s of [-1, 1]) for (const r of [-1, 1]) pf.push(noP(paraDir(paraf(.004), [x + s * (w / 2 + .0085), cyT + r * (h / 2 + .0085), .0148], [0, 0, 1])));
    }
    // botões giratórios e chaves abaixo das telas, luzes de aviso acima
    // tinta polida pelos dedos em volta das chaves, riscos finos e lascas nas beiradas da chapa
    for (let i = 0; i < 16; i++) { const x = sx(-.455 + i * .0607), y = sy(-.302), gr = q.createRadialGradient(x, y - 10, 30, x, y - 10, 105 + 40 * T(i * 3.1)); gr.addColorStop(0, `rgba(158,163,167,${.16 + .16 * T(i * 9.3)})`); gr.addColorStop(1, 'rgba(158,163,167,0)'); q.fillStyle = gr; q.fillRect(x - 150, y - 160, 300, 300); }
    q.lineCap = 'round'; for (let i = 0; i < 260; i++) { const x = T(i * 1.7) * 4096, y = 850 + 520 * T(i * 2.9), a = (T(i * 4.1) - .5) * 2.4, l = 12 + 150 * T(i * 5.3) ** 3; q.strokeStyle = `rgba(${T(i * 6.7) > .35 ? '188,192,195' : '40,43,46'},${.10 + .26 * T(i * 7.9) ** 2})`; q.lineWidth = .8 + 1.5 * T(i * 8.3); q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a) * l * .5 + 6 * (T(i * 3.3) - .5), y + Math.sin(a) * l * .5 + 6 * (T(i * 2.3) - .5), x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke(); }
    const lasca = (x, y, r, s) => { for (const [k, c] of [[1.45, '#2c2f31'], [1, '#a4a7a9']]) { q.fillStyle = c; q.beginPath(); for (let j = 0; j < 9; j++) { const a = j / 9 * 2 * PI, d = r * k * (.5 + .7 * T(s + j * 3.7)); q.lineTo(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d); } q.fill(); } };
    for (let i = 0; i < 90; i++) { const b = i % 3; lasca(b === 2 ? (T(i * 1.9) > .5 ? 4096 - 9 * T(i * 2.7) : 9 * T(i * 2.7)) : T(i * 1.3) * 4096, b === 2 ? 820 + 580 * T(i * 3.9) : 1392 - 10 * T(i * 4.7), 2 + 8 * T(i * 5.9) ** 3, i * 11.3); }
    for (let i = 0; i < 8; i++) pf.push(noP(paraDir(paraf(.0052), [-.483 + i * .138, -.2735, 0], [0, 0, 1])));   // fixação da chapa
    const NOMES = ['Bomba 1', 'Bomba 2', 'Gerador', 'Bateria', 'Oxigênio', 'Metano', 'Rádio', 'Navegação', 'Faróis', 'Estrobo', 'Trem', 'Flapes', 'Aquecedor', 'Pressão', 'Controle fino', 'Escudo'];
    NOMES.forEach((n, i) => { const x = -.455 + i * .0607, y = -.302; rot(n, x, y - .028, 19); ch.push(noP(paraDir(torno([[0, .0085], [.004, .0085], [.004, .006], [.0068, .005], [.0068, .0001]], 18), [x, y, 0], [0, 0, 1])), noP(paraDir(torno([[.004, .0026], [.019, .0036], [.0225, .003], [.024, .0001]], 14), [x, y, 0], [0, T(i * 7.7) > .35 ? .42 : -.42, 1]))); });
    const ca = new OffscreenCanvas(1536, 64), qa = ca.getContext('2d'); qa.fillStyle = '#fff'; qa.fillRect(0, 0, 1536, 64); qa.fillStyle = '#1a0d05'; qa.font = '700 34px B612'; qa.textAlign = 'center';
    ['Combustível', 'Hidráulica', 'Motor 1', 'Motor 2', 'Cabine', 'Calor'].forEach((n, i) => { const x = [-.445, -.375, -.305, .305, .375, .445][i]; qa.fillText(n, i * 256 + 128, 44); const p = param(1, 1, (a, b) => [x + (a - .5) * .058, -.0118 + (b - .5) * .0145, .003]), uv = p.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) + i) / 6); alv.push(noP(p)); });
    add(noP(junta([param(1, 1, (a, b) => [(a - .5) * 1.02, (b - 1) * .3486, 0])])), remenda(new THREE.MeshStandardMaterial({ map: this.cv(cp, true), emissiveMap: this.cv(ce, true), emissive: 0xffffff, emissiveIntensity: .8, roughness: .55, metalness: .2, side: THREE.DoubleSide }), so, { chave: 'pn', uniforms: { tI: u(tx.imp), tM: u(nave.det.micro), ...L }, cab: `uniform sampler2D tI,tM; uniform mat3 normalMatrix; ${G_CAB}`,
      // pintura enrugada a pó e letras gravadas: o relevo sai da própria máscara do texto
      norm: `{ vec2 m=vPO.xy*vec2(1.,1.077); vec2 k=(texture(tM,m/.055).rg-.5)*.55+(texture(tM,m/.021+.4).rg-.5)*.35; vec2 e=vec2(1.3/4096.,1.3/1400.); float t0=texture(emissiveMap,vEmissiveMapUv).r; k-=vec2(texture(emissiveMap,vEmissiveMapUv+vec2(e.x,0.)).r-texture(emissiveMap,vEmissiveMapUv-vec2(e.x,0.)).r,texture(emissiveMap,vEmissiveMapUv+vec2(0.,e.y)).r-texture(emissiveMap,vEmissiveMapUv-vec2(0.,e.y)).r)*-.55; normal=normalize(normal+(normalize(normalMatrix*vec3(1.,0.,0.))*k.x+normalize(normalMatrix*vec3(0.,.9285,-.3714))*k.y)*(gl_FrontFacing?1.:-1.)); }`, cor: 'diffuseColor.rgb*=(.62+.75*texture(tI,vPO.xy*2.3).r)*aoCab(vPO,vNO);', rug: 'roughnessFactor=clamp(.35+.5*texture(tI,vPO.xy*2.3+.3).r,.1,1.);', emi: 'totalEmissiveRadiance*=uLamp*1.4; totalEmissiveRadiance+=diffuseColor.rgb*lampada(vPO,vNO);' }));
    add(junta(bz.map(noP)), escuro); add(junta(bt.map(noP)), cinza); add(junta(ch), aco); add(junta(pf), aco); this.alv = add(junta(alv), new THREE.MeshStandardMaterial({ map: this.cv(ca, true), emissiveMap: this.cv(ca, false), color: '#6b4a34', emissive: '#ff5a1a', emissiveIntensity: 0, roughness: .4, side: THREE.DoubleSide }));
    // telas
    const R = 7400; this.telas = TELAS.map(([x, w, h], i) => {
      const c = new OffscreenCanvas(Math.round(w * R), Math.round(h * R)), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      const m = add(noP(param(1, 1, (a, b) => [x + (a - .5) * w, cyT + (b - .5) * h, .004])), remenda(new THREE.MeshPhysicalMaterial({ color: '#030405', roughness: .13, metalness: 0, emissive: 0xffffff, emissiveMap: t, side: THREE.DoubleSide }), so, { chave: 'tela', uniforms: { tD: u(tx.dedo), tS: u(tx.risc), uTl: this.uTl ??= u(1) }, cab: 'uniform sampler2D tD,tS; uniform float uTl; uniform mat3 normalMatrix; float dedo,fio;',
        // gordura de dedo, poeira e microarranhões só mexem no reflexo: a tela acesa não muda, e o sol os revela
        cor: '{ vec2 m=vPO.xy; mat2 g=mat2(.94,.34,-.34,.94); dedo=smoothstep(.12,.75,texture(tD,g*m*4.3+.17).r); fio=texture(tS,g*m*5.1).r+texture(tS,m.yx*mat2(.9,.43,-.43,.9)*6.7).r*.8; diffuseColor.rgb+=vec3(.0022)*dedo+vec3(.003)*texture(tD,m*9.1).r+vec3(.004)*fio; }',
        norm: 'normal=normalize(normal+normalize(normalMatrix*vec3(.34,.88,-.35))*fio*.07);', rug: 'roughnessFactor=clamp(.07+.20*dedo+.10*fio+.12*texture(tD,vPO.xy*2.7).r,.03,1.);', emi: 'totalEmissiveRadiance*=uTl;' }));
      return { c, g: c.getContext('2d'), t, m };
    });
    // --- visor: projetor, hastes e placa
    add(junta([caixa(.16, .04, .2, 0, -.186, -.86, .008), caixa(.19, .014, .06, 0, -.2, -.77, .004)]), fosco); add(paraDir(torno([[0, .055], [.006, .055], [.006, .046], [.002, .044], [.003, .0001]], 48), [0, -.166, -.88], [0, 1, .12]), preto);
    for (const s of [-1, 1]) add(barra([[s * .134, -.2, -.80], [s * .134, .092, -.806]], .008, .02, [1, 0, 0], 4, .002), escuro);
    // --- manetes à esquerda e manche à direita
    const mk = (s) => { const p = new THREE.Group(); g.add(p); return p; };
    this.manete = mk(); this.manete.position.set(-.45, -.5, -.42); for (const s of [-1, 1]) { add(barra([[s * .022, 0, 0], [s * .022, .13, 0]], .012, .022, [1, 0, 0], 4, .002), aco, this.manete); add(caixa(.038, .042, .085, s * .021, .148, 0, .009), escuro, this.manete); add(caixa(.0385, .007, .0855, s * .021, .148, 0, .002), laranja, this.manete); } add(caixa(.012, .012, .006, .04, .155, .035, .002), verm, this.manete);
    this.manche = mk(); this.manche.position.set(.45, -.49, -.42); add(torno([[0, .034], [.01, .034], [.022, .024], [.05, .017], [.07, .017]].map(([z, r]) => [z, r]), 32).rotateX(-PI / 2), preto, this.manche);
    add(param(36, 28, (a, b) => { const t = a * 2 * PI, y = .06 + b * .15, dedo = 1 + .07 * Math.sin(b * 22) * limita(Math.sin(t) * -1.5), r = mist(.019, .023, Math.sin(b * PI)) * dedo * (b > .97 ? (1 - b) * 33 : 1); return [Math.cos(t) * r * .82 + (b - .3) * -.02, y, Math.sin(t) * r * 1.25 - .03 * b * b]; }), couro, this.manche); add(caixa(.034, .022, .05, -.014, .216, -.026, .007), escuro, this.manche); add(torno([[0, .0062], [.007, .0062], [.008, .0001]], 18).rotateX(-PI / 2 + .3).translate(-.018, .227, -.01), verm, this.manche); add(torno([[0, .0045], [.005, .0055], [.007, .0001]], 18).rotateX(-PI / 2).translate(-.004, .227, -.03), aco, this.manche);
    // --- capivara de feltro pendurada: mostra a gravidade
    this.cap = mk(); { const e = (x, y, z, a, b, c, rx = 0) => { const q = new THREE.SphereGeometry(1, 40, 28); q.scale(a, b, c); q.rotateX(rx); q.translate(x, y, z); return q; }; const corpo = junta([e(0, 0, .006, .021, .02, .031), e(0, .017, -.03, .0135, .0135, .017, .12), e(0, .0135, -.043, .0115, .011, .0105), ...[-1, 1].flatMap((s) => [e(s * .012, -.018, -.013, .006, .0115, .0065), e(s * .012, -.018, .022, .0065, .011, .007), e(s * .0115, .031, -.02, .0035, .0045, .0025)])]); add(corpo, pano(tx.tC, tx.tN, tx.tR, '9.', '#c98a55', 'cap'), this.cap); add(junta([-1, 1].flatMap((s) => [e(s * .0125, .021, -.034, .002, .0024, .002), e(s * .0035, .0165, -.0535, .0015, .0013, .001)])), preto, this.cap); add(torno([[-.0045, .0145], [-.002, .0165], [.002, .0165], [.0045, .0145]], 40).rotateX(-.5).translate(0, .008, -.02), laranja, this.cap); }
    this.fioG = new THREE.BufferGeometry(); this.fioG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 8 * 3), 3)); { const I = []; for (let i = 0; i < 24; i++) for (let j = 0; j < 8; j++) { const a = i * 8 + j, b = i * 8 + (j + 1) % 8; I.push(a, b, a + 8, b, b + 8, a + 8); } this.fioG.setIndex(I); } add(this.fioG, laranja);
    // --- fitinhas do Bonfim na alça
    this.fitas = ['#ffd21f', '#18a058', '#2467e0'].map((cor, i) => { const cv = new OffscreenCanvas(2048, 64), c = cv.getContext('2d'); c.fillStyle = cor; c.fillRect(0, 0, 2048, 64); c.fillStyle = 'rgba(255,255,255,.92)'; c.font = '700 40px "Barlow Condensed"'; c.translate(0, 64); c.scale(1, -1); c.fillText('Lembrança do Senhor do Bonfim da Bahia     Lembrança do Senhor do Bonfim da Bahia', 40, 46); const gm = param(48, 2, (a, b) => [a, b, 0]); const m = add(gm, new THREE.MeshStandardMaterial({ map: this.cv(cv, true), side: THREE.DoubleSide, roughness: .6 })); m.userData.i = i; return m; });

    // --- luz: vidro e visor, desenhados depois da composição
    this.gLuz = new THREE.Group(); const U = this.uV = { tProf: u(null), uDZ: u(new THREE.Vector2()), uSolL: u(V(0, 0, -1)), uSolE: u(V(18, 17, 15)), uCeu: u(V(1, 1, 1)), uOlho: u(V(0, 0, 0)), uT: u(0), uGotas: u(0), uGelo: u(0), uVis: u(1), tI: u(tx.dedo), tS: u(tx.risc), tH: u(null), uHud: u(1), tT0: u(this.telas[0].t), tT1: u(this.telas[1].t), tT2: u(this.telas[2].t), uTl: this.uTl };
    const prem = { glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const cabF = 'precision highp float; in vec3 vL; in vec2 vT; in float vZ; out vec4 o; uniform highp sampler2D tProf; uniform vec2 uDZ; uniform vec3 uSolL,uSolE,uCeu,uOlho; uniform float uT,uGotas,uGelo,uVis,uHud,uTl; uniform sampler2D tI,tS,tH,tT0,tT1,tT2; void prof(){ float d=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(d>0.&&uDZ.x/(d+uDZ.y)<vZ-.004) discard; } float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }';
    const vx = 'out vec3 vL; out vec2 vT; out float vZ; void main(){ vL=position; vT=uv; vec4 c=modelViewMatrix*vec4(position,1.); vZ=-c.z; gl_Position=projectionMatrix*c; }';
    const quad = (a, b, c, d) => param(8, 8, (s, t) => V(...a).lerp(V(...b), s).lerp(V(...d).lerp(V(...c), s), t).toArray());
    const vidro = junta([quad([-.49, -.26, -1.0], [.49, -.26, -1.0], [.36, .35, -.67], [-.36, .35, -.67]), ...[-1, 1].map((s) => quad([s * .505, -.26, -1.0], [s * .66, -.26, -.14], [s * .48, .37, -.16], [s * .37, .35, -.67]))]);
    const mV = new THREE.Mesh(vidro, new THREE.ShaderMaterial({ ...prem, vertexShader: vx, fragmentShader: cabF + `
      vec4 gotas(vec2 p,float esc,float vel){ vec2 q=p*esc; q.y+=uT*vel; vec2 i=floor(q), f=fract(q)-.5; float a=h1(i+esc), b=h1(i+esc+7.3); if(a>uGotas*.8) return vec4(0); vec2 c=(vec2(b,h1(i+3.1))-.5)*.55; vec2 d=f-c; float r=mix(.09,.26,h1(i+9.7)); d.y*=1.+.5*step(0.,d.y); float l=length(d)/r; if(l>1.) return vec4(0); vec3 n=vec3(d/r,sqrt(1.-l*l)); return vec4(n,smoothstep(1.,.86,l)); }
      // microarranhões de polimento: só acende o risco que está de través para o sol, daí o halo de arcos em volta dele. As direções ficam presas ao vidro
      float arcos(vec2 p,vec2 s,vec2 dx,vec2 dy){ float k=(atan(s.y,s.x)+1.5708+6.2831853)/.3926991, i=floor(k), f=k-i, r=0.; for(int j=0;j<2;j++){ float n=mod(i+float(j),8.), a=n*.3926991; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a))*3.1; vec2 o=fract(vec2(n*.37,n*.61)); r+=(j==0?1.-f:f)*textureGrad(tS,R*p+o,R*dx,R*dy).r; } return r; }
      // o que o vidro espelha de dentro: telas acesas, a emenda e a cobertura do painel iluminadas pelo sol
      vec3 dentro(vec3 o3,vec3 r){ vec3 L=vec3(0.); const vec3 P0=vec3(0.,-.262,-.70), N=vec3(0.,.3714,.9285), Y=vec3(0.,.9285,-.3714);
        if(r.y<0.){ vec3 q=o3+r*((-.206-o3.y)/r.y); float z=q.z-(-.69+.5*q.x*q.x); if(z<0.&&q.z>-1.04&&abs(q.x)<.53){ vec3 E=uSolE*uVis*max(uSolL.y,0.)/3.1416+uCeu*.7; float caixa=step(abs(q.x),.08)*step(abs(q.z+.86),.1); L=E*mix(vec3(.050,.046,.042),vec3(.012),caixa)+E*vec3(.5,.12,.02)*smoothstep(.0018,.0008,abs(abs(z+.0375)-.0035))*step(.35,fract(q.x*147.5)); r=vec3(0.); } }
        float b=dot(r,N); if(b<-.02){ vec3 q=o3+r*(dot(P0-o3,N)/b); vec2 m=vec2(q.x,dot(q-P0,Y)); if(abs(m.y+.142)<.1){ vec2 a=vec2((m.x+.302)/.228+.5,(m.y+.142)/.2+.5), c=vec2(m.x/.288+.5,a.y), e=vec2((m.x-.302)/.228+.5,a.y); if(a.x>0.&&a.x<1.) L=textureLod(tT0,a,2.).rgb; else if(c.x>0.&&c.x<1.) L=textureLod(tT1,c,2.).rgb; else if(e.x>0.&&e.x<1.) L=textureLod(tT2,e,2.).rgb; L*=uTl; } } return L; }
      void main(){ prof(); vec3 d=normalize(vL-uOlho); float c=max(dot(d,uSolL),0.); bool frente=abs(vL.x)<.5&&vL.z<-.6; vec2 p=frente?vL.xy:vL.zy; vec3 ds=uSolL-d*dot(d,uSolL); float su=texture(tI,p*2.7).r, ri=arcos(p,frente?ds.xy:ds.zy,dFdx(p),dFdy(p)), ri2=texture(tS,p.yx*1.3+.37).r;
        vec3 L=uSolE*uVis*(pow(c,5.)*.0022+pow(c,30.)*.006+pow(c,220.)*.03)*(.4+1.7*su*su)+uSolE*uVis*ri*(pow(c,8.)*.016+pow(c,60.)*.085); L+=uCeu*(.008*su+.003*ri2);
        { vec3 N=normalize(cross(dFdx(vL),dFdy(vL))); N*=-sign(dot(N,d)); float F=.04+.96*pow(1.-min(1.,-dot(N,d)),5.); L+=dentro(vL,reflect(d,N))*min(1.,F*1.9); }
        float A=0.; vec3 G=vec3(0);
        if(uGotas>0.){ vec2 e=normalize(p-vec2(0.,-.1)+1e-4); float rr=length(p-vec2(0.,-.1)); vec2 pol=vec2(atan(e.x,e.y)*.45,-rr); for(int k=0;k<3;k++){ vec4 g=gotas(pol,k==0?26.:(k==1?47.:90.),k==0?1.1:(k==1?2.6:.4)); if(g.w>0.){ float cima=g.y; G=mix(uCeu*1.25,uCeu*.22,smoothstep(-.7,.7,cima))+uSolE*uVis*.16*pow(max(dot(normalize(vec3(g.xy,g.z)),normalize(vec3(uSolL.xy,1.))),0.),30.); A=max(A,g.w*.82); } } }
        if(uGelo>0.){ float b=min(1.,length((vL.xy-vec2(0.,.03))*vec2(1.5,2.6))); float f=smoothstep(1.15-uGelo*.85,1.35-uGelo*.6,b+ri*.35+su*.3); G=mix(G,uCeu*.8+uSolE*uVis*.05,f); A=max(A,f*.55); }
        o=vec4(L+G*A,A); }` })); mV.frustumCulled = false;
    const HW = .262, HH = .27, hc = new OffscreenCanvas(1800, Math.round(1800 * HH / HW)); this.hud = { c: hc, g: hc.getContext('2d'), t: new THREE.CanvasTexture(hc), W: HW, H: HH }; this.hud.t.generateMipmaps = true; this.hud.t.minFilter = THREE.LinearMipmapLinearFilter; this.hud.t.colorSpace = THREE.SRGBColorSpace; U.tH.value = this.hud.t;
    const mH = new THREE.Mesh(param(1, 1, (a, b) => [(a - .5) * HW, -.045 + (b - .5) * HH, -.802]), new THREE.ShaderMaterial({ ...prem, vertexShader: vx, fragmentShader: cabF + `
      void main(){ prof(); vec4 t=texture(tH,vT); vec3 d=normalize(vL-uOlho); float c=max(dot(d,uSolL),0.); vec2 e=min(vT,1.-vT)*vec2(${HW},${HH}); float b=1.-smoothstep(.0008,.0022,min(e.x,e.y)); float su=texture(tI,vL.xy*4.).r; o=vec4(t.rgb*uHud+uCeu*(.012+.03*su)*vec3(.7,1.,.85)+(uCeu*.5+uSolE*.02)*b+uSolE*uVis*pow(c,40.)*.01*su,.05+.3*b); }` })); mH.frustumCulled = false; mV.renderOrder = 1; mH.renderOrder = 2;
    this.gLuz.add(mV, mH);
  }
  cv(c, srgb) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }

  // uma vez por quadro: telas e visor. e = { t, pot, modo, alt, vel, g, arf, traj, rol, prumo, lugar, rota, espaco, viagem, aviso, mira }
  desenha(e) {
    const [a, b, c] = this.telas; telaMotor(a.g, a.c.width, a.c.height, e); telaRota(b.g, b.c.width, b.c.height, e); telaAltura(c.g, c.c.width, c.c.height, e); for (const s of this.telas) s.t.needsUpdate = true;
    const h = this.hud, w = h.c.width, pg = w / h.W * .802 * Math.tan(PI / 180); visor(h.g, w, h.c.height, e, pg, w / 2, h.c.height * (.5 - .045 / h.H)); h.t.needsUpdate = true;
  }
  // por amostra: pose = grupo da nave; g = direção da gravidade sentida em coordenadas da cabine (0 = sem peso)
  estado({ t, pot = .8, rol = 0, arf = 0, g = [0, -1, 0], solta = 0, lamp = .5, tela = 1, hud = 1, gotas = 0, gelo = 0, alerta = 0 }) {
    this.L.uLamp.value = lamp; this.uTl.value = tela; this.L.uLuzTela.value.set(.05, .085, .11).multiplyScalar(tela); this.alv.material.emissiveIntensity = alerta * (.6 + .4 * Math.sign(Math.sin(t * 9)));
    this.manete.rotation.x = mist(.45, -.45, limita(pot)); this.manche.rotation.set(arf * .5, 0, -rol * .4);
    const q = this.uV; q.uT.value = t; q.uGotas.value = gotas; q.uGelo.value = gelo; q.uHud.value = hud * 1.5;
    // capivara: pêndulo preso na travessa, ou boiando com a linha frouxa
    const A = V(.2, .322, -.665), comp = .165, d = V(...g).normalize(), osc = V(Math.sin(t * 7.4) * .05 + Math.sin(t * 3.1) * .05, 0, Math.cos(t * 6.3) * .05), P1 = A.clone().addScaledVector(d.add(osc).normalize(), comp), P2 = V(.155 + .035 * Math.sin(t * .5), .15 + .03 * Math.sin(t * .37 + 1), -.6 + .03 * Math.sin(t * .43)), P = P1.lerp(P2, solta);
    this.cap.position.copy(P); this.cap.rotation.set(solta * t * .5 + osc.z * 2, .5 + Math.sin(t * 1.3) * .35 * (1 - solta) + solta * t * .33, solta * t * .21 + osc.x * 3);
    const alto = V(0, .021, 0).applyEuler(this.cap.rotation).add(P), meio = A.clone().lerp(alto, .5).add(V(solta * .05 * Math.sin(t * .8), solta * .035, solta * .06 * Math.cos(t * .7))), pa = this.fioG.attributes.position;
    for (let i = 0; i <= 24; i++) { const k = i / 24, a = A.clone().lerp(meio, k).lerp(meio.clone().lerp(alto, k), k), w = k > .93 ? .0016 : .0009; for (let j = 0; j < 8; j++) { const r = j / 8 * 2 * PI; pa.setXYZ(i * 8 + j, a.x + Math.cos(r) * w, a.y, a.z + Math.sin(r) * w); } } pa.needsUpdate = true; this.fioG.computeVertexNormals();
    for (const m of this.fitas) { const i = m.userData.i, p = m.geometry.attributes.position, L = .17 + i * .025, x0 = .405 - i * .004, y0 = .118 + i * .012, z0 = -.735; for (let a = 0; a <= 48; a++) { const k = a / 48, s = k * L, on = Math.sin(k * 7 - t * 9 + i * 2) * .012 * k + Math.sin(k * 3 - t * 4.1 + i) * .016 * k; const cx = x0 - on * .8 + (i - 1) * .02 * k, cy = mist(y0 - s, y0 - s * .25 + .05 * Math.sin(t * .6 + i) * k, solta), cz = z0 + .035 * k + on; for (let b = 0; b <= 2; b++) { const w = (b / 2 - .5) * .011; p.setXYZ(a * 3 + b, cx + w * Math.cos(k * 2 + i), cy, cz + w * Math.sin(k * 2 + i)); } } p.needsUpdate = true; m.geometry.computeVertexNormals(); }
  }
  // por amostra, com a câmera pronta
  liga(cam, base, sol, solE, ceu, vis) {
    const q = this.uV, n = cam.near, f = cam.far; q.tProf.value = this.nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); this.gLuz.position.copy(base.position); this.gLuz.quaternion.copy(base.quaternion); this.gLuz.updateMatrixWorld(true);
    q.uSolL.value.copy(sol).applyQuaternion(base.quaternion.clone().invert()); q.uSolE.value.copy(solE); q.uCeu.value.copy(ceu); q.uVis.value = vis; q.uOlho.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(this.gLuz.matrixWorld).invert());
  }
}